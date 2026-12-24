// Колізії, пересування, стрибки, промені та позиції спавну.

'use strict';

function collides(x, y, z, r = 0.29, h = 1.72) {
  const legacy = typeof netActive !== 'undefined' && netActive && !networkCatalogWorld
    ? legacyBlockTables[mapIndex] : null;
  return voxelBodySolid(blocks, N, H, x, y, z, r, h, legacy);
}
// Віддалена інтерполяція перевіряє однакові межі воксельного AABB у багатьох кадрах.
// Кеш одного останнього запиту: будь-яка зміна карти, розмірів, таблиці матеріалів
// або ревізії блоків робить попередній результат непридатним.
function getRemoteVoxelCollision() {
  let lastWorld = null, revision = -1, lastN = 0, lastH = 0, lastLegacy = null,
    ax0, bx0, az0, bz0, ay0, by0, result;
  return (x, y, z, r = 0.29, h = 1.72) => {
    const n = N, height = H;
    if (x < r || x > n - r || z < r || z > n - r || y < -0.01) return true;
    const ax = Math.floor(x - r), bx = Math.floor(x + r),
      az = Math.floor(z - r), bz = Math.floor(z + r),
      ay = Math.floor(y + 0.02), by = Math.floor(y + h - 0.02);
    const legacy = netActive && !networkCatalogWorld ? legacyBlockTables[mapIndex] : null;
    if (lastWorld === blocks && revision === voxelMutation && lastN === n &&
        lastH === height && lastLegacy === legacy &&
        ax === ax0 && bx === bx0 && az === az0 && bz === bz0 && ay === ay0 && by === by0)
      return result;
    result = voxelBodySolid(blocks, n, height, x, y, z, r, h, legacy);
    lastWorld = blocks; revision = voxelMutation; lastN = n; lastH = height; lastLegacy = legacy;
    ax0 = ax; bx0 = bx; az0 = az; bz0 = bz; ay0 = ay; by0 = by;
    return result;
  };
}
function move(e, dx, dz, dt, jump = false, swimHeld = false, swimFast = false) {
  if (
    e !== player &&
    !e.dead &&
    (jump || Math.abs(e.vy || 0) > 0.1) &&
    !collides(e.x, e.y, e.z, 0.29, 1.72)
  ) {
    e.duckUntil = 0;
    e.crouchAmount = 0;
  }
  const result = classMovementFor(e).simulate(
    e,
    dx / Math.max(0.001, dt),
    dz / Math.max(0.001, dt),
    dt,
    jump,
    (x, y, z, h) => collides(x, y, z, 0.29, h),
    true,
    false,
    (x, y, z) => resolvedBlockId(get(Math.floor(x), Math.floor(y), Math.floor(z))), true, swimHeld, swimFast
  );
  if (
    !netActive &&
    !e.dead &&
    e.fallDamage104 > 0 &&
    !(e === player && typeof studioRangeSession !== 'undefined' && studioRangeSession)
  ) {
    const damage = e.fallDamage104,
      prev = hitContext;
    hitContext = { gun: 'FALL' };
    try {
      hurt(e, damage, null);
    } finally {
      hitContext = prev;
    }
  }
  return result;
}
function ray(x, y, z, dx, dy, dz, max = 70, includeWater = false) {
  if (!includeWater && netActive && !networkCatalogWorld)
    return voxelRay((a, b, c) => resolvedBlockId(get(a, b, c)), x, y, z, dx, dy, dz, max, includeWater);
  return voxelRay(get, x, y, z, dx, dy, dz, max, includeWater, blocks, N, H);
}
function dir(yaw, pitch) {
  let c = Math.cos(pitch);
  return [Math.sin(yaw) * c, Math.sin(pitch), -Math.cos(yaw) * c];
}
function dist(a, b) {
  return hypot(a.x - b.x, a.z - b.z);
}
function spawnYaw(team) {
  let [x, z] = bases[team];
  return Math.atan2(N / 2 - x, z - N / 2);
}
function freeSpawn(team) {
  const base = bases[team % 4] || bases[0],
    p = pickSpawn(get, N, H, TERRAIN_SURFACE_HEIGHT, base, [player, ...bots], team, null, false);
  return p ? [p.x, p.z] : base.slice();
}
