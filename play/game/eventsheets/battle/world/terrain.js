// Event Sheet ландшафту: зміни ігрової карти, черга секцій та підключення матеріалів до ENGINE.

'use strict';

// Кеш секцій ландшафту, зміни блоків, об’єднання граней і вибір секцій для перебудови.

const worldSunDirection = [-0.48, 0.82, 0.35];

const terrainBakeState = {
  map: -1,
  shadows: null,
  world: null,
  reused: 0,
  rebuilt: 0,
  top: 0,
  pending: new Set(),
  immediate: new Set(),
  changes: new Map(),
  quality: null,
  sunDirection: null,
  sectionColumnTopHeights: null,
  dirtySectionColumnTops: new Set()
};
const trackedSet = set;
set = function (x, y, z, t) {
  if (terrainBakeState.world !== blocks || !inside(x, y, z)) return trackedSet(x, y, z, t);
  const index = idx(x, y, z),
    before = blocks[index],
    out = trackedSet(x, y, z, t),
    after = blocks[index];
  if (before === after) return out;
  // Порівнюємо з матеріалом до першої зміни цієї клітинки у поточній черзі.
  // Повторні зміни й скасування до перебудови не створюють зайві запити тіней.
  const original = terrainBakeState.changes.get(index) ?? before;
  if (original === after) terrainBakeState.changes.delete(index);
  else terrainBakeState.changes.set(index, original);
  if (typeof radarMark === 'function') radarMark(x, y, z);
  if (after) terrainBakeState.top = Math.max(terrainBakeState.top, y + 1);
  const tops = terrainBakeState.sectionColumnTopHeights;
  if (tops) {
    const k = (x >> 3) + (z >> 3) * Math.ceil(N / 8);
    if (after) tops[k] = Math.max(tops[k], y + 1);
    else if (y + 1 === tops[k]) terrainBakeState.dirtySectionColumnTops.add(k);
  }
  return out;
};

// Перед переходом зі статичної геометрії в рухому (і назад)
// усі секції, що містять змінені блоки або їхні сусідні грані,
// мають встановитися в тому самому кадрі. Тіньові залежності
// далі оновлює звичайна бюджетована черга.
function queueTerrainTransition(cells) {
  if (terrainBakeState.world !== blocks) return;
  const cols = Math.ceil(N / 8), {immediate,pending} = terrainBakeState;
  for (const [x,y,z] of cells) if (inside(x,y,z)) markTerrainRect(immediate,N,cols,x,z,2);
  for (const key of immediate) pending.add(key);
  if (immediate.size) dirty = true;
}

// Єдиний шлях звільнення секцій для зміни карти та виходу з матчу.
function clearTerrainSections(){
  cancelTerrainWorker(false);
  nativeGameGeometry?.clearTerrain();
  terrain.count = 0;
}
// Напрямок сонця встановлює сцена; DDA-кеш належить ENGINE.
function terrainSunOffsets() {
  return cachedTerrainSunOffsets(worldSunDirection, voxelRay);
}
// Єдине правило непрозорості для матеріалів карти, включно зі старим форматом.
function terrainSunOpaque(t, legacy) {
  const id = legacy?.[t] ?? t;
  return id !== 0 && id !== 24;
}
function terrainSunSampler(world, n, h, legacy) {
  // Якщо сцена змінить напрямок на нештатний, використовуємо загальний DDA.
  const path = terrainSunOffsets();
  if (!path) return (x, y, z) => ray(x + .5, y + .5, z + .5, ...worldSunDirection, 23).a !== undefined;
  const area = n * n, end = path.length - 3;
  const linear = new Int32Array(path.length / 3), opaque = new Uint8Array(256);
  for (let i = 0; i < path.length; i += 3)
    linear[i / 3] = path[i] + n * path[i + 2] + area * path[i + 1];
  // Рівно та сама прозорість, що у ray(..., includeWater=false):
  // тільки повітря і матеріал 24 не зупиняють промінь, з урахуванням старих карт.
  for (let i = 0; i < 256; i++) opaque[i] = +terrainSunOpaque(i, legacy);
  return (x, y, z) => {
    // У межах карти усі адреси можна читати одним лінійним індексом.
    if (x < n && x + path[end] >= 0 && y >= 0 && y + path[end + 1] < h &&
        z >= 0 && z + path[end + 2] < n) {
      const start = x + n * z + area * y;
      for (let i = 0; i < linear.length; i++) if (opaque[world[start + linear[i]]]) return true;
      return false;
    }
    // На краях не читаємо сусідній рядок замість повітря. Промінь
    // рухається лише в -X,+Y,+Z; після виходу в цих напрямках вже не повернеться.
    for (let i = 0; i < path.length; i += 3) {
      const a = x + path[i], b = y + path[i + 1], c = z + path[i + 2];
      if (a < 0 || b >= h || c >= n) break;
      if (a < n && b >= 0 && c >= 0 && opaque[world[a + n * c + area * b]]) return true;
    }
    return false;
  };
}

// GPU буфери створюються і змінюються тільки в головному потоці.
function installTerrainSection(k,result,sx,sz,shadows){
  nativeGameGeometry.setWorld(blocks);
  const oldCount = nativeGameGeometry.sections.get(k)?.count ?? 0;
  const installed = nativeGameGeometry.installTerrain(k,result,sx,sz,shadows,faces);
  terrain.count += installed.count - oldCount;
}
function rebuild() {
  // Під час завантаження матчу геометрія будується ще до першого drawWorld.
  // Беремо освітлення саме поточної карти, а не попереднього матчу.
  if (typeof sceneSun === 'function') worldSunDirection.splice(0, 3, ...sceneSun());
  const legacy = typeof netActive !== 'undefined' && netActive && !networkCatalogWorld
    ? legacyBlockTables[mapIndex] : null;
  let begin = performance.now(),
    shadows = cfg.shadowQuality > 0,
    quality = cfg.quality,
    reset =
      terrainBakeState.map !== mapIndex ||
      terrainBakeState.shadows !== shadows ||
      terrainBakeState.quality !== quality ||
      (shadows && worldSunDirection.some((v, i) => v !== terrainBakeState.sunDirection?.[i])) ||
      terrainBakeState.world !== blocks,
    S = 8,
    cols = Math.ceil(N / S),
    changed = terrainBakeState.pending;
  if (reset) {
    if (typeof radarInvalidate === 'function') radarInvalidate();
    clearTerrainSections();
    if (terrainBakeState.world !== blocks) terrainBakeState.immediate.clear();
    changed.clear();
    for (let i = 0; i < cols * cols; i++) changed.add(i);
    let top = blocks.length - 1;
    while (top >= 0 && !blocks[top]) top--;
    terrainBakeState.top = Math.max(1, Math.floor(top / (N * N)) + 1);
    terrainBakeState.sectionColumnTopHeights = new Uint16Array(cols * cols);
    terrainBakeState.sectionColumnTopHeights.fill(terrainBakeState.top);
    terrainBakeState.dirtySectionColumnTops.clear();
    for (let i = 0; i < cols * cols; i++) terrainBakeState.dirtySectionColumnTops.add(i);
    terrainBakeState.world = blocks;
    terrainBakeState.map = mapIndex;
    terrainBakeState.shadows = shadows;
    terrainBakeState.quality = quality;
    terrainBakeState.sunDirection = worldSunDirection.slice();
  } else if (terrainBakeState.changes.size) {
    markTerrainChanges(changed, terrainBakeState.changes, blocks, N, cols, shadows,
      shadows ? terrainSunOffsets() : null, id => terrainSunOpaque(id, legacy));
  }
  terrainBakeState.changes.clear();
  const occupiedH = terrainBakeState.top;
  const loadingBudget = !!terrainBakeState.loadingBudget;
  const budgeted = loadingBudget ||
    (!reset && (['play', 'chat', 'pause'].includes(state) ||
      (state === 'teamselect' && battleRedeploy)));
  let rebuilt = 0;
  const legacyTree = typeof netActive !== 'undefined' && netActive && !networkCatalogWorld
    ? (x, y, z) => materialTree(blocks, N, occupiedH, x, y, z) : null;
  const workerAllowed = !reset && !loadingBudget && budgeted &&
    !!player && (state === 'play' || state === 'chat') &&
    !legacyTree && (!shadows || !!terrainSunOffsets());
  // Позначаємо залежні секції до прийняття застарілих результатів Worker.
  const immediate = terrainBakeState.immediate;
  // Worker міг отримати знімок до відриву/приземлення. Його результат
  // не може перезаписати вже актуальну секцію. Незалежна робота лишається.
  if (terrainJob && immediate.has(terrainJob.k)) cancelTerrainWorker(true);
  if (terrainWorkerExpired()) failTerrainWorker();
  if (!workerAllowed && terrainWorkerBusy()) cancelTerrainWorker(true);
  const completed = workerAllowed ? takeTerrainWorker(changed) : null;
  if (completed) {
    installTerrainSection(completed.k, completed.result, completed.sx, completed.sz, shadows);
    rebuilt++;
  }
  // Під час звичайного завдання немає синхронної роботи. Зіткнення й читання вокселів використовують реальний світ; тільки рендер очікує новий буфер.
  if (workerAllowed && terrainWorkerBusy() && rebuilt === 0 && immediate.size === 0) {
    dirty = true;
    return;
  }
  // Вибираємо пріоритети лише після прийняття або повернення завдання.
  // Поки Worker рахує секцію, головний потік не сортує чергу і не
  // створює контекст освітлення. Повернена після помилки секція вже тут.
  const urgent = [...immediate].filter(key=>changed.has(key));
  const ordinary = changed.size === 0 ? [] : budgeted && player
    ? nearestTerrainSections(changed, cols, player, loadingBudget ? 16 : 2)
    : [...changed];
  const batch = [...urgent, ...ordinary.filter(key=>!immediate.has(key))];
  let context = null;
  function synchronousContext() {
    if (context) return context;
    // Ці ресурси потрібні тільки для синхронної побудови, не при
    // очікуванні, прийнятті готового буфера чи передаванні нової роботи.
    const cache = new Map();
    const sunOccluded = shadows ? terrainSunSampler(blocks, N, H, legacy) : null;
    function sunlight(x, y, z) {
      if (!shadows) return 1;
      const key = x + 2 + 512 * (z + 2) + 262144 * (y + 2);
      const cached = cache.get(key);
      if (cached !== undefined) return cached;
      const value = sunOccluded(x, y, z) ? (y < TERRAIN_SURFACE_HEIGHT ? 0.76 : 0.69) : 1;
      cache.set(key, value);
      return value;
    }
    return context = {
      nWorld: N, surface: TERRAIN_SURFACE_HEIGHT, faceDefs: faces, sample: get, resolve: resolvedBlockId,
      legacyTree,
      hasBlock: id => !!blockCatalog[id], tile: id => blockCatalog[id].tile,
      hasFaceMaterials: id => blockModelMaterials?.[id]?.hasFaceMaterials,
      hasFaceColors: id => blockModelMaterials?.[id]?.hasFaceColors,
      color: terrainBlockColor, faceIndex: blockFaceIndex, faceMaterial: blockFaceMaterial,
      sunlight, quality
    };
  }
  for (let k of batch) {
    if (!changed.has(k)) continue; // Завершені або скасовані завдання можуть змінити множину очікування.
    const urgent = immediate.has(k);
    if (!urgent && workerAllowed && terrainWorkerBusy()) break;
    if (
      !urgent && budgeted &&
      rebuilt > 0 &&
      (rebuilt >= (loadingBudget ? 16 : 2) || performance.now() - begin > (loadingBudget ? 18 : 4))
    )
      break;
    changed.delete(k);
    let sx = (k % cols) * S,
      sz = Math.floor(k / cols) * S;
    const tops = terrainBakeState.sectionColumnTopHeights;
    if (terrainBakeState.dirtySectionColumnTops.delete(k)) tops[k] = sectionTop(blocks, N, sx, sz, tops[k]);
    const localTop = tops[k];
    if (!urgent && workerAllowed && nativeGameGeometry.sections.has(k) &&
        enqueueTerrainWorker(k, sx, sz, localTop, shadows, quality)) break;
    rebuilt++;
    const result = generateTerrainSection(synchronousContext(), sx, sz, localTop);
    installTerrainSection(k, result, sx, sz, shadows);
    if (urgent) {
      immediate.delete(k);
      terrainForceSync.delete(k);
    }
  }
  if (!rebuilt && !reset) {
    dirty = changed.size > 0 || terrainWorkerBusy();
    return;
  }
  terrain.data.length = 0;
  terrainRevision++;
  dirty = changed.size > 0 || terrainWorkerBusy();
  terrainBakeState.rebuilt = rebuilt;
  terrainBakeState.reused = cols * cols - rebuilt;
}
