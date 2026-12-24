// Точки появи бійців: валідація, вибір і відновлення безпечних позицій.

'use strict';

// Валідація та вибір точок появи.

const SPAWN_MARKER_LIMIT = 128;
function spawnMarkerBounds(m, n, h) {
  return (
    !!m &&
    [m.x, m.y, m.z, m.team].every(Number.isInteger) &&
    m.x >= 1 &&
    m.x < n - 1 &&
    m.z >= 1 &&
    m.z < n - 1 &&
    m.y >= 1 &&
    m.y < h - 1 &&
    m.team >= 0 &&
    m.team < 4
  );
}
function normalizeSpawnMarkers(raw, n, h) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set(),
    out = [];
  for (const m of raw.slice(0, SPAWN_MARKER_LIMIT)) {
    if (!spawnMarkerBounds(m, n, h)) continue;
    const key = m.x + ',' + m.y + ',' + m.z;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ x: m.x, y: m.y, z: m.z, team: m.team });
  }
  return out;
}
function spawnMarkerValid(m, g, n, h) {
  return spawnMarkerBounds(m, n, h) && !!g(m.x, m.y - 1, m.z) && g(m.x, m.y - 1, m.z) !== 24 && !g(m.x, m.y, m.z) && !g(m.x, m.y + 1, m.z);
}
function chooseSpawnMarker(markers, g, n, h, actors, team, actor) {
  const live = actors.filter((a) => a && a !== actor && !a.dead && !a.awaitingDeployment),
    valid = markers.filter((m) => m.team === team && spawnMarkerValid(m, g, n, h));
  let best = null,
    rank = -Infinity;
  for (const m of valid) {
    const x = m.x + 0.5,
      z = m.z + 0.5,
      y = m.y;
    let nearest = 20,
      enemy = 20;
    for (const a of live) {
      if (Math.abs(a.y - y) > 1.75) continue;
      const d = Math.hypot(a.x - x, a.z - z);
      nearest = Math.min(nearest, d);
      if (a.team !== team) enemy = Math.min(enemy, d);
    }
    if (!isSpawnCellFree(x, y, z, live, actor)) continue;
    const score = Math.min(nearest, 6) * 3 + Math.min(enemy, 12) * 0.3;
    if (score > rank) {
      rank = score;
      best = { x, y, z };
    }
  }
  return best;
}
function defaultSpawnMarkers(data, n, h, origins) {
  const g = (x, y, z) =>
      x >= 0 && x < n && z >= 0 && z < n && y >= 0 && y < h ? data[x + n * (z + n * y)] : 0,
    markers = [],
    actors = [];
  for (let team = 0; team < 4; team++)
    for (let i = 0; i < 3; i++) {
      const p = pickSpawn(g, n, h, TERRAIN_SURFACE_HEIGHT, origins[team] || origins[0], actors, team, null);
      if (!p) break;
      markers.push({ x: Math.floor(p.x), y: p.y, z: Math.floor(p.z), team });
      actors.push({ ...p, team });
    }
  return markers;
}
function installSpawnMarkers(markers) {
  activeSpawnMarkers = normalizeSpawnMarkers(markers, N, H);
  spawnFloor = new Map();
  for (const m of activeSpawnMarkers)
    if (spawnMarkerValid(m, get, N, H)) spawnFloor.set(m, get(m.x, m.y - 1, m.z));
}
function localSpawnPosition(team, actor) {
  const markers = activeSpawnMarkers.filter((m) => m.team === team && spawnFloor.has(m));
  const actors = [player, ...bots], base = bases[team % 4] || bases[0];
  const marked = chooseSpawnMarker(markers, get, N, H, actors, team, actor);
  if (marked) return marked;
  // Відновлюємо лише незайняту мітку, яку справді перекрито.
  const m = markers.find(v => isSpawnCellFree(v.x + 0.5, v.y, v.z + 0.5, actors, actor));
  if (m) {
    for (const [y, t] of [[m.y - 1, spawnFloor.get(m)], [m.y, 0], [m.y + 1, 0]])
      if (get(m.x, y, m.z) !== t) set(m.x, y, m.z, t);
    dirty = true;
    if (spawnMarkerValid(m, get, N, H)) return { x: m.x + 0.5, y: m.y, z: m.z + 0.5 };
  }
  const p = pickSpawn(get, N, H, TERRAIN_SURFACE_HEIGHT, base, actors, team, actor);
  if (p) return p;
  // Навіть повністю заповнена карта потребує коректної позиції світу, а не твердого вокселя.
  const last = pickSpawn(get, N, H, TERRAIN_SURFACE_HEIGHT, base, [], team, actor);
  if (last) return last;
  const [x, z] = base;
  return { x, y: TERRAIN_SURFACE_HEIGHT, z };
}
