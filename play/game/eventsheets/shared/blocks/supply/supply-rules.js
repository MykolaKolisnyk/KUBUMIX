// Правила запасів, розміщення, підбирання та визначення власної бази.

'use strict';

const supplyBlockType = 6;
const supplyCapacity = Object.freeze({ ammo: 240, sideammo: 120, health: 200, armor: 150, blocks: 120 });
const survivalSupplyKinds = Object.freeze(Object.keys(supplyCapacity));
function supplyCell(q) {
  return [Math.floor(q.x), q.y, Math.floor(q.z)];
}
function supplyAlive(q, get) {
  return get(...supplyCell(q)) === supplyBlockType;
}
function createSupplyEntry(kind, v, id) {
  return { kind, id, x: v[0] + 0.5, y: v[1], z: v[2] + 0.5, stock: supplyCapacity[kind] };
}
function supplyTargetVisible(get, origin, t) {
  if (
    !t ||
    ![t.x, t.y, t.z].every(Number.isInteger) ||
    !sprayNormal(t.n) ||
    !t.type ||
    get(t.x, t.y, t.z) !== t.type
  )
    return false;
  const v = [t.x, t.y, t.z],
    n = t.n,
    center = v.map((a, i) => a + 0.5 + n[i] * 0.5),
    delta = center.map((a, i) => a - origin[i]),
    d = Math.hypot(...delta);
  if (
    d > BUILD_REACH ||
    d < 0.001 ||
    get(...v.map((a, i) => a + n[i])) ||
    n.reduce((a, x, i) => a + x * (origin[i] - center[i]), 0) <= 0
  )
    return false;
  const hit = voxelRay(get, ...origin, ...delta.map((a) => a / d), d + 0.01);
  return hit.a === v[0] && hit.b === v[1] && hit.c === v[2] && hit.last?.every((a, i) => a === v[i] + n[i]);
}
function supplyPlacement(p, t, actors, get, n, h) {
  if (
    !p ||
    p.dead ||
    p.zombie ||
    p.awaitingDeployment ||
    !t ||
    !supplyTargetVisible(get, [p.x, p.y + eyeHeight(p), p.z], t)
  )
    return null;
  const v = [t.x, t.y, t.z].map((a, i) => a + t.n[i]);
  return canPlace(v, actors, get, n, h) ? v : null;
}
function survivalSupplyCollect(q, p, limits, reserve, get) {
  if (
    !q ||
    q.stock <= 0 ||
    !p ||
    p.dead ||
    p.awaitingDeployment ||
    p.zombie ||
    !supplyAlive(q, get) ||
    Math.abs(p.y - q.y) > 1.15 ||
    Math.hypot(p.x - q.x, p.z - q.z) > 1.6
  )
    return 0;
  const o = [p.x, p.y + 0.65, p.z],
    v = [q.x - o[0], q.y + 0.5 - o[1], q.z - o[2]],
    d = Math.hypot(...v);
  if (d > 0.01) {
    const hit = voxelRay(get, ...o, ...v.map((a) => a / d), d + 0.01),
      cell = supplyCell(q);
    if (hit.a !== cell[0] || hit.b !== cell[1] || hit.c !== cell[2]) return 0;
  }
  let used = 0;
  if (q.kind === 'ammo' || q.kind === 'sideammo') {
    const i = q.kind === 'ammo' ? 0 : 1;
    if (Array.isArray(reserve) && Number.isFinite(reserve[i]) && Number.isFinite(limits.reserve?.[i])) {
      used = Math.min(q.stock, Math.max(0, Math.floor(limits.reserve[i] - reserve[i])));
      reserve[i] += used;
    }
  } else {
    const k = q.kind === 'health' ? 'hp' : q.kind;
    if (Number.isFinite(p[k]) && Number.isFinite(limits[k])) {
      used = Math.min(q.stock, Math.max(0, limits[k] - p[k]));
      p[k] += used;
    }
  }
  q.stock = Math.max(0, q.stock - used);
  return used;
}
function isInsideOwnBase(p, points, surface = TERRAIN_SURFACE_HEIGHT) {
  const b = points?.[p?.team];
  return !!(
    p &&
    !p.dead &&
    !p.awaitingDeployment &&
    !p.zombie &&
    b &&
    [p.x, p.y, p.z].every(Number.isFinite) &&
    Math.abs(p.x - b[0]) <= 4 &&
    Math.abs(p.z - b[1]) <= 4 &&
    p.y >= surface - 0.15 &&
    p.y <= surface + 2.5
  );
}
