// Чиста підготовка геометрії секцій: одна реалізація для основного потоку і Worker.
'use strict';
function mergeTerrain(source, ids, faceDefs = faces) {
  const groups = new Map(),
    // Кількість вихідних вершин не може перевищити вхідні 6 на грань.
    // Пишемо одразу Float32, не створюючи великий JS-масив і другу копію.
    out = new Float32Array(source.length),
    mats = new Float32Array(ids.length);
  let offset = 0, materialOffset = 0;
  for (let i = 0; i < source.length; i += 54) {
    let varying = false;
    for (let j = 1; j < 6; j++)
      if (
        Math.abs(source[i + 6] - source[i + j * 9 + 6]) +
          0.0 +
          Math.abs(source[i + 7] - source[i + j * 9 + 7]) +
          Math.abs(source[i + 8] - source[i + j * 9 + 8]) >
        0.001
      ) {
        varying = true;
        break;
      }
    // Грані з неоднорідним затіненням залишаємо окремо; усі афінні UV можна об’єднати.
    if (varying) {
      out.set(source.subarray(i, i + 54), offset);
      offset += 54;
      mats.fill(ids[i / 9], materialOffset, materialOffset + 6);
      materialOffset += 6;
      continue;
    }
    let nx = source[i + 3],
      ny = source[i + 4],
      nz = source[i + 5],
      axis = nx ? 0 : ny ? 1 : 2,
      u = (axis + 1) % 3,
      v = (axis + 2) % 3,
      sign = axis === 0 ? nx : axis === 1 ? ny : nz,
      plane = source[i + axis],
      x = Math.min(source[i + u], source[i + 18 + u]),
      y = Math.min(source[i + v], source[i + 18 + v]),
      mat = ids[i / 9],
      r = Math.round(source[i + 6] * 32),
      g = Math.round(source[i + 7] * 32),
      b = Math.round(source[i + 8] * 32),
      // Точний числовий ключ для штатних координат/матеріалів. Не
      // створюємо масив і рядок на кожну грань; за межами діапазону — старий ключ.
      key = Number.isInteger(plane) && plane >= 0 && plane < 1024 &&
        Number.isInteger(mat) && mat >= 0 && mat < 16384 &&
        r >= 0 && r < 64 && g >= 0 && g < 64 && b >= 0 && b < 64 &&
        (sign === 1 || sign === -1)
        ? (((((axis * 2 + (sign > 0 ? 1 : 0)) * 1024 + plane) * 16384 + mat) * 64 + r) * 64 + g) * 64 + b
        : [axis, sign, plane, mat, r, g, b].join('/');
    let q = groups.get(key);
    if (!q) {
      q = { axis, u, v, sign, plane, mat, col: [r / 32, g / 32, b / 32], cells: new Set() };
      groups.set(key, q);
    }
    q.cells.add(x + y * 512);
  }
  // Ітератор Set зберігає порядок першого входження і пропускає вже
  // видалені клітинки. Не запускаємо новий пошук від початку після кожного прямокутника.
  const masks = new Map(), corners = [0, 1, 2, 0, 2, 3];
  for (let q of groups.values()) {
    const c = q.cells, maskKey = q.axis * 2 + (q.sign > 0 ? 1 : 0);
    let mask = masks.get(maskKey);
    if (!mask) {
      mask = faceDefs.map(([n]) => n[q.axis] === q.sign);
      masks.set(maskKey, mask);
    }
    for (const k of c) {
      let x = k % 512,
        y = Math.floor(k / 512),
        w = 1,
        h = 1;
      while (c.has(x + w + y * 512) && x + w < 512) w++;
      outer: while (true) {
        for (let a = 0; a < w; a++) if (!c.has(x + a + (y + h) * 512)) break outer;
        h++;
      }
      for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) c.delete(x + a + (y + b) * 512);
      let p = [0, 0, 0],
        sz = [1, 1, 1];
      p[q.axis] = q.plane - (q.sign > 0 ? 1 : 0);
      p[q.u] = x;
      p[q.v] = y;
      sz[q.u] = w;
      sz[q.v] = h;
      // box() використовував кут 0 для цієї геометрії. Зберігаємо ті самі
      // вершини, порядок трикутників, нормалі та RGB без тимчасових масивів.
      const cx = p[0] + sz[0] / 2, cz = p[2] + sz[2] / 2;
      for (let f = 0; f < 6; f++) {
        if (!mask[f]) continue;
        const [n, points] = faceDefs[f];
        const nx = n[0] * 1 + n[2] * 0, nz = -n[0] * 0 + n[2] * 1;
        for (const j of corners) {
          const a = points[j], px = p[0] + a[0] * sz[0] - cx, pz = p[2] + a[2] * sz[2] - cz;
          out[offset++] = cx + px * 1 + pz * 0;
          out[offset++] = p[1] + a[1] * sz[1];
          out[offset++] = cz - px * 0 + pz * 1;
          out[offset++] = nx; out[offset++] = n[1]; out[offset++] = nz;
          out[offset++] = q.col[0]; out[offset++] = q.col[1]; out[offset++] = q.col[2];
        }
      }
      mats.fill(q.mat, materialOffset, materialOffset + 6);
      materialOffset += 6;
    }
  }
  return { data: out.subarray(0, offset), ids: mats.subarray(0, materialOffset) };
}

const terrainQuadIndices = [0, 1, 2, 0, 2, 3];

// Карті тіней потрібні тільки позиції. Об'єднуємо вже видимі прямокутники
// незалежно від матеріалів, UV та AO, використовуючи ті самі кути граней GLB.
// Маска на 8 клітинок повторює межі секції; порожні клітинки не заповнюються.
function terrainShadowPositions(data, sx, sz, top, faceDefs = faces) {
  const count = data.length / 9;
  if (count < 24 || data.length % 54) return null;
  const groups = new Map(), templates = [];
  for (const [n, pts] of faceDefs) {
    const axis = n[0] ? 0 : n[1] ? 1 : 2, sign = n[axis],
      u = axis === 0 ? 2 : 0, v = axis === 1 ? 2 : 1;
    // Невідома форма GLB має користуватися звичайним буфером, не спрощенням.
    if (Math.abs(sign) !== 1 || n[u] || n[v] || pts.length !== 4) return null;
    let corners = 0;
    for (const p of pts) {
      if (p[axis] !== +(sign > 0) || (p[u] !== 0 && p[u] !== 1) ||
          (p[v] !== 0 && p[v] !== 1)) return null;
      corners |= 1 << (p[u] + 2 * p[v]);
    }
    if (corners !== 15 || pts[0][u] === pts[2][u] || pts[0][v] === pts[2][v] ||
        pts[1][u] === pts[3][u] || pts[1][v] === pts[3][v]) return null;
    templates[axis * 2 + +(sign > 0)] = {
      axis, u, v, pts, ou: axis === 0 ? sz : sx, ov: axis === 1 ? sz : 0,
      rows: axis === 1 ? 8 : top
    };
  }
  for (let i = 0; i < data.length; i += 54) {
    const axis = data[i + 3] ? 0 : data[i + 4] ? 1 : 2,
      sign = data[i + 3 + axis], dir = axis * 2 + +(sign > 0),
      t = templates[dir];
    if (!t || Math.abs(sign) !== 1 || data[i + 3 + t.u] || data[i + 3 + t.v]) return null;
    const plane = data[i + axis], a = data[i + t.u] - t.ou,
      b = data[i + 18 + t.u] - t.ou, c = data[i + t.v] - t.ov,
      d = data[i + 18 + t.v] - t.ov,
      u0 = Math.min(a,b), u1 = Math.max(a,b), v0 = Math.min(c,d), v1 = Math.max(c,d);
    if (!Number.isInteger(plane) || plane < 0 || plane >= 1024 ||
        !Number.isInteger(u0) || !Number.isInteger(u1) || !Number.isInteger(v0) || !Number.isInteger(v1) ||
        u0 < 0 || u1 > 8 || u0 >= u1 || v0 < 0 || v1 > t.rows || v0 >= v1) return null;
    const key = dir * 1024 + plane;
    let g = groups.get(key);
    if (!g) {
      g = { t, plane, rows: new Uint8Array(t.rows) };
      groups.set(key, g);
    }
    const mask = ((1 << (u1 - u0)) - 1) << u0;
    for (let row = v0; row < v1; row++) g.rows[row] |= mask;
  }
  // Не виділяємо GPU-пам'ять, якщо виграш у кількості вершин менший за 20%.
  const out = [], maxFloats = Math.floor(count * 0.8) * 3;
  if (groups.size * 18 > maxFloats) return null;
  for (const { t, plane, rows } of groups.values()) {
    for (let v = 0; v < rows.length; v++) {
      while (rows[v]) {
        const u = 31 - Math.clz32(rows[v] & -rows[v]);
        let w = 1, h = 1;
        while (u + w < 8 && (rows[v] & (1 << (u + w)))) w++;
        const mask = ((1 << w) - 1) << u;
        while (v + h < rows.length && (rows[v + h] & mask) === mask) h++;
        for (let j = 0; j < h; j++) rows[v + j] &= ~mask;
        if (out.length + 18 > maxFloats) return null;
        for (const j of terrainQuadIndices) {
          const p = t.pts[j], q = [0, 0, 0];
          q[t.axis] = plane;
          q[t.u] = t.ou + u + p[t.u] * w;
          q[t.v] = t.ov + v + p[t.v] * h;
          out.push(q[0], q[1], q[2]);
        }
      }
    }
  }
  return new Float32Array(out);
}

// Чотири кути грані використовують ті самі чотири бічні блоки.
// Читаємо кожен бічний блок один раз, діагональ — окремо для кожного кута.
// Порядок кутів та формула затемнення не змінюються.
const terrainCornerFactors = new Float64Array(4);
function terrainFaceAO(x, y, z, n, pts, sample = get, out = terrainCornerFactors) {
  const a = x + n[0], b = y + n[1], c = z + n[2];
  const uAxis = n[0] ? 1 : 0, vAxis = n[2] ? 1 : 2;
  const ux = +(uAxis === 0), uy = +(uAxis === 1),
    vy = +(vAxis === 1), vz = +(vAxis === 2);
  const uNeg = +!!sample(a - ux, b - uy, c),
    uPos = +!!sample(a + ux, b + uy, c),
    vNeg = +!!sample(a, b - vy, c - vz),
    vPos = +!!sample(a, b + vy, c + vz);
  for (let i = 0; i < 4; i++) {
    const p = pts[i], du = p[uAxis] ? 1 : -1, dv = p[vAxis] ? 1 : -1,
      u = du > 0 ? uPos : uNeg, v = dv > 0 ? vPos : vNeg;
    // Коли обидва боки закриті, діагональ не може змінити результат.
    const oc = u && v ? 3 : u + v + +!!sample(a + du * ux, b + du * uy + dv * vy, c + dv * vz);
    out[i] = 1 - 0.105 * oc;
  }
  return out;
}

function emitTerrainFace(data, ids, x, y, z, n, pts, col, material, ao = null) {
  const nx = n[0],
    ny = n[1],
    nz = n[2],
    r = col[0],
    g = col[1],
    b = col[2];
  for (const j of terrainQuadIndices) {
    const q = pts[j];
    const f = ao ? ao[j] : 1;
    data.push(x + q[0], y + q[1], z + q[2], nx, ny, nz, r * f, g * f, b * f);
    ids.push(material);
  }
}


function terrainClamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
function generateTerrainSection(context, sx, sz, localTop) {
  const { nWorld, surface, faceDefs, sample, resolve, legacyTree, hasBlock, tile, hasFaceMaterials,
    hasFaceColors, color, faceIndex, faceMaterial, sunlight, quality } = context;
  const S = 8, xmax = Math.min(nWorld, sx + S), zmax = Math.min(nWorld, sz + S), createSurface = () => ({ data: [], materialIds: [], ymin: Infinity, ymax: -Infinity }),
    m = createSurface(), water = createSurface(),
    stats = { shadowed: 0, lit: 0, faces: 0 },
    // Кеш існує лише під час побудови секції; новий GLB або палітра
    // наступного кадру будуть прочитані без застарілих значень.
    materialInfo = [], colorFlags = [];
  // Межі рахуються з авторських граней GLB один раз на секцію.
  const faceYBounds = faceDefs.map(([, points]) => [
    Math.min(...points.map(p => p[1])), Math.max(...points.map(p => p[1]))
  ]);
    for (let y = 0; y < localTop; y++)
      for (let z = sz; z < zmax; z++)
        for (let x = sx; x < xmax; x++) {
          let t = sample(x, y, z);
          if (!t) continue;
          const colorId = resolve(t),
            id =
              legacyTree && t === 5 && y >= surface && legacyTree(x, y, z)
                ? 28
                : colorId;
          if (!hasBlock(id)) continue;
          const isWater = id === 24 || id === 47;
          // Матеріал, UV та колір потрібні лише першій видимій грані.
          // Закриті землею блоки не звертаються до каталогу матеріалів.
          let shade, c, material, customMaterial, customColor;
          for (let f = 0; f < 6; f++) {
            // Нижню грань непрохідного дна не відображаємо; не читаємо зайвого сусіда.
            if (y === 0 && f === 3) continue;
            let [n, pts] = faceDefs[f],
              a = x + n[0],
              b = y + n[1],
              d = z + n[2];
            const neighbor = sample(a, b, d);
            if (neighbor) {
              if (isWater) continue;
              const neighborId = resolve(neighbor);
              if (neighborId !== 24 && neighborId !== 47) continue;
            }
            if (c === undefined) {
              const info = materialInfo[id] ??= { material: tile(id), customMaterial: !!hasFaceMaterials(id) };
              material = info.material;
              customMaterial = info.customMaterial;
              customColor = colorFlags[colorId] ??= !!hasFaceColors(colorId);
              shade = 0.98 + (0.045 * ((x * 13 + z * 7 + y * 11) % 17)) / 16;
              c = color(t, y, colorId);
            }
            let sun = id === 46 ? 1 : sunlight(a, b, d),
              factor = shade * sun;
            stats.faces++;
            if (sun < 1) stats.shadowed++;
            else stats.lit++;
            const faceColor = customColor ? color(t, y, colorId, faceIndex(...n)) : c;
            const col = isWater ? faceColor : id === 46
              ? faceColor.map((v) => Math.min(1, 0.25 + v))
              : [terrainClamp(faceColor[0] * factor + (sun < 1 ? 0.012 : 0), 0, 1),
                 terrainClamp(faceColor[1] * factor + (sun < 1 ? 0.022 : 0), 0, 1),
                 terrainClamp(faceColor[2] * factor + (sun < 1 ? 0.041 : 0), 0, 1)];
            const target = isWater ? water : m;
            const [low, high] = faceYBounds[f];
            target.ymin = Math.min(target.ymin, y + low);
            target.ymax = Math.max(target.ymax, y + high);
            // Одразу записуємо кінцевий колір вершини, без другого проходу по буферу.
            const ao = !isWater && quality > 0
              ? terrainFaceAO(x, y, z, n, pts, sample) : null;
            emitTerrainFace(target.data, target.materialIds, x, y, z, n, pts, col, customMaterial ? faceMaterial(id, n[0], n[1], n[2]) : material, ao);
          }
        }
    // Межі води та суцільних блоків різні: високий дах не повинен
    // зміщувати центр прозорої секції й приховувати воду під ним.
    const bounds = ({ymin, ymax}) => {
      if (!Number.isFinite(ymin)) { ymin = 0; ymax = localTop; }
      return { y: (ymin + ymax) * .5, height: Math.max(.01, ymax - ymin) };
    };
    const section = {
      data: new Float32Array(m.data), materialIds: new Float32Array(m.materialIds),
      stats, x: sx + 4, z: sz + 4, ...bounds(m), terrain: true
    };
    return { section, water: {
      data: new Float32Array(water.data), materialIds: new Float32Array(water.materialIds),
      ...bounds(water)
    }, localTop };
}
function prepareTerrainSectionGPU(result, sx, sz, shadows, faceDefs) {
  const section = result.section, water = result.water;
  section.originalVertices = section.data.length / 9;
  const merged = mergeTerrain(section.data, section.materialIds, faceDefs);
  section.data = merged.data; section.materialIds = merged.ids;
  if (water.data.length) {
    const w = mergeTerrain(water.data, water.materialIds, faceDefs);
    water.data = w.data; water.materialIds = w.ids;
  }
  result.shadow = shadows ? terrainShadowPositions(section.data, sx, sz, result.localTop, faceDefs) : null;
  result.prepared = true;
  return result;
}
