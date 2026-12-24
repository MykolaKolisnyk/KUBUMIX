// Стан воксельного світу, адресація, захист, зміна і розміщення блоків.

'use strict';

// Стан воксельного світу: адресація, читання, зміна блоків, захист оригінального рельєфу та інвалідація кешів.
// Спільний стан блоків (Family).
// Стан воксельного світу, адресація, захист блоків.

'use strict';

const voxelDamage = new Map();
let voxelMutation = 0;
let activeSpawnMarkers = [],
  spawnFloor = new Map();
let N = 56,
  blocks = new Uint8Array(N * N * 14);
let H = 14;
const idx = (x, y, z) => x + N * (z + N * y),
  inside = (x, y, z) => x >= 0 && z >= 0 && x < N && z < N && y >= 0 && y < H;
// Читає значення блока; за межами карти повертає повітря (0).
function get(x, y, z) {
  return inside(x, y, z) ? blocks[idx(x, y, z)] : 0;
}
// Прив'язка до встановленого буфера світу, щоб попередній бій не захищав нову карту.
let contraOriginal = null, contraWorld = null;
// Зберігає копію оригінального рельєфу для режиму «Контра»; споруджені гравцями блоки виключає із захисту.
function installContraProtection(mode, built = []) {
  contraWorld = blocks;
  contraOriginal = Number(mode) === 0 ? blocks.slice() : null;
  if (contraOriginal) for (const k of built) {
    if (Number.isSafeInteger(k) && k >= 0 && k < contraOriginal.length) contraOriginal[k] = 0;
  }
}
// Перевіряє захищеність блока тільки в буфері поточної карти.
function originalTerrainAt(x, y, z) {
  return !!contraOriginal && inside(x, y, z) && contraWorld === blocks &&
    isOriginalTerrainProtected(modeIndex, contraOriginal, idx(x, y, z));
}
// Перевіряє допустимість руйнування з урахуванням меж, матеріалу і режиму гри.
function canDamageTerrainAt(x, y, z, t = get(x, y, z)) {
  return inside(x, y, z) && resolvedBlockId(t) !== 24 && isTerrainDamageAllowed(modeIndex,
    contraWorld === blocks ? contraOriginal : null, idx(x, y, z), t);
}
// Змінює блок, не порушуючи локальний захист; мережеві події застосовуються авторитетно. Скидає накопичену шкоду та оновлює залежні ефекти.
function set(x, y, z, t) {
  if (inside(x, y, z)) {
    const k = idx(x, y, z);
    const old = blocks[k];
    // Авторитетні онлайн-події застосовуються як отримано. Локальний бій не змінює захищений воксель навіть через другорядний записувач світу.
    if (originalTerrainAt(x, y, z) && t !== contraOriginal[k] &&
        (typeof netActive === 'undefined' || !netActive)) return;
    blocks[k] = t;
    if (old !== blocks[k]) {
      voxelMutation++;
      if (typeof invalidateSnowRoof === 'function') invalidateSnowRoof(x, y, z, blocks[k]);
      if (typeof removeCollectionSprays === 'function') removeCollectionSprays(x, y, z);
    }
    voxelDamage.delete(k);
  }
}

;

// Розміщення блоків під час бою.

function place() {
  if (cool > 0 || slot !== 3 || blocksLeft <= 0 || player.dead) return;
  let v = placementCombatModels();
  if (!v) return;
  let [x, y, z] = v;
  set(x, y, z, 8 + player.team);
  if (!get(x, y, z)) return;
  blocksLeft--;
  builds++;
  dirty = true;
  cool = 0.14;
  blockAt = performance.now();
  sound('place122');
}
