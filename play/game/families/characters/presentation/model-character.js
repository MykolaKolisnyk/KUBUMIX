// Сумісний рендер персонажів: GLB одяг і голови, живий скелет, пози й анімації.

'use strict';

// Попередня система персонажів: бере з GLB окремі форми одягу та голови, а потім використовує живий скелет
// JavaScript. Не плутати з готовими бойовими GLB.

// Спільні авторські сітки для всіх кольорів шкіри й форм персонажів. Поза, хітбокси, спорядження та мережевий стан використовують живий риг.
(function () {
  const ready = new Set(),
    waiting = new Set(),
    failed = new Map(),
    packPromises = new Map(),
    queue = [],
    assetShapes = new Set();
  let active = 0;
  const lobbyTasks = new Map();
  const stats = {
    packs: 0,
    meshes: 0,
    uniformUses: 0,
    headUses: 0,
    clothUses: 0,
    fallbackUses: 0,
    failed: 0
  };
  window.modelCharacterStatus = () => ({ ...stats, pending: waiting.size });
  const editedPacks = new Set(), editedShapes = new Set();
  let headsEdited = false;
  window.characterPackEdited = skin => editedPacks.has(characterUniformPack(skin)) ||
    editedPacks.has('standard-uniform') || editedPacks.has(characterFestivalPack(skin)) ||
    headsEdited || (skin >= 32 && skin <= 36);
  window.characterShapeEdited = shape => editedShapes.has(shape);
  const shapePattern = /^(paintedUniform507_[A-Za-z0-9_]+|worldGlovePaint507_[A-Za-z0-9_]+|boot177Paint507_[A-Za-z0-9_]+|paintedHead127_[A-Za-z0-9_]+|paintedTorso127|paintedCloth127)$/;
  // Стандартний glTF містить індексовані трикутники, трансформації вузлів і матеріали. Суфікс дубліката .001 у Blender або прив'язка до іменованої деталі кріплять нову геометрію до того самого суглоба.
  function editableCharacterPack(buffer, meta) {
    const doc = openGLB(buffer,'Character model'), glb = doc.json;
    const sceneNodes = KUBUMIXModelImporter.scene(doc);
    const parts = new Map(), heads = {}, accessors = new Map();
    const accessor = index => {
      if (!accessors.has(index)) accessors.set(index, modelAccessor(glb, doc.view, doc.base, index));
      return accessors.get(index);
    };
    function semantic(value) {
      const name = (value || '').replace(/\.\d+$/, '');
      return shapePattern.test(name)?name: null;
    }
    function toneFor(prim) {
      const mat = glb.materials?.[prim.material], rgb = (mat?.pbrMetallicRoughness?.baseColorFactor || [1, 1, 1]).slice(0, 3);
      // Ім'я матеріалу читається людиною; числовий відтінок зберігається в метаданих.
      // Старі авторські GLB теж підтримуються для сумісності з Blender.
      const legacy = /^KUBU_TINT_([0-9.]+)__/.exec(mat?.name || '');
      const value = mat?.extras?.kubuTint ?? (legacy ? Number(legacy[1]) : NaN);
      if (Number.isFinite(value) && rgb.every(c => Math.abs(c - Math.min(1, value)) < 1e-5)) return value;
      return rgb;
    }
    // Експорт Blender зберігає порядок чотирикутників; кеш спрощених голів і запечені бойові риги збігаються з авторськими. Після справжнього редагування читаємо звичайну сітку glTF.
    function stockBlenderPack() {
      const scene = glb.scenes[glb.scene || 0], extra = scene?.extras;
      if (extra?.kubuCharacterPack !== 1 || extra.kubuMeshCount !== glb.meshes?.length ||
         extra.kubuNodeCount !== glb.nodes?.length || sceneNodes.length !== glb.nodes.length) return null;
      const used = new Set();
      for (const node of glb.nodes) {
        if (node.name !== node.extras?.kubuOriginalName ||
           nodeMatrix(node).some((v, i) => Math.abs(v - matrixIdentity[i]) > 1e-7)) return null;
        if (node.mesh !== undefined) {
          if (used.has(node.mesh) || node.name !== glb.meshes[node.mesh]?.name) return null;
          used.add(node.mesh);
        }
      }
      if (used.size !== glb.meshes.length) return null;
      let authored;
      try {
        authored = loadBlenderQuadLibrary(buffer);
      } catch {
        return null;
      }
      const word = new DataView(new ArrayBuffer(4));
      const fingerprint = faces => {
        let h = 2166136261;
        for (const [, pts] of faces) for (const p of pts) for (const v of p) {
          word.setFloat32(0, v === 0?0: v, true);
          for (let k = 0;k < 4;k++) h = Math.imul(h ^ word.getUint8(k), 16777619);
        }
        return (h >>> 0).toString(16).padStart(8, '0');
      };
      const closeTone = (a, b) => Array.isArray(a) && Array.isArray(b)?
        a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 1e-6):
        typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) < 1e-6;
      for (const mesh of glb.meshes) {
        const faces = authored.get(mesh.name);
        if (!faces || fingerprint(faces) !== mesh.extras?.kubuVertexFingerprint) return null;
        for (const prim of mesh.primitives) {
          const tone = toneFor(prim), uv = accessor(prim.attributes.TEXCOORD_0), ix = accessor(prim.indices);
          for (let k = 0;k < ix.length;k += 3) {
            const j = Math.floor(Math.round(uv[ix[k]][0] * 4096 - .5) / 4);
            if (!faces[j] || !closeTone(tone, faces[j][2])) return null;
          }
        }
      }
      const heads = JSON.parse(extra.kubuHeads || '{}');
      if (Object.keys(heads).length) meta.heads = heads;
      return {parts: authored, edited: false};
    }
    const stock = stockBlenderPack();
    if (stock) return stock;
    function visit(index, parent, inherited) {
      const node = glb.nodes[index], matrix = multiplyTransformMatrices(parent, nodeMatrix(node));
      const mesh = glb.meshes?.[node.mesh];
      const name = semantic(node.name) || inherited || semantic(mesh?.name);
      if (mesh) {
        if (!name) throw Error('Name or parent the new object to a character part: ' + node.name);
        if (!parts.has(name)) parts.set(name, []);
        const faces = parts.get(name);
        for (const prim of mesh.primitives) {
          if ((prim.mode ?? 4) !== 4) throw Error('Character mesh must be triangles');
          const positions = accessor(prim.attributes.POSITION).map(p => transformPointByMatrix(matrix, p));
          const idx = prim.indices === undefined?positions.map((_, i) => i): accessor(prim.indices);
          if (idx.length % 3) throw Error('Invalid character triangle index');
          const tone = toneFor(prim);
          // Зберігаємо напрям обходу вершин сітки за дзеркальних трансформацій.
          const det = matrix[0]*(matrix[5] * matrix[10] - matrix[9] * matrix[6]) -
            matrix[4]*(matrix[1] * matrix[10] - matrix[9] * matrix[2]) +
            matrix[8]*(matrix[1] * matrix[6] - matrix[5] * matrix[2]);
          for (let i = 0;i < idx.length;i += 3) {
            const pts = [positions[idx[i]], positions[idx[i+(det < 0?2: 1)]], positions[idx[i+(det < 0?1: 2)]]];
            if (pts.some(p => !p)) throw Error('Invalid character vertex');
            const u = pts[1].map((v, k) => v - pts[0][k]), v = pts[2].map((x, k) => x - pts[0][k]);
            const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], len = Math.hypot(...n);
            if (len > 1e-10) faces.push([n.map(x => x / len), pts, tone]);
          }
        }
      }
      for (const child of node.children || []) visit(child, matrix, name);
    }
    for (const index of glb.scenes[glb.scene || 0].nodes || []) visit(index, matrixIdentity, null);
    for (const name of parts.keys()) {
      const match = /^paintedHead127_(\d+)_(\d+)_(\d+)_(none|band|scarf)_(\d+)_([A-Za-z]+)$/.exec(name);
      if (match) {
        const id = match.slice(1, 6).join(':');
        (heads[id] ??= []).push({color: match[6], shape: name});
      }
    }
    // Відредагована повна голова повинна лишатися доступною для кожної
    // передбаченої групи; видалення цілої групи не маскуємо іншим обличчям.
    const expected = JSON.parse(glb.scenes[glb.scene || 0]?.extras?.kubuHeads || '{}');
    for (const id of Object.keys(expected))
      if (!heads[id]?.length) throw Error('Missing edited head group: ' + id);
    if (Object.keys(heads).length) meta.heads = heads;
    return {parts, edited: true};
  }
  // Обмежує одночасні завантаження ресурсів. Готовий пакет встановлюється тільки після перевірки всіх його
  // деталей.
  function pump() {
    while (active < 4 && queue.length) {
      const key = queue.shift();
      active++;
      fetchModelData(modelResourceURL(modelResourcePaths.characters[key]))
        .then((buffer) => {
          const meta = {},
            {parts, edited} = editableCharacterPack(buffer, meta);
          // Перевіряємо весь пакет до встановлення геометрії; частково завантажених облич не допускаємо.
          if (!parts.size) throw Error('Empty character package');
          const standardGlove = paintedSkinShapeKey('worldGloveJoined','glove',0);
          if (key === 'standard-uniform' && !parts.has(standardGlove)) throw Error('Missing authored standard glove');
          for (const [name, faces] of parts) {
            if (
              !/^(paintedUniform507_|worldGlovePaint507_|boot177Paint507_|paintedHead127_|paintedTorso127$|paintedCloth127$)/.test(
                name
              ) ||
              !faces.length ||
              faces.some((f) => !f[0].every(Number.isFinite) || f[1].some((p) => !p.every(Number.isFinite)))
            )
              throw Error('Invalid character part');
          }
          for (const [id, groups] of Object.entries(meta.heads || {}))
            if (
              !Array.isArray(groups) ||
              groups.some((g) => !parts.has(g.shape) || typeof g.color !== 'string')
            )
              throw Error('Invalid head group');
          for (const [name, faces] of parts) {
            shapesMeshPrimitives[name] = faces;
            assetShapes.add(name);
          }
          // Стандартний і компактний вигляд використовують ту саму авторську
          // рукавичку; редагування в Blender підхоплюється на всіх дистанціях.
          if (key === 'standard-uniform') shapesMeshPrimitives.worldGloveJoined = parts.get(standardGlove);
          // Голова могла з'явитися ще до готовності пакета. Скидаємо трансформовані резервні ділянки кешу, щоб наступний кадр використовував GLB.
          if (meta.heads) {
            for (const [id, groups] of Object.entries(meta.heads)) headAssetGroups.set(id, groups);
            for (const id of paintedMeshCache.keys()) {
              const shape = id.split('|', 1)[0];
              if (parts.has(shape)) paintedMeshCache.delete(id);
            }
          }
          if (edited) {
            editedPacks.add(key);
            if (characterHeadPacks.includes(key)) headsEdited = true;
            for (const name of parts.keys()) editedShapes.add(name);
          }
          ready.add(key);
          stats.packs++;
          stats.meshes += parts.size;
          window.dispatchEvent(new Event('character-pack-ready'));
        })
        .then(() => settlePack(key), error => settlePack(key,error));
    }
  }
  // Спочатку звільняємо слот та мітку очікування, потім повідомляємо
  // споживачів. Наступна спроба не може залишитися без завдання.
  function settlePack(key, error = null) {
    const entry = packPromises.get(key);
    packPromises.delete(key);
    waiting.delete(key);
    active--;
    if (error) {
      modelMarkFailure(failed,key,error);
      stats.failed++;
      const problem = Error(key + ': ' + error.message);
      problem.modelRetryable = error.modelRetryable === true;
      entry?.reject(problem);
    } else entry?.resolve();
    pump();
  }
  // Усі споживачі (зокрема фоновий рендер) ділять один запит пакета.
  // Тимчасовий збій має паузу перед повтором, пошкоджений GLB — не повторюємо.
  function request(key) {
    if (ready.has(key)) return true;
    if (!waiting.has(key) && Object.hasOwn(modelResourcePaths.characters,key) &&
        !modelRetryBlocked(failed,key)) {
      const entry = {};
      entry.promise = new Promise((resolve,reject) => Object.assign(entry,{resolve,reject}));
      void entry.promise.catch(() => {});
      packPromises.set(key,entry);
      waiting.add(key);
      queue.push(key);
      pump();
    }
    return false;
  }
  // Прев'ю очікує тільки власні GLB, а вибраний персонаж має пріоритет.
  function waitForPack(key, priority) {
    if (ready.has(key)) return Promise.resolve();
    if (!Object.hasOwn(modelResourcePaths.characters,key) || modelRetryBlocked(failed,key))
      return Promise.reject(Error('Character pack unavailable: ' + key));
    request(key);
    const entry = packPromises.get(key);
    if (!entry) return Promise.reject(Error('Character pack unavailable: ' + key));
    if (priority) {
      const index = queue.indexOf(key);
      if (index > 0) queue.unshift(...queue.splice(index,1));
    }
    return entry.promise;
  }
  window.ensureCharacterPreviewAssets = async (role, outfit = 0, priority = false, zombie = false, helmet = false) => {
    const variant = zombie ? 0 : Number.isInteger(outfit) && outfit >= 9 && outfit <= 36 ? outfit : 0;
    let face = zombie ? 0 : ({ assault: 0, recon: 1, medic: 2, engineer: 3, support: 4 }[role] ?? 0);
    if (variant >= 32) face = 18 + variant - 32;
    else if (variant === 9) face = 5;
    else if (variant === 10) face = 6;
    else if (variant >= 11 && variant <= 21) face = variant - 4;
    else if (variant >= 22) face = 7 + variant - 22;
    const festival = variant >= 22 && variant <= 31 ? variant : 0;
    const headwear = zombie || helmet ? 'none' : (variant === 9 || skinStyles[variant]?.head === 'scarf' ? 'scarf' : 'none');
    const headPack = festival ? characterFestivalPack(festival) : characterHeadPacks[face >= 18 ? face - 18 : face];
    const packs = new Set([headPack, 'standard-uniform']);
    if (variant >= 9 && variant <= 31) packs.add(characterUniformPack(variant));
    if (variant >= 32) packs.add(characterHeadPacks[variant - 32]);
    await Promise.all([...packs].map(key => waitForPack(key, priority)));
    const groups = headAssetGroups.get(face + ':' + Number(zombie) + ':1:' + headwear + ':' + festival);
    if (!groups?.length || !groups.every(g => assetShapes.has(g.shape)))
      throw Error('Complete head geometry unavailable: ' + headPack);
    return true;
  };
  paintedSkinShape = function (base, part, variant = 0) {
    // Жіночі комплекти зберігаються в окремих GLB відповідних класів.
    const name = paintedSkinShapeKey(base, part, variant);
    // Далекі персонажі використовують уже завантажену базову сітку GLB замість сотень ділянок фарбування. Відредаговану в Blender сітку враховуємо на всіх дистанціях.
    if (typeof compactActorGeometry !== 'undefined' && compactActorGeometry && !editedShapes.has(name)) return base;
    if (assetShapes.has(name)) {
      stats.uniformUses++;
      return name;
    }
    if (Number.isInteger(variant) && variant >= 32 && variant <= 36) request(characterHeadPacks[variant - 32]);
    else if (variant === 0 || (Number.isInteger(variant) && variant >= 9 && variant <= 31))
      request(characterUniformPack(variant));
    stats.fallbackUses++;
    const standard = paintedSkinShapeKey(base, part, 0);
    return assetShapes.has(standard) ? standard : base;
  };
  clothPaintShape = function (base, torso = false) {
    const name = torso ? 'paintedTorso127' : 'paintedCloth127';
    if (assetShapes.has(name)) {
      stats.clothUses++;
      return name;
    }
    request('standard-uniform');
    stats.fallbackUses++;
    return base;
  };
  headGeometry = function (role, zombie, detail = true, headwear = 'none', festival = 0) {
    const id = role + ':' + Number(zombie) + ':' + Number(detail) + ':' + headwear + ':' + festival;
    const groups = headAssetGroups.get(id);
    if (groups?.every((g) => assetShapes.has(g.shape))) {
      stats.headUses++;
      return groups;
    }
    if (festival >= 22 && festival <= 31 && !zombie) request(characterFestivalPack(festival));
    else if (Number.isInteger(role) && role >= 0 && role < 18) request(characterHeadPacks[role]);
    else if (Number.isInteger(role) && role >= 18 && role <= 22) request(characterHeadPacks[role - 18]);
    stats.fallbackUses++;
    return headAssetGroups.get('0:' + Number(zombie) + ':' + Number(detail) + ':none:0') || [];
  };
  // Гість бачить стандартні класи, а не платні косметичні комплекти.
  // Зареєстрований гравець отримує весь каталог у меню, як і раніше.
  // Перед боєм незалежно від типу акаунта обов'язково чекаємо усі пакети.
  window.ensureLobbyCharacterModels = (guestOnly = false) => {
    const scope = guestOnly ? 'guest' : 'all';
    if (!lobbyTasks.has(scope)) {
      const keys = guestOnly
        ? ['standard-uniform', ...characterHeadPacks.slice(0, 5)]
        : Object.keys(modelResourcePaths.characters);
      const task = Promise.allSettled(keys.map(key => waitForPack(key,false))).then(results => {
        const failure = results.find(result => result.status === 'rejected');
        if (failure) throw failure.reason;
      }).catch(error => { lobbyTasks.delete(scope); throw error; });
      lobbyTasks.set(scope, task);
      void task.catch(() => {});
    }
    window.characterModelReady = lobbyTasks.get(scope);
    return window.characterModelReady;
  };
})();

// Завантажує спільні бібліотеки поз і напрямків руху для попереднього рендера персонажів.

// Відтворення GLB-анімації зберігає живе прицілювання, IK, хітбокси, зіткнення зі світом і мережевий стан.
(function () {
  const basePose = rigPose,
    basePart = animatedPartPoint,
    baseShot = shotPartMotion;
  const stats = {
    poseLibrary: 'loading',
    poseFrames: 0,
    proceduralFrames: 0,
    weaponClips: 0,
    weaponFrames: 0,
    weaponFallbacks: 0,
    gaitAssets: 0,
    gaitFrames: 0,
    gaitLoadsFailed: 0,
    gaitBanks: 0
  };
  window.modelAnimationStatus = () => ({ ...stats });
  function read(buffer) {
    const {view:d,base:bin,json:g}=openGLB(buffer,'Animation');
    const accessors = new Map(), validatedTimes = new Set();
    function acc(i, type) {
      const a = g.accessors?.[i], v = g.bufferViews?.[a?.bufferView];
      const k = { SCALAR: 1, VEC3: 3 }[type];
      if (!a || !v || a.type !== type || a.componentType !== 5126 ||
          v.byteStride || v.buffer !== 0 || !Number.isSafeInteger(a.count) || a.count <= 0)
        throw Error('Unsupported animation accessor');
      if (accessors.has(i)) return accessors.get(i);
      const values = packedGLBAccessor(g,d,bin,i);
      if (!values.every(Number.isFinite)) throw Error('Non-finite animation value');
      accessors.set(i, values);
      return values;
    }
    const clips = new Map();
    for (const a of g.animations || []) {
      if (typeof a.name !== 'string' || !a.name || clips.has(a.name)) throw Error('Duplicate or unnamed animation');
      const ch = new Map();
      for (const c of a.channels) {
        const s = a.samplers[c.sampler];
        if (c.target.path === 'translation' && s.interpolation === 'LINEAR') {
          const time = acc(s.input, 'SCALAR'), value = acc(s.output, 'VEC3');
          if (!g.nodes?.[c.target.node] || ch.has(c.target.node) || value.length !== time.length * 3)
            throw Error('Invalid or duplicate animation channel');
          if (!validatedTimes.has(s.input)) {
            if (time[0] < 0) throw Error('Negative animation keyframe');
            for (let j = 1; j < time.length; j++)
              if (time[j] <= time[j - 1]) throw Error('Unordered animation keyframes');
            validatedTimes.add(s.input);
          }
          ch.set(c.target.node, { time, value });
        }
      }
      clips.set(a.name, ch);
    }
    return { nodes: g.nodes, clips };
  }
  async function get(url) {
    // GLB рухів зброї містять тільки вузли анімації та ключові кадри.
    return read(await fetchModelData(modelResourceURL(url)));
  }
  // Один інтервал для каналів, які використовують спільний accessor часу.
  function animationSpan(time, t) {
    let lo = 0,
      hi = time.length - 1;
    if (t <= time[0]) hi = 0;
    else if (t >= time[hi]) lo = hi;
    else
      while (lo + 1 < hi) {
        const mid = (lo + hi) >> 1;
        if (time[mid] <= t) lo = mid;
        else hi = mid;
      }
    const f = hi === lo ? 0 : (t - time[lo]) / (time[hi] - time[lo]);
    return { lo: lo * 3, hi: hi * 3, f };
  }
  function sampleAnimationSpan(value, { lo, hi, f }) {
    return [
      value[lo] + (value[hi] - value[lo]) * f,
      value[lo + 1] + (value[hi + 1] - value[lo + 1]) * f,
      value[lo + 2] + (value[hi + 2] - value[lo + 2]) * f
    ];
  }
  // Спільна інтерполяція для всіх авторських каналів руху.
  function sample(ch, t) {
    return ch ? sampleAnimationSpan(ch.value, animationSpan(ch.time,t)) : null;
  }
  let library = null;
  window.modelPoseReady = get('game/object-types/characters/shared/animations/shared/pose-library.glb')
    .then((x) => {
      for (const name of ['idle', 'preview-idle', 'crouch-idle', 'walk', 'run', 'crouch-walk']) {
        const clip = x.clips.get(name);
        if (!clip || clip.size !== 15) throw Error('Missing authored pose: ' + name);
      }
      library = x;
      stats.poseLibrary = 'ready';
    })
    .catch((e) => {
      stats.poseLibrary = 'error';
      throw e;
    });
  void window.modelPoseReady.catch(() => {});
  function poseAt(name, phase) {
    const clip = library?.clips.get(name);
    if (!clip || clip.size !== 15) return null;
    const t = ((phase % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI), p = new Array(15);
    let time = null, span = null;
    for (let i = 0; i < 15; i++) {
      const ch = clip.get(i);
      if (!ch) return null;
      // Для різних сіток ключових кадрів інтервал обчислюється окремо.
      if (ch.time !== time) { time = ch.time; span = animationSpan(time, t); }
      p[i] = sampleAnimationSpan(ch.value, span);
    }
    return p;
  }
  function close(a, b, eps) {
    return a && b && a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= eps);
  }
  // Авторський напрямлений рух містить нахил стоп та окремі зразки дихання. Цей шлях лише для стандартної ходи землею; переходи, політ і приземлення зберігають точну IK.
  const gaitCache = new Map(),
    gaitPending = new Map(),
    gaitFailed = new Map(),
    TAU = 2 * Math.PI;
  const directions = [
    [0, -1],
    [Math.SQRT1_2, -Math.SQRT1_2],
    [1, 0],
    [Math.SQRT1_2, Math.SQRT1_2],
    [0, 1],
    [-Math.SQRT1_2, Math.SQRT1_2],
    [-1, 0],
    [-Math.SQRT1_2, -Math.SQRT1_2]
  ];
  // Кожен GLB містить усі напрямки одного виду руху. Назва кліпу
  // складається з ключа руху й фази дихання; самі кадри не змінені.
  // Банки руху готуємо на екрані завантаження бою, а не під час першого бігу.
  function loadGait(path) {
    if (gaitCache.has(path)) return Promise.resolve(gaitCache.get(path));
    if (gaitPending.has(path)) return gaitPending.get(path);
    if (modelRetryBlocked(gaitFailed, path)) return Promise.resolve(null);
    const task = get(path).then(x => {
      const bank = new Map();
      const expected = Object.keys(modelResourcePaths.gaits).filter(k => modelResourcePaths.gaits[k] === path);
      if (x.clips.size !== expected.length * 17) throw Error('Invalid gait library');
      for (const k of expected) {
        const clips = new Map();
        for (let breath = 0; breath <= 16; breath++) {
          const name = 'breath-' + breath;
          const clip = x.clips.get(k + '/' + name);
          if (!clip || clip.size !== 17 || [...clip.values()].some(v => v.time.length !== 257))
            throw Error('Invalid gait clip ' + k);
          clips.set(name, clip);
        }
        bank.set(k, { nodes: x.nodes, clips });
      }
      gaitCache.set(path, bank);
      stats.gaitAssets += bank.size;
      stats.gaitBanks++;
      return bank;
    }).catch(e => {
      modelMarkFailure(gaitFailed, path, e);
      stats.gaitLoadsFailed++;
      return null;
    }).finally(() => gaitPending.delete(path));
    gaitPending.set(path, task);
    return task;
  }
  function gaitClip(key) {
    const path = modelResourcePaths.gaits[key];
    if (!path) return null;
    if (gaitCache.has(path)) return gaitCache.get(path).get(key) || null;
    // Аварійний резерв не блокує рендер, якщо файл був недоступний під час підготовки.
    if (gaitPending.size < 2) void loadGait(path);
    return null;
  }
  function wrapAngle(t) {
    return ((t % TAU) + TAU) % TAU;
  }
  function gaitPose(phase, move, preview, zombie, crouch, gait) {
    if (preview || gait?.air > 0 || gait?.land > 0 || !Number.isFinite(phase)) return null;
    const prefix = zombie ? 'infected-' : '';
    let key;
    if (zombie && move === 0) key = 'infected-idle-0';
    else {
      if (move < 0.998 || move > 1.001) return null;
      const c = zombie ? 0 : crouch || 0;
      if (c > 0.001 && c < 0.999) return null;
      let dx = gait?.dx ?? 0,
        dz = gait?.dz ?? -1,
        l = Math.hypot(dx, dz);
      if (l > 1) {
        dx /= l;
        dz /= l;
      }
      const d = directions.findIndex(([x, z]) => Math.abs(x - dx) < 0.0007 && Math.abs(z - dz) < 0.0007);
      if (d < 0) return null;
      const sprint = clamp(gait?.sprint ?? ((gait?.speed || 0) - 5.5) / 2.5, 0, 1);
      let mode = c >= 0.999 ? 'crouch' : 'walk';
      if (mode !== 'crouch' && directions[d][1] < 0) {
        if (sprint >= 0.999) mode = 'run';
        else if (sprint > 0.001) return null;
      }
      key = prefix + mode + '-' + d;
    }
    const x = gaitClip(key);
    if (!x) return null;
    const breath = gait?.breathTime87 ?? performance.now() * 0.0022 + (gait?.breathOffset87 || 0);
    if (!Number.isFinite(breath)) return null;
    const b = (wrapAngle(breath) / TAU) * 16,
      b0 = Math.floor(b),
      b1 = b0 + 1,
      bf = b - b0;
    const p = (wrapAngle(phase) / TAU) * 256,
      p0 = Math.floor(p),
      p1 = p0 + 1,
      pf = p - p0;
    const lo = x.clips.get('breath-' + b0),
      hi = x.clips.get('breath-' + b1);
    if (!lo || !hi) return null;
    const points = new Array(17), start = p0 * 3, end = p1 * 3;
    for (let i = 0; i < 17; i++) {
      const a = lo.get(i).value, b = hi.get(i).value, point = new Array(3);
      for (let k = 0; k < 3; k++) {
        const a0 = a[start + k] + (a[end + k] - a[start + k]) * pf,
          b0 = b[start + k] + (b[end + k] - b[start + k]) * pf;
        point[k] = a0 + (b0 - a0) * bf;
      }
      points[i] = point;
    }
    const pitch = { 11: points[15][0], 14: points[16][0] };
    points.length = 15;
    points.footPitch = pitch;
    stats.gaitFrames++;
    return points;
  }
  rigPose = function (
    phase = 0,
    move = 0,
    preview = false,
    zombie = false,
    crouch = poseContext,
    gait = null
  ) {
    const baked = gaitPose(phase, move, preview, zombie, crouch, gait);
    if (baked) {
      stats.poseFrames++;
      return baked;
    }
    // У спокої запечений цикл GLB має ті самі 15 опорних точок, що й combatPose; артикуляція кожної стопи дорівнює нулю.
    const still = move === 0 && !zombie && !(gait?.air > 0) && !(gait?.land > 0);
    if (still && (preview || crouch === 0 || crouch === 1)) {
      const breath = gait?.breathTime87 ?? performance.now() * 0.0022 + (gait?.breathOffset87 || 0);
      const p = poseAt(preview ? 'preview-idle' : crouch === 1 ? 'crouch-idle' : 'idle', breath);
      if (p) {
        p.footPitch = { 11: 0, 14: 0 };
        stats.poseFrames++;
        return p;
      }
    }
    const original = basePose(phase, move, preview, zombie, crouch, gait);
    // За повної стандартної швидкості можна використовувати вибірки суглобів GLB, якщо вони близькі до живого руху. Зміна напряму, змішування, приземлення й IK лишаються динамічними.
    if (
      !preview &&
      !zombie &&
      move > 0.995 &&
      Math.abs(gait?.dx || 0) < 0.02 &&
      (gait?.dz ?? -1) < -0.98 &&
      !(gait?.air > 0.01) &&
      !(gait?.land > 0.01)
    ) {
      const sprint = gait?.sprint ?? ((gait?.speed || 0) - 5.5) / 2.5;
      const p = poseAt(crouch > 0.995 ? 'crouch-walk' : sprint > 0.98 ? 'run' : 'walk', phase);
      if (p && original.every((x, i) => close(x, p[i], 0.002))) {
        p.footPitch = original.footPitch;
        stats.poseFrames++;
        return p;
      }
    }
    stats.proceduralFrames++;
    return original;
  };
  // Відкладено вибираємо стандартні рухи деталей зброї; нестандартна оптика, розташування й віддача залишаються під наявною логікою.
  const motions = new Map(),
    pending = new Map(),
    failed = new Map(),
    valid = new Set([
      'KX12',
      'MX09',
      'EX11',
      'HX36',
      'KX24',
      'MX13',
      'VX24',
      'EX16',
      'HX44',
      'VX90',
      'KX07',
      'EX08',
      'KX18',
      'MX21',
      'VX10',
      'KX31',
      'KX42',
      'VX42',
      'VX19',
      'MX05',
      'MX30',
      'EX24',
      'EX32',
      'HX25',
      'HX52',
      'KX50',
      'VX91',
      'VX55',
      'MX38',
      'EX44',
      'HX64',
      'KX77',
      'KX66',
      'VX62',
      'MX47',
      'EX60',
      'HX80',
      'px12',
      'px17',
      'px20',
      'px05',
      'px06',
      'px01',
      'px02',
      'px03',
      'px04',
      'px07'
    ]);
  const key = (part, p) => part + '|' + p.map((v) => Math.round(v * 1e5)).join(',');
  // Усі штатні кліпи зброї кешуємо до входу в матч. Більше не викидаємо
  // їх із кешу при зміні класу: це спричиняло повторні запити під час пострілів.
  function loadWeaponMotion(type) {
    if (!valid.has(type)) return Promise.resolve(null);
    if (motions.has(type)) return Promise.resolve(motions.get(type));
    if (pending.has(type)) return pending.get(type);
    if (modelRetryBlocked(failed, type)) return Promise.resolve(null);
    const task = get(modelResourcePaths.weapons[type.toLowerCase()])
      .then(x => {
        x.index = new Map();
        for (let i = 0; i < x.nodes.length; i++) {
          const n = x.nodes[i];
          if (n.extras?.motionPart) x.index.set(key(n.extras.motionPart, n.translation), i);
        }
        motions.set(type, x);
        stats.weaponClips++;
        return x;
      }).catch(e => {
        modelMarkFailure(failed, type, e);
        stats.weaponFallbacks++;
        return null;
      }).finally(() => pending.delete(type));
    pending.set(type, task);
    return task;
  }
  function motionAsset(type) {
    if (!valid.has(type)) return null;
    if (motions.has(type)) return motions.get(type);
    if (pending.size < 2) void loadWeaponMotion(type);
    return null;
  }
  window.warmWeaponMotion = type => { if (pending.size < 2) void loadWeaponMotion(type); };
  // Кеші gaitPending/pending об'єднують паралельні звернення до того самого файла.
  // Перед боєм готуємо всі рухи бійців і зброї; заражені потрібні лише у відповідних режимах.
  window.ensureBattleAnimationAssets = async (progress = () => {}, mode) => {
    const includeInfected = ![-1, 0, 1, 2].includes(mode);
    const paths = [...new Set(Object.values(modelResourcePaths.gaits))]
      .filter(path => includeInfected || !path.includes('/infected/'));
    const types = [...valid];
    // Вага банків відповідає розмірам файлів; рухи зброї значно менші.
    const gaitWeight = path => ({
      'soldiers/crouch.glb': 5144824, 'soldiers/walk.glb': 5061204,
      'soldiers/run.glb': 2222116, 'infected/walk.glb': 4485724,
      'infected/run.glb': 2222600, 'infected/idle.glb': 715032
    })[path.split('/').slice(-2).join('/')] || 1000000;
    const items = [
      ...paths.map(path => ({weight: gaitWeight(path), ready: gaitCache.has(path), load: () => loadGait(path)})),
      ...types.map(type => ({weight: 196132, ready: motions.has(type), load: () => loadWeaponMotion(type)}))
    ];
    const total = items.reduce((sum, item) => sum + item.weight, 0);
    let complete = items.filter(item => item.ready).reduce((sum, item) => sum + item.weight, 0);
    progress(complete / total);
    const remaining = items.filter(item => !item.ready).sort((a, b) => b.weight - a.weight);
    // Одна черга для банків ходьби та кліпів; вже запущені ресурси
    // завершуються до виходу при помилці.
    await loadAssetBatch(remaining,6,async item=>{
      await item.load();
      complete+=item.weight;
      progress(complete/total);
    });
  };
  shotPartMotion = function (age) {
    return { ...baseShot(age), assetAge: age };
  };
  animatedPartPoint = function (model, part, point, r, motion, type) {
    const original = basePart(model, part, point, r, motion, type);
    if(r?.active)return original; // Єдина фаза перезарядки для деталей і контактів рук.
    const reload = r?.active,
      age = motion?.assetAge,
      shot = !reload && Number.isFinite(age) && age >= 0 && age <= 435;
    if (!reload && !shot) return original;
    const x = motionAsset(type);
    if (!x) return original;
    const i = x.index.get(key(part, point));
    if (i === undefined) return original;
    const clip = x.clips.get(reload ? 'reload' : 'shoot'),
      ch = clip?.get(i);
    if (!ch) return original;
    const last = ch.time[ch.time.length - 1],
      t = reload ? clamp(r.t, 0, 1) * last : age / 1000,
      p = sample(ch, t);
    if (shot) p[0] += recoilCurve(age, String(type).startsWith('px') ? 'PISTOL' : type);
    if (close(original, p, 0.004)) {
      stats.weaponFrames++;
      return p;
    }
    stats.weaponFallbacks++;
    return original;
  };
})();
