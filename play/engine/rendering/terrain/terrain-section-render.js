// Відбір секцій карти: єдина перевірка для нативного рендера.

'use strict';
// Зберігаємо широкі межі, близькі секції та резерв порожнього вибору огляду без другого обгорткового проходу.
function terrainOpaqueVisibility(v, eye, height, range, fogCull) {
  const planes = [];
  for (let axis = 0; axis < 3; axis++) for (const sign of [-1, 1]) {
    const x = v[3] + sign * v[axis], y = v[7] + sign * v[axis + 4],
      z = v[11] + sign * v[axis + 8], w = v[15] + sign * v[axis + 12];
    planes.push([x, y, z, w, 4.75 * (Math.abs(x) + Math.abs(z)), Math.abs(y)]);
  }
  return s => {
    if (Math.abs(s.x - eye[0]) < 5 && Math.abs(s.z - eye[2]) < 5) return true;
    const h = s.height || height;
    if (fogCull && outsideFog(s, eye, h, range)) return false;
    const hy = h * .5 + .75;
    for (const p of planes)
      if (p[0]*s.x + p[1]*s.y + p[2]*s.z + p[3] + p[4] + hy*p[5] < -.02) return false;
    return true;
  };
}

// Визначаємо шість площин піраміди видимості один раз на прохід секцій.
function sectionFrustum(v) {
  const planes = new Float64Array(42);
  let at = 0;
  for (let i = 0; i < 3; i++)
    for (let sign = -1; sign <= 1; sign += 2) {
      const x = v[3] + sign * v[i], y = v[7] + sign * v[i + 4],
        z = v[11] + sign * v[i + 8], w = v[15] + sign * v[i + 12];
      planes[at++] = x;
      planes[at++] = y;
      planes[at++] = z;
      planes[at++] = w;
      planes[at++] = Math.abs(x) * 4.01;
      planes[at++] = Math.abs(y);
      planes[at++] = Math.abs(z) * 4.01;
    }
  return planes;
}
function sectionVisible(s, planes, height) {
  const hy = (s.height || height) * 0.5;
  const x = s.x, y = s.y, z = s.z;
  for (let i = 0; i < 42; i += 7)
    if (planes[i] * x + planes[i + 1] * y + planes[i + 2] * z + planes[i + 3] +
        planes[i + 4] + planes[i + 5] * hy + planes[i + 6] < -0.02) return false;
  return true;
}

function outsideFog(section, eye, height, range) {
  const dx = Math.max(0, Math.abs(section.x - eye[0]) - 4),
    dy = Math.max(0, Math.abs(section.y - eye[1]) - height * 0.5),
    dz = Math.max(0, Math.abs(section.z - eye[2]) - 4);
  return dx * dx + dy * dy + dz * dz > range * range;
}


// Окремий буфер тільки для непрозорих секцій. Колірний прохід не змінюємо.
function sectionTop(world, n, sx, sz, upper) {
  const xmax = Math.min(n, sx + 8),
    zmax = Math.min(n, sz + 8);
  for (let y = upper - 1; y >= 0; y--)
    for (let z = sz; z < zmax; z++) {
      const off = n * (z + n * y);
      for (let x = sx; x < xmax; x++) if (world[off + x]) return y + 1;
    }
  return 0;
}

// Сортуємо лише секції, що вкладаються в бюджет поточного кадру.
function nearestTerrainSections(pending, cols, player, limit) {
  const selected = [];
  for (const key of pending) {
    const distance =
      ((key % cols) * 8 + 4 - player.x) ** 2 + (Math.floor(key / cols) * 8 + 4 - player.z) ** 2;
    if (selected.length >= limit && distance >= selected[selected.length - 1].distance) continue;
    let i = selected.length;
    while (i > 0 && selected[i - 1].distance > distance) i--;
    selected.splice(i, 0, { key, distance });
    if (selected.length > limit) selected.pop();
  }
  return selected.map((s) => s.key);
}

// Геометрія, кутове затінення та legacy-дерева залежать від сусідніх
// блоків. Для них залишаємо перевірений запас двох клітинок.
function markTerrainRect(pending, n, cols, x, z, radius) {
  const left = Math.max(0, x - radius) >> 3, right = Math.min(n - 1, x + radius) >> 3,
    near = Math.max(0, z - radius) >> 3, far = Math.min(n - 1, z + radius) >> 3;
  for (let a = left; a <= right; a++)
    for (let b = near; b <= far; b++) pending.add(a + b * cols);
}
// Змінений блок впливає лише на промені, які проходили через його клітинку.
// Віднімаємо офсети DDA: отримуємо можливі початки променів; грань,
// що використовує такий зразок, належить блоку не далі однієї клітинки.
function markTerrainChanges(pending, changes, world, n, cols, shadows, path, opaque) {
  const area = n * n;
  let all = false;
  for (const [i, before] of changes) {
    const x = i % n, z = Math.floor(i / n) % n, y = Math.floor(i / area);
    const after = world[i];
    if (before === after) continue;
    markTerrainRect(pending, n, cols, x, z, 2);
    if (!shadows || opaque(before) === opaque(after)) continue;
    if (!path) { all = true; continue; }
    let lastX = x, lastZ = z;
    for (let j = 0; j < path.length; j += 3) {
      if (path[j + 1] > y) break; // Початок променя нижче карти неможливий.
      const sx = x - path[j], sz = z - path[j + 2];
      if (sx === lastX && sz === lastZ) continue;
      lastX = sx; lastZ = sz;
      // Зі зразка за краєм ще може бути видна бічна грань крайнього блока.
      if (sx > n || sz < -1) break;
      markTerrainRect(pending, n, cols, sx, sz, 1);
    }
  }
  // Для майбутнього нештатного напряму повна інвалідація без ризику старих тіней.
  if (all) for (let k = 0; k < cols * cols; k++) pending.add(k);
}


// У межах одного проходу сонце має сталий напрямок, а промені починаються в центрі вокселя.
// Точний порядок DDA отримуємо один раз із того самого voxelRay; для
// кожного наступного променя лише перевіряємо матеріали за цими адресами.
let terrainSunPath, terrainSunDirection;
// Спільний шлях променя для освітлення та визначення залежних секцій.
function cachedTerrainSunOffsets(direction, cast) {
  if (!(direction[0] < 0 && direction[1] > 0 && direction[2] > 0 && direction.every(v => Number.isFinite(v) && Math.abs(v) <= 1)))
    return null;
  if (!terrainSunPath || direction.some((v, i) => v !== terrainSunDirection[i])) {
    const offsets = [];
    cast((x, y, z) => { offsets.push(x, y, z); return 0; },
      0.5, 0.5, 0.5, ...direction, 23);
    terrainSunPath = new Int8Array(offsets);
    terrainSunDirection = direction.slice();
  }
  return terrainSunPath;
}
