// Фізика руйнування блокових конструкцій.

'use strict';

const dirsPhysicalGameplay = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1]
];
const structuralStructurePhysics = (t) => {
  return terrainMaterials[t]?.structural ?? (t > 0 && t !== 17 && t !== 24);
};
const validStructurePhysics = (n, h, x, y, z) => x >= 0 && z >= 0 && x < n && z < n && y > 0 && y < h;
const structureCellBudget = 8192;
// Один повторно використовуваний біт на воксель; очищаємо лише слова, зачеплені минулим скануванням.
let structureScanBits = new Uint32Array(0);
const structureScanWords = [];
function componentStructurePhysics(get, n, h, x, y, z, limit = structureCellBudget, isProtected = () => false) {
  if (y < TERRAIN_SURFACE_HEIGHT || !validStructurePhysics(n, h, x, y, z) || isProtected(x, y, z)) return null;
  const initial = get(x, y, z);
  if (!structuralStructurePhysics(initial)) return null;
  const key = (a, b, c) => a + n * (c + n * b),
    q = [[x, y, z, initial]], words = Math.ceil(n * n * h / 32);
  if (structureScanBits.length < words) structureScanBits = new Uint32Array(words);
  else for (const word of structureScanWords) structureScanBits[word] = 0;
  structureScanWords.length = 0;
  const checked = structureScanBits, first = key(x, y, z), firstWord = first >>> 5;
  checked[firstWord] = 1 << (first & 31);
  structureScanWords.push(firstWord);
  for (let i = 0; i < q.length; i++) {
    if (q.length > limit) return null;
    let [a, b, c] = q[i];
    for (const [dx, dy, dz] of dirsPhysicalGameplay) {
      let X = a + dx,
        Y = b + dy,
        Z = c + dz;
      // Сканування компонента не змінює світ. Запам'ятовуємо порожні й прийняті комірки без ототожнення некоректних координат межі.
      const valid = validStructurePhysics(n, h, X, Y, Z),
        k = valid ? key(X, Y, Z) : -1;
      if (valid) {
        const word = k >>> 5, mask = 1 << (k & 31), prior = checked[word];
        if (prior & mask) continue;
        if (!prior) structureScanWords.push(word);
        checked[word] = prior | mask;
      }
      const v = get(X, Y, Z);
      if (!v) continue;
      if (Y < TERRAIN_SURFACE_HEIGHT || !valid || isProtected(X, Y, Z) || !structuralStructurePhysics(v)) return null;
      q.push([X, Y, Z, v]);
    }
  }
  return q;
}
function dropDistance(cells, get, n, h) {
  let d = h;
  for (const [x, y, z] of cells) {
    let a = y - 1,
      minimum = Math.max(0, y - d - 1);
    while (a > minimum && !get(x, a, z)) a--;
    d = Math.min(d, y - a - 1);
    if (d <= 0) return 0;
  }
  return d;
}
// Падаючі блоки перетинають персонажів лише в тій самій горизонтальній комірці. Для масових падінь будуємо широку фазу зі збереженням початкового тесту AABB.
function landingActorColumns(actors, n, cellCount) {
  if (cellCount < 64 || actors.length < 8 ||
      actors.some(p => !Number.isFinite(p.x) || !Number.isFinite(p.z))) return null;
  const columns = new Map();
  for (const p of actors) {
    if (p.dead || p.awaitingDeployment) continue;
    const x0 = Math.max(0, Math.floor(p.x - 0.29)),
      x1 = Math.min(n - 1, Math.ceil(p.x + 0.29) - 1),
      z0 = Math.max(0, Math.floor(p.z - 0.29)),
      z1 = Math.min(n - 1, Math.ceil(p.z + 0.29) - 1);
    for (let x = x0; x <= x1; x++)
      for (let z = z0; z <= z1; z++) {
        const k = x + z * n;
        let column = columns.get(k);
        if (!column) columns.set(k, column = []);
        column.push(p);
      }
  }
  return columns;
}
const structureLimits = new WeakMap();
function structureTick(s, dt, get, n, h, write, actors, notify, getRevision, isProtected = () => false) {
  if (!s.queue.length && !s.groups.length) return;
  let occupied = s.queue.length ? s.groups.reduce((v, g) => v + g.cells.length, 0) : 0;
  if (s.queue.length && occupied < structureCellBudget) {
    const [x, y, z] = s.queue.shift();
    for (const [a, b, c] of dirsPhysicalGameplay) {
      let cells = componentStructurePhysics(get, n, h, x + a, y + b, z + c, structureCellBudget, isProtected);
      if (!cells) continue;
      if (cells.length + occupied > structureCellBudget) {
        enqueue(s, x, y, z);
        continue;
      }
      let g = { id: ++s.id, cells, drop: 0, v: 0 };
      // Фіксуємо графіті до очищення координат блоків, які починають падати.
      notify({ type: 'fallStart', id: g.id, cells }, g);
      for (const [X, Y, Z] of cells) write(X, Y, Z, 0);
      s.groups.push(g);
      occupied += cells.length;
    }
  }
  for (let i = s.groups.length - 1; i >= 0; i--) {
    let g = s.groups[i];
    // Перевіряємо опору повторно лише після зміни блоків, включно з приземленням попередньої групи.
    const rev = getRevision?.(),
      cached = rev === undefined ? null : structureLimits.get(g);
    const max = cached && cached.rev === rev ? cached.distance : dropDistance(g.cells, get, n, h);
    if (rev !== undefined && (!cached || cached.rev !== rev))
      structureLimits.set(g, { rev, distance: max });
    g.v = Math.min(18, g.v + 19 * dt);
    g.drop = Math.min(max, g.drop + g.v * dt);
    if (g.drop + 1e-6 < max) continue;
    const placed = [], columns = landingActorColumns(actors, n, g.cells.length);
    for (const [x, y, z, t] of g.cells) {
      let Y = y - max;
      if (
        !validStructurePhysics(n, h, x, Y, z) ||
        get(x, Y, z) ||
        (columns ? columns.get(x + z * n) : actors)?.some(
          (p) =>
            !p.dead &&
            !p.awaitingDeployment &&
            p.x + 0.29 > x &&
            p.x - 0.29 < x + 1 &&
            p.z + 0.29 > z &&
            p.z - 0.29 < z + 1 &&
            p.y < Y + 1 &&
            p.y + 1.72 - 0.45 * (p.crouchAmount || 0) > Y
        )
      )
        continue;
      write(x, Y, z, t);
      placed.push([x, Y, z, t]);
    }
    s.groups.splice(i, 1);
    notify({ type: 'fallLand', id: g.id, placed, drop: max }, g);
  }
}
function newStructure() {
  return { queue: [], groups: [], id: 0 };
}
function enqueue(s, x, y, z) {
  if (
    y >= TERRAIN_SURFACE_HEIGHT - 1 &&
    s.queue.length < 512 &&
    !s.queue.some((q) => q[0] === x && q[1] === y && q[2] === z)
  )
    s.queue.push([x, y, z]);
}

// Переносимо тільки графіті з блоків, що входять у конкретну падаючу конструкцію.
function captureFallingSprays(decals, cells) {
  if (!decals?.size) return [];
  const positions = new Set(cells.map(([x, y, z]) => [x, y, z].join(','))),
    result = [];
  for (const [key, s] of decals)
    if (positions.has([s.x, s.y, s.z].join(','))) {
      result.push(s);
      decals.delete(key);
    }
  return result;
}
// Повертаємо графіті тільки на ті блоки, які справді вціліли та приземлилися.
function landFallingSprays(decals, sprays, placed, drop) {
  if (!sprays?.length || !Number.isInteger(drop)) return;
  const positions = new Map(placed.map(([x, y, z, t]) => [[x, y, z].join(','), t]));
  for (const s of sprays) {
    const y = s.y - drop,
      key = [s.x, y, s.z].join(',');
    if (positions.get(key) === s.type) storeSpray(decals, key + ':' + s.n.join(','), { ...s, y });
  }
}
// Обмежуємо тільки кількість одночасно видимих графіті, а не число використань.
function storeSpray(decals, key, spray) {
  if (!decals.has(key) && decals.size >= 96) decals.delete(decals.keys().next().value);
  decals.set(key, spray);
}

// Спрей на підлозі має дальність міни; на інших гранях — дальність блока.
function sprayReach(n) {
  return n[1] === 1 ? MINE_REACH : BUILD_REACH;
}
function sprayNormal(n) {
  return (
    Array.isArray(n) &&
    n.length === 3 &&
    n.every(Number.isInteger) &&
    n.reduce((sum, x) => sum + Math.abs(x), 0) === 1
  );
}
function sprayTargetFromRay(get, origin, direction) {
  const r = voxelRay(get, ...origin, ...direction, BUILD_REACH);
  if (r.a === undefined || !r.last) return null;
  const v = [r.a, r.b, r.c],
    n = r.last.map((a, i) => a - v[i]),
    type = get(...v);
  if (!sprayNormal(n) || !type) return null;
  const target = { x: v[0], y: v[1], z: v[2], n, type, key: v.join(',') + ':' + n.join(',') };
  // Прев’ю не відображається за межами тієї самої дальності, яку перевіряє хост.
  return sprayTargetVisible(get, origin, target) ? target : null;
}
// Перевіряємо саме обрану грань: рух прицілу під час мережевого запиту не змінює ціль.
function sprayTargetVisible(get, origin, t) {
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
    center = v.map((a, i) => a + 0.5 + n[i] * 0.5);
  if (get(...v.map((a, i) => a + n[i])) || n.reduce((a, x, i) => a + x * (origin[i] - center[i]), 0) <= 0)
    return false;
  const delta = center.map((a, i) => a - origin[i]),
    distance = Math.hypot(...delta);
  if (distance > sprayReach(n) || distance < 0.001) return false;
  const hit = voxelRay(get, ...origin, ...delta.map((a) => a / distance), distance + 0.01);
  return hit.a === v[0] && hit.b === v[1] && hit.c === v[2] && hit.last?.every((a, i) => a === v[i] + n[i]);
}
// Спільна UV-орієнтація вертикальних і горизонтальних граней без дзеркальних написів.
function sprayAxes(n) {
  const axis = n.findIndex(Boolean),
    u = axis === 0 ? 2 : 0,
    v = axis === 1 ? 2 : 1;
  return { axis, u, v, flip: n[0] === 1 || n[2] === -1 || n[1] === 1 };
}
