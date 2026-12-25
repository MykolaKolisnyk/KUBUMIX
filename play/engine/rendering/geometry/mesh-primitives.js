// Базові геометричні примітиви.

'use strict';

// Повторюємо завантаження моделей лише за тимчасових збоїв передавання або хостингу.
// Єдина черга запитів для всіх бібліотек GLB, карт та JSON.
// Одночасні читачі одного джерела ділять запит; після завершення
// пам'яттю володіє бібліотека ресурсу, а не HTTP-черга.
const assetRequests = new Map(), assetRequestQueue = [];
const MAX_ACTIVE_ASSET_REQUESTS = 12;
let activeAssetRequests = 0;
function pumpAssetRequests(){
  while(activeAssetRequests < MAX_ACTIVE_ASSET_REQUESTS && assetRequestQueue.length){
    const task=assetRequestQueue.shift();
    activeAssetRequests++;
    fetchModelDataUnshared(task.url,task.format,task.cache)
      .then(task.resolve,task.reject)
      .finally(()=>{
        activeAssetRequests--;
        pumpAssetRequests();
      });
  }
}
function fetchModelData(url, format = 'arrayBuffer', cache = 'no-cache', priority = 0) {
  const key=JSON.stringify([url,format,cache]);
  const existing=assetRequests.get(key);
  if(existing){
    // Вибрана карта може стати потрібною раніше за фоновий ресурс.
    if(priority>existing.priority && assetRequestQueue.includes(existing)){
      existing.priority=priority;
      assetRequestQueue.sort((a,b)=>b.priority-a.priority);
    }
    return existing.promise;
  }
  const task={url,format,cache,priority};
  task.promise=new Promise((resolve,reject)=>{task.resolve=resolve;task.reject=reject;})
    .finally(()=>{if(assetRequests.get(key)===task)assetRequests.delete(key);});
  assetRequests.set(key,task);
  assetRequestQueue.push(task);
  if(priority>0)assetRequestQueue.sort((a,b)=>b.priority-a.priority);
  pumpAssetRequests();
  return task.promise;
}
// Після помилки партія не запускає нових робіт, але дочікується всіх уже
// активних. Повторна спроба не перетинається з попереднім завантаженням.
async function loadAssetBatch(items, limit, worker){
  if(!Number.isInteger(limit)||limit<1)throw new RangeError("Invalid asset batch limit");
  let next=0, failed=false, failure;
  await Promise.all(Array.from({length:Math.min(limit,items.length)},async()=>{
    while(!failed&&next<items.length){
      const item=items[next++];
      try{await worker(item);}catch(error){if(!failed){failed=true;failure=error;}}
    }
  }));
  if(failed)throw failure;
}
async function fetchModelDataUnshared(url, format, cache) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const controller = new AbortController();
    // Обмежуємо і запит, і читання тіла: навіть якщо браузер не завершить abort.
    let timer, hardTimer, error, retryable = false, rejectTimeout, stopped = false;
    const timeout = new Promise((_, reject) => { rejectTimeout=reject; });
    function expire() {
      if(stopped)return;
      stopped=true;
      controller.abort();
      rejectTimeout(Error('Model request timed out'));
    }
    function activity() {
      if(stopped)return;
      clearTimeout(timer);
      timer=setTimeout(expire,20000);
    }
    // Повільний, але живий потік не перериваємо через фіксовані 20 секунд.
    // Двадцять секунд без даних і загальний бюджет дві хвилини лишаються.
    activity();
    hardTimer=setTimeout(expire,120000);
    try {
      return await Promise.race([timeout, (async () => {
        const response = await fetch(url, {cache: attempt ? 'reload' : cache, signal: controller.signal});
        if (!response.ok) {
          const failure = Error('HTTP ' + response.status);
          failure.modelRetryable = [408, 425, 429].includes(response.status) || response.status >= 500;
          if (response.body) void response.body.cancel().catch(() => {});
          throw failure;
        }
        if(response.body&&typeof TransformStream==='function'){
          activity();
          const stream=response.body.pipeThrough(new TransformStream({
            transform(chunk,output){activity();output.enqueue(chunk);}
          }));
          return await new Response(stream)[format]();
        }
        // У старішому середовищі без потокового API читаємо тіло з більшим бюджетом.
        clearTimeout(timer);timer=setTimeout(expire,60000);
        return await response[format]();
      })()]);
    } catch (e) {
      error = e;
      retryable = e?.modelRetryable ?? (e?.name !== 'SyntaxError');
    } finally {
      stopped=true;
      clearTimeout(timer);clearTimeout(hardTimer);
    }
    if (!retryable || attempt === 2) {
      const failure = Error(url + ': ' + (error?.message || 'Unable to load model'));
      failure.modelRetryable = retryable;
      throw failure;
    }
    await new Promise(resolve => setTimeout(resolve, 350 * (attempt + 1)));
  }
}

// Ресурси з відкладеним завантаженням можуть відновитися після тимчасового збою; пошкоджені файли залишаються заблокованими.
function modelRetryBlocked(failures, key) {
  if (!failures.has(key)) return false;
  if (Date.now() < failures.get(key)) return true;
  failures.delete(key);
  return false;
}
function modelMarkFailure(failures, key, error) {
  failures.set(key, error?.modelRetryable ? Date.now() + 30000 : Infinity);
}

const shapesMeshPrimitives = Object.create(null);
const missingModelShapes = new Set();
const defaultFaces = [];

// Гра за потреби визначає, які статичні сітки використовують спеціальні кеші.
// Без профілю будь-які моделі обробляються універсальним шляхом.
let meshRenderProfile = () => 'general';
function configureMeshRendering(profile) {
  if (typeof profile !== 'function') throw Error('Invalid mesh render profile');
  meshRenderProfile = profile;
}

// Читаємо індексовану бібліотеку чотирикутників Blender. Відповідність кутів записано в UV, щоб перестановка чи об'єднання вершин glTF не порушували пласке освітлення граней і порядок чотирикутників.
function loadBlenderQuadLibrary(buffer, metadata = null, parsed = null) {
  const doc = openGLB(buffer, 'Primitive model'), d = doc.view, base = doc.base;
  const g = parsed || doc.json, out = new Map();
  if (metadata) Object.assign(metadata, g.extras || {});
  const access = i => modelAccessor(g, d, base, i);
  for (const mesh of g.meshes || []) {
    const normals = JSON.parse(mesh.extras?.kubuQuadNormals || 'null');
    const tones = JSON.parse(mesh.extras?.kubuQuadTones || 'null');
    if (!Array.isArray(normals) || !normals.length || tones?.length !== normals.length || out.has(mesh.name))
      throw Error('Invalid quad metadata ' + mesh.name);
    const corners = new Array(normals.length * 4), triangles = new Uint8Array(normals.length);
    for (const p of mesh.primitives) {
      if ((p.mode ?? 4) !== 4 || p.attributes.TEXCOORD_0 === undefined || p.indices === undefined)
        throw Error('Invalid indexed primitive ' + mesh.name);
      const vertices = access(p.attributes.POSITION), uv = access(p.attributes.TEXCOORD_0), indices = access(p.indices);
      if (uv.length !== vertices.length || indices.length % 3) throw Error('Invalid corner count');
      const ids = new Int32Array(uv.length);
      for (let i = 0;i < ids.length;i++) {
        const u = uv[i][0]*4096-.5, k=Math.round(u), v=vertices[i];
        if (!Number.isFinite(k) || k < 0 || k >= corners.length || Math.abs(u-k)>1e-5 || !v.every(Number.isFinite))
          throw Error('Invalid model corner ' + mesh.name);
        if (corners[k] && corners[k].some((x, j) => x !== v[j])) throw Error('Conflicting model corner');
        corners[k] = v;
        ids[i] = k;
      }
      for (let i = 0;i < indices.length;i += 3) {
        const a = ids[indices[i]], b = ids[indices[i+1]], c = ids[indices[i+2]];
        if (a === undefined || b === undefined || c === undefined || a === b || a === c || b === c ||
            Math.floor(a/4) !== Math.floor(b/4) || Math.floor(a/4) !== Math.floor(c/4))
          throw Error('Invalid quad triangle');
        // Для кожного чотирикутника допустимі рівно дві authored грані.
        // Бітова мітка замінює сортування, Set та рядки на кожному трикутнику.
        const mask = (1 << (a%4)) | (1 << (b%4)) | (1 << (c%4)), quad = Math.floor(a/4);
        if (mask === 7) triangles[quad] |= 1;
        else if (mask === 13) triangles[quad] |= 2;
        else throw Error('Unexpected primitive triangles');
      }
    }
    const faces = normals.map((n, i) => {
      const a = i * 4, pts = corners.slice(a, a + 4), tone = tones[i];
      if (!Array.isArray(n) || n.length !== 3 || !n.every(Number.isFinite) ||
        !Array.isArray(pts) || pts.length !== 4 || [0, 1, 2, 3].some(k => !pts[k]) ||
        triangles[i] !== 3 ||
        !(Number.isFinite(tone) || (Array.isArray(tone) && tone.length === 3 && tone.every(Number.isFinite))))
        throw Error('Invalid authored quad ' + mesh.name);
      return [n, pts, tone, undefined, undefined];
    });
    out.set(mesh.name, faces);
  }
  return out;
}

// WebGPU використовує авторську трикутну геометрію.
function emitWorldProp(m, center, size, color, name, axes = null) {
  const [cx, cy, cz] = center, [sx, sy, sz] = size;
  if (!size.every(v => v > 0 && Number.isFinite(v))) return;
  const faces = shapesMeshPrimitives[name];
  if (!faces) throw Error('World prop not loaded ' + name);
  for (const [n, points, rgb] of faces) {
    const pts = points;
    const x = n[0] / sx, y = n[1] / sy, z = n[2] / sz, inv = 1/(Math.hypot(x, y, z) || 1), c = color || rgb || [1, 1, 1];
    if (axes) {
      const [a, b, d] = axes, nx = (a[0] * x + b[0] * y + d[0] * z)*inv, ny = (a[1] * x + b[1] * y + d[1] * z)*inv, nz = (a[2] * x + b[2] * y + d[2] * z)*inv;
      for (const p of pts) {
        const px = p[0] * sx, py = p[1] * sy, pz = p[2] * sz;
        m.data.push(cx + a[0] * px + b[0] * py + d[0] * pz, cy + a[1] * px + b[1] * py + d[1] * pz, cz + a[2] * px + b[2] * py + d[2] * pz, nx, ny, nz, ...c);
      }
    } else for (const p of pts) m.data.push(cx + p[0] * sx, cy + p[1] * sy, cz + p[2] * sz, x * inv, y * inv, z * inv, ...c);
  }
}
// Базис прив’язує готову пласку модель до зовнішньої грані блока.
function worldSurfaceFrame(n, u, v) {
  const a = [0, 0, 0], b = [0, 0, 0], axis = n.findIndex(Boolean);
  a[u] = axis === 2 ? n[axis] : -n[axis];
  b[v] = 1;
  return [a, b, n];
}
function placeWorldProp(m, x, y, z, w, h, d, color, name) {
  emitWorldProp(m, [x + w / 2, y + h / 2, z + d / 2], [w, h, d], color, name);
}

// Реєструємо готові сітки зі сцени. Стандартна форма використовується
// також для воксельного рендеру; решта моделей зберігаються за іменем.
function installPrimitiveLibrary(parts) {
  for (const [name, mesh] of parts) {
    if (!mesh.length) throw Error('Empty primitive ' + name);
    if (name === '__default') {
      defaultFaces.splice(0, defaultFaces.length, ...mesh);
      faces.splice(0, faces.length, ...mesh.map(([normal, points]) =>
        [normal, points.map(point => point.map(value => value + 0.5))]));
    } else shapesMeshPrimitives[name] = mesh;
  }
}

function facesMeshPrimitives(shape) {
  if (!shape || shape === '__default') return defaultFaces;
  const mesh = shapesMeshPrimitives[shape];
  if (mesh) return mesh;
  // Порожня згадка й базовий блок є явними. Невідоме ім'я моделі —
  // діагностуємо один раз; аварійний авторський куб зберігає кадр гри.
  if (missingModelShapes.size < 64 && !missingModelShapes.has(shape)) {
    missingModelShapes.add(shape);
    console.warn('Missing authored model:', shape);
  }
  return defaultFaces;
}
function meshFaceColor(col, tone = 1) {
  return Array.isArray(tone)
    ? tone.map((v) => clamp(v, 0, 1))
    : tone === 1
      ? col
      : col.map((v) => clamp(v * tone, 0, 1));
}
const faceIndices = [0, 1, 2, 0, 2, 3];

const paintedMeshCache = new Map();
function emitCachedPaintedQuads(data, center, A, size, col, shape) {
  const key = shape + '|' + size.join(','),
    [sx, sy, sz] = size;
  let template = paintedMeshCache.get(key);
  if (!template) {
    const normals = [],
      patches = [],
      ids = new Map();
    for (const [n, pts, tone = 1] of facesMeshPrimitives(shape)) {
      const id = n.join(',');
      let k = ids.get(id);
      if (k === undefined) {
        k = normals.length;
        ids.set(id, k);
        normals.push([n[0] / sx, n[1] / sy, n[2] / sz]);
      }
      patches.push([k, tone, pts.flatMap((p) => [p[0] * sx, p[1] * sy, p[2] * sz])]);
    }
    template = { normals, patches };
    if (paintedMeshCache.size >= 320) paintedMeshCache.delete(paintedMeshCache.keys().next().value);
    paintedMeshCache.set(key, template);
  }
  const [ax, ay, az] = A,
    [cx, cy, cz] = center,
    [r, g, b] = col;
  const normals = template.normals.map(([x, y, z]) => {
    const nx = ax[0] * x + ay[0] * y + az[0] * z,
      ny = ax[1] * x + ay[1] * y + az[1] * z,
      nz = ax[2] * x + ay[2] * y + az[2] * z,
      inv = 1 / (Math.hypot(nx, ny, nz) || 1);
    return [nx * inv, ny * inv, nz * inv];
  });
  for (const [k, tone, pts] of template.patches) {
    const [nx, ny, nz] = normals[k],
      cr = Math.min(1, r * tone),
      cg = Math.min(1, g * tone),
      cb = Math.min(1, b * tone),
      first = data.length;
    for (let i = 0; i < 12; i += 3) {
      if (i === 9)
        data.push(
          data[first],
          data[first + 1],
          data[first + 2],
          nx,
          ny,
          nz,
          cr,
          cg,
          cb,
          data[first + 18],
          data[first + 19],
          data[first + 20],
          nx,
          ny,
          nz,
          cr,
          cg,
          cb
        );
      const x = pts[i],
        y = pts[i + 1],
        z = pts[i + 2];
      data.push(
        cx + ax[0] * x + ay[0] * y + az[0] * z,
        cy + ax[1] * x + ay[1] * y + az[1] * z,
        cz + ax[2] * x + ay[2] * y + az[2] * z,
        nx,
        ny,
        nz,
        cr,
        cg,
        cb
      );
    }
  }
}
// Кеш топології статичних GLB сіток: у сотнях граней повторюються ті самі
// нормалі й матеріали. На кадр обчислюємо освітлення та колір один раз для
// кожної унікальної пари, а координати залишаємо за поточною позою.
const uniformMeshCache = new WeakMap();
function uniformMeshTemplate(faces) {
  if (uniformMeshCache.has(faces)) return uniformMeshCache.get(faces);
  // Редаговані Blender-моделі зі згладженими нормалями використовують загальний шлях.
  if (faces.length < 12 || faces.some(f => f[1].length !== 4 || f[4])) {
    uniformMeshCache.set(faces, null);
    return null;
  }
  const normals = [], tones = [], normalIds = new Map(), toneIds = new Map(),
    material = new Uint16Array(faces.length), normal = new Uint16Array(faces.length),
    points = new Float64Array(faces.length * 12),
    pointIds = new Map(), unique = [], pointSlots = new Uint32Array(faces.length * 4);
  const key = v => v.map(x => Object.is(x, -0) ? '-0' : String(x)).join(',');
  const id = (map, list, k, v) => {
    let i = map.get(k);
    if (i === undefined) { i = list.length; map.set(k, i); list.push(v); }
    return i;
  };
  faces.forEach(([n, pts, t = 1], i) => {
    normal[i] = id(normalIds, normals, key(n), n);
    material[i] = id(toneIds, tones, Array.isArray(t) ? 'rgb:' + key(t) : 't:' + String(t), t);
    for (let j = 0; j < 4; j++) {
      const p = pts[j];
      points.set(p, i * 12 + j * 3);
      pointSlots[i * 4 + j] = id(pointIds, unique, key(p), p);
    }
  });
  // Якщо модель дійсно має спільні кути, обчислюємо лише їх.
  // У разі майже унікальних вершин лишаємо колишній послідовний шлях.
  const indexed = unique.length <= faces.length * 3;
  const template = { normals, tones, material, normal, points,
    pointSlots: indexed ? pointSlots : null,
    unique: indexed ? Float64Array.from(unique.flat()) : null,
    livePoints: indexed ? new Float64Array(unique.length * 3) : null,
    liveNormals: new Float64Array(normals.length * 3),
    liveColors: new Float64Array(tones.length * 3) };
  uniformMeshCache.set(faces, template);
  return template;
}
function emitUniformMesh(data, center, A, size, col, template) {
  const [ax, ay, az] = A, [sx, sy, sz] = size, [cx, cy, cz] = center;
  const { normals, tones, material, normal, points, liveNormals, liveColors,
    pointSlots, unique, livePoints } = template;
  // Той самий порядок операцій, що й у загальному рендері, для точного збігу кадрів.
  for (let i = 0; i < normals.length; i++) {
    const n = normals[i];
    let nx = (ax[0] * n[0]) / sx + (ay[0] * n[1]) / sy + (az[0] * n[2]) / sz,
      ny = (ax[1] * n[0]) / sx + (ay[1] * n[1]) / sy + (az[1] * n[2]) / sz,
      nz = (ax[2] * n[0]) / sx + (ay[2] * n[1]) / sy + (az[2] * n[2]) / sz;
    const inv = 1 / (Math.hypot(nx, ny, nz) || 1);
    liveNormals[i * 3] = nx * inv;
    liveNormals[i * 3 + 1] = ny * inv;
    liveNormals[i * 3 + 2] = nz * inv;
  }
  for (let i = 0; i < tones.length; i++) liveColors.set(meshFaceColor(col, tones[i]), i * 3);
  if (livePoints) {
    // Позиції залишаються Float64 до звичайного upload; порядок операцій не змінено.
    for (let i = 0; i < unique.length; i += 3) {
      const x = unique[i] * sx, y = unique[i + 1] * sy, z = unique[i + 2] * sz;
      livePoints[i] = cx + ax[0] * x + ay[0] * y + az[0] * z;
      livePoints[i + 1] = cy + ax[1] * x + ay[1] * y + az[1] * z;
      livePoints[i + 2] = cz + ax[2] * x + ay[2] * y + az[2] * z;
    }
    for (let i = 0; i < material.length; i++) {
      const n = normal[i] * 3, m = material[i] * 3, first = i * 4;
      const nx = liveNormals[n], ny = liveNormals[n + 1], nz = liveNormals[n + 2];
      const cr = liveColors[m], cg = liveColors[m + 1], cb = liveColors[m + 2];
      for (const k of faceIndices) {
        const j = pointSlots[first + k] * 3;
        data.push(livePoints[j], livePoints[j + 1], livePoints[j + 2], nx, ny, nz, cr, cg, cb);
      }
    }
    return;
  }
  for (let i = 0, j = 0; i < material.length; i++, j += 12) {
    const n = normal[i] * 3, m = material[i] * 3,
      nx = liveNormals[n], ny = liveNormals[n + 1], nz = liveNormals[n + 2],
      cr = liveColors[m], cg = liveColors[m + 1], cb = liveColors[m + 2], first = data.length;
    for (let k = 0; k < 12; k += 3) {
      if (k === 9) data.push(data[first], data[first + 1], data[first + 2], nx, ny, nz, cr, cg, cb,
        data[first + 18], data[first + 19], data[first + 20], nx, ny, nz, cr, cg, cb);
      const x = points[j + k] * sx, y = points[j + k + 1] * sy, z = points[j + k + 2] * sz;
      data.push(cx + ax[0] * x + ay[0] * y + az[0] * z,
        cy + ax[1] * x + ay[1] * y + az[1] * z,
        cz + ax[2] * x + ay[2] * y + az[2] * z, nx, ny, nz, cr, cg, cb);
    }
  }
}

// В анімованих сітках грані ділять живі нормалі. Нормалізуємо кожну
// групу один раз на виклик, не кешуючи вершини або освітлення між позами.
function emitArmPose(data, center, A, size, col, faces) {
  const [ax, ay, az] = A, [sx, sy, sz] = size, [cx, cy, cz] = center;
  const source = faces.meshPoseNormals, slots = faces.meshPoseNormalSlots,
    normals = faces.meshRenderNormals;
  for (let i = 0; i < source.length; i++) {
    const n = source[i], j = i * 3;
    const nx = (ax[0] * n[0]) / sx + (ay[0] * n[1]) / sy + (az[0] * n[2]) / sz,
      ny = (ax[1] * n[0]) / sx + (ay[1] * n[1]) / sy + (az[1] * n[2]) / sz,
      nz = (ax[2] * n[0]) / sx + (ay[2] * n[1]) / sy + (az[2] * n[2]) / sz;
    const inv = 1 / (Math.hypot(nx, ny, nz) || 1);
    normals[j] = nx * inv; normals[j + 1] = ny * inv; normals[j + 2] = nz * inv;
  }
  const meshPoseSourcePoints = faces.meshPosePoints, meshPosePointSlots = faces.meshPoseSlots,
    liveMeshRenderPoints = faces.meshRenderPoints;
  if (meshPoseSourcePoints && liveMeshRenderPoints) {
    for (let i = 0; i < meshPoseSourcePoints.length; i++) {
      const p = meshPoseSourcePoints[i], j = i * 3,
        x = p[0] * sx, y = p[1] * sy, z = p[2] * sz;
      liveMeshRenderPoints[j] = cx + ax[0] * x + ay[0] * y + az[0] * z;
      liveMeshRenderPoints[j + 1] = cy + ax[1] * x + ay[1] * y + az[1] * z;
      liveMeshRenderPoints[j + 2] = cz + ax[2] * x + ay[2] * y + az[2] * z;
    }
  }
  for (let i = 0; i < faces.length; i++) {
    const f = faces[i], pts = f[1], tone = f[2] === undefined ? 1 : f[2],
      j = slots[i] * 3, nx = normals[j], ny = normals[j + 1], nz = normals[j + 2],
      rgb = Array.isArray(tone),
      cr = rgb ? clamp(tone[0], 0, 1) : tone === 1 ? col[0] : clamp(col[0] * tone, 0, 1),
      cg = rgb ? clamp(tone[1], 0, 1) : tone === 1 ? col[1] : clamp(col[1] * tone, 0, 1),
      cb = rgb ? clamp(tone[2], 0, 1) : tone === 1 ? col[2] : clamp(col[2] * tone, 0, 1),
      first = data.length;
    if (liveMeshRenderPoints && meshPosePointSlots) {
      for (const k of faceIndices) {
        const j = meshPosePointSlots[i][k] * 3;
        data.push(liveMeshRenderPoints[j], liveMeshRenderPoints[j + 1], liveMeshRenderPoints[j + 2], nx, ny, nz, cr, cg, cb);
      }
      continue;
    }
    for (let k = 0; k < 4; k++) {
      if (k === 3) data.push(data[first], data[first + 1], data[first + 2], nx, ny, nz, cr, cg, cb,
        data[first + 18], data[first + 19], data[first + 20], nx, ny, nz, cr, cg, cb);
      const p = pts[k], x = p[0] * sx, y = p[1] * sy, z = p[2] * sz;
      data.push(cx + ax[0] * x + ay[0] * y + az[0] * z,
        cy + ax[1] * x + ay[1] * y + az[1] * z,
        cz + ax[2] * x + ay[2] * y + az[2] * z, nx, ny, nz, cr, cg, cb);
    }
  }
}

function emitMeshPrimitives(data, center, A, size, col, shape) {
  if (!shape) return emitMesh(data, center, A, size, col);
  const posed = facesMeshPrimitives(shape);
  if (posed.meshPoseNormals) return emitArmPose(data, center, A, size, col, posed);
  const profile = meshRenderProfile(shape, posed !== defaultFaces);
  if (profile === 'painted-quads') return emitCachedPaintedQuads(data, center, A, size, col, shape);
  // Незмінні статичні сітки можуть спільно використовувати кеш координат.
  if (profile === 'static-indexed') {
    const template = uniformMeshTemplate(posed);
    if (template) return emitUniformMesh(data, center, A, size, col, template);
  }
  const [ax, ay, az] = A,
    [sx, sy, sz] = size,
    [cx, cy, cz] = center,
    [r, g, b] = col;
  for (const [n, pts, tone = 1, uv, vertexNormals] of posed) {
    let nx = (ax[0] * n[0]) / sx + (ay[0] * n[1]) / sy + (az[0] * n[2]) / sz,
      ny = (ax[1] * n[0]) / sx + (ay[1] * n[1]) / sy + (az[1] * n[2]) / sz,
      nz = (ax[2] * n[0]) / sx + (ay[2] * n[1]) / sy + (az[2] * n[2]) / sz;
    const inv = 1 / (Math.hypot(nx, ny, nz) || 1);
    nx *= inv;
    ny *= inv;
    nz *= inv;
    const [cr, cg, cb] = meshFaceColor(col, tone),
      first = data.length;
    // Якщо поверхня має нормалі вершин, передаємо їх GPU для плавного світла.
    if (vertexNormals) {
      for (const k of faceIndices) {
        const pt = pts[k] || pts.at(-1),
          vn = vertexNormals[k] || vertexNormals.at(-1) || n,
          x = pt[0] * sx,
          y = pt[1] * sy,
          z = pt[2] * sz;
        const vx = (ax[0] * vn[0]) / sx + (ay[0] * vn[1]) / sy + (az[0] * vn[2]) / sz,
          vy = (ax[1] * vn[0]) / sx + (ay[1] * vn[1]) / sy + (az[1] * vn[2]) / sz,
          vz = (ax[2] * vn[0]) / sx + (ay[2] * vn[1]) / sy + (az[2] * vn[2]) / sz;
        const scale = 1 / (Math.hypot(vx, vy, vz) || 1);
        data.push(
          cx + ax[0] * x + ay[0] * y + az[0] * z,
          cy + ax[1] * x + ay[1] * y + az[1] * z,
          cz + ax[2] * x + ay[2] * y + az[2] * z,
          vx * scale,
          vy * scale,
          vz * scale,
          cr,
          cg,
          cb
        );
      }
      continue;
    }
    for (let k = 0; k < 4; k++) {
      if (k === 3) {
        data.push(
          data[first],
          data[first + 1],
          data[first + 2],
          nx,
          ny,
          nz,
          cr,
          cg,
          cb,
          data[first + 18],
          data[first + 19],
          data[first + 20],
          nx,
          ny,
          nz,
          cr,
          cg,
          cb
        );
      }
      const pt = pts[k] || pts.at(-1),
        x = pt[0] * sx,
        y = pt[1] * sy,
        z = pt[2] * sz;
      data.push(
        cx + ax[0] * x + ay[0] * y + az[0] * z,
        cy + ax[1] * x + ay[1] * y + az[1] * z,
        cz + ax[2] * x + ay[2] * y + az[2] * z,
        nx,
        ny,
        nz,
        cr,
        cg,
        cb
      );
    }
  }
}

// Вершини стандартного паралелепіпеда надходять тільки із завантаженого GLB.
function emitMesh(data, center, A, size, col) {
  const [cx, cy, cz] = center,
    [a, b, c] = A,
    [sx, sy, sz] = size,
    [r, g, bl] = col;
  const ax = a[0] * sx,
    ay = a[1] * sx,
    az = a[2] * sx,
    bx = b[0] * sy,
    by = b[1] * sy,
    bz = b[2] * sy,
    dx = c[0] * sz,
    dy = c[1] * sz,
    dz = c[2] * sz;
  for (let f = 0; f < defaultFaces.length; f++) {
    const [n, p] = defaultFaces[f],
      nx = a[0] * n[0] + b[0] * n[1] + c[0] * n[2],
      ny = a[1] * n[0] + b[1] * n[1] + c[1] * n[2],
      nz = a[2] * n[0] + b[2] * n[1] + c[2] * n[2],
      first = data.length;
    for (let k = 0; k < 4; k++) {
      if (k === 3)
        data.push(
          data[first],
          data[first + 1],
          data[first + 2],
          nx,
          ny,
          nz,
          r,
          g,
          bl,
          data[first + 18],
          data[first + 19],
          data[first + 20],
          nx,
          ny,
          nz,
          r,
          g,
          bl
        );
      const [x, y, z] = p[k];
      data.push(
        cx + x * ax + y * bx + z * dx,
        cy + x * ay + y * by + z * dy,
        cz + x * az + y * bz + z * dz,
        nx,
        ny,
        nz,
        r,
        g,
        bl
      );
    }
  }
}

