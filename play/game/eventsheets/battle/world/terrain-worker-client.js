// Локальна підготовка змінених секцій. GPU та авторитетні блоки залишаються в основному потоці.
'use strict';
let terrainMeshingWorker = null, terrainJob = null, terrainJobId = 0,
  terrainWorkerFailed = false, terrainPaletteCache = null;
const terrainForceSync = new Set();
const terrainWorkerStats = { submitted: 0, completed: 0, discarded: 0, fallback: 0, workerMs: 0, snapshotMs: 0, snapshotBytes: 0, deliveryMs: 0 };
function terrainPalette() {
  const key = [cfg.colorblindTeams, cfg.colorblindPalette, ...teams.map(t => t.col.join(','))].join('|');
  if (terrainPaletteCache?.models === blockModelMaterials && terrainPaletteCache.key === key)
    return terrainPaletteCache;
  const count = blockCatalog.length, exists = new Uint8Array(count), tiles = new Int32Array(count),
    hasColor = new Uint8Array(count), hasMaterials = new Uint8Array(count),
    faceKeys = new Int32Array(count * 6), colors = new Float64Array(count * 3 * 7 * 3);
  for (let t = 0; t < count; t++) {
    if (!blockCatalog[t]) continue;
    exists[t] = 1; tiles[t] = blockCatalog[t].tile;
    const row = blockModelMaterials?.[t];
    hasColor[t] = +!!row?.hasFaceColors;
    hasMaterials[t] = +!!row?.hasFaceMaterials;
    if (hasMaterials[t]) faceKeys.set(row.faceKeys, t * 6);
    for (let cat = 0; cat < 3; cat++)
      for (let f = -1; f < 6; f++)
        colors.set(terrainBlockColor(t, [0, 1, TERRAIN_SURFACE_HEIGHT - 1][cat], t, f), ((t * 3 + cat) * 7 + f + 1) * 3);
  }
  return terrainPaletteCache = { models: blockModelMaterials, key, data: { exists, tiles, hasColor, hasMaterials, faceKeys, colors } };
}
function terrainWorkerBusy() { return !!terrainJob; }
function terrainWorkerExpired() {
  return !!terrainJob && !terrainJob.result && performance.now() - terrainJob.sent > 400;
}
function cancelTerrainWorker(requeue = false) {
  if (terrainJob) {
    const j = terrainJob;
    terrainWorkerStats.discarded++;
    if (requeue && j.world === blocks && j.map === mapIndex && terrainBakeState.world === blocks) {
      terrainBakeState.pending.add(j.k);
      terrainForceSync.add(j.k);
      dirty = true;
    }
  }
  terrainJob = null;
  if (terrainMeshingWorker) { terrainMeshingWorker.terminate(); terrainMeshingWorker = null; }
  if (!requeue) terrainForceSync.clear();
}
function failTerrainWorker() {
  terrainWorkerStats.fallback++;
  terrainWorkerFailed = true;
  cancelTerrainWorker(true);
}
function takeTerrainWorker(changed) {
  const j = terrainJob;
  if (!j?.result) return null;
  terrainJob = null;
  if (j.world !== blocks || j.map !== mapIndex || j.shadows !== terrainBakeState.shadows ||
      j.quality !== cfg.quality || j.palette !== terrainPalette() || changed.has(j.k)) {
    terrainWorkerStats.discarded++;
    if (j.world === blocks && j.map === mapIndex) {
      changed.add(j.k);
      // Зміни під час підготовки: один синхронний результат запобігає голодуванню черги.
      terrainForceSync.add(j.k);
    }
    return null;
  }
  terrainWorkerStats.completed++;
  return j;
}
function terrainWorkerResultValid(result, j) {
  const validMesh = m => Number.isFinite(m?.y) && Number.isFinite(m.height) && m.height > 0 && m.data instanceof Float32Array && m.materialIds instanceof Float32Array &&
    m.data.length % 54 === 0 && m.data.length / 9 === m.materialIds.length;
  return result?.prepared === true && result.localTop === j.localTop &&
    validMesh(result.section) && validMesh(result.water) &&
    result.section.x === j.sx + 4 && result.section.z === j.sz + 4 &&
    !!result.section.stats && (result.shadow === null || result.shadow instanceof Float32Array);
}
function enqueueTerrainWorker(k, sx, sz, localTop, shadows, quality) {
  if (terrainForceSync.delete(k) || terrainWorkerFailed || terrainJob || typeof Worker !== 'function') return false;
  try {
    if (!terrainMeshingWorker) {
      const w = new Worker('engine/rendering/terrain/terrain-worker.js?v=' + GAME_BUILD_VERSION);
      terrainMeshingWorker = w;
      w.onmessage = ({ data }) => {
        const j = terrainJob;
        if (terrainMeshingWorker !== w || !j || j.id !== data?.id) return;
        if (!terrainWorkerResultValid(data.result, j)) { failTerrainWorker(); return; }
        j.result = data.result;
        terrainWorkerStats.workerMs += Number(data.ms) || 0;
        terrainWorkerStats.deliveryMs += performance.now() - j.sent;
        dirty = true;
      };
      w.onerror = e => { if (terrainMeshingWorker === w) { e.preventDefault(); failTerrainWorker(); } };
      w.onmessageerror = () => { if (terrainMeshingWorker === w) failTerrainWorker(); };
    }
    const start = performance.now(), path = shadows ? terrainSunOffsets() : null;
    let minX = 0, maxX = 0, minZ = 0, maxZ = 0, maxY = 0;
    if (path) for (let i = 0; i < path.length; i += 3) {
      minX = Math.min(minX, path[i]); maxX = Math.max(maxX, path[i]);
      maxY = Math.max(maxY, path[i + 1]);
      minZ = Math.min(minZ, path[i + 2]); maxZ = Math.max(maxZ, path[i + 2]);
    }
    // Запас для AO та всіх променів тіні. Копіюємо лише потрібну ділянку, не весь світ.
    const x0 = Math.max(0, sx - 2 + minX), z0 = Math.max(0, sz - 2 + minZ),
      w = Math.min(N, sx + 8 + 2 + maxX) - x0, d = Math.min(N, sz + 8 + 2 + maxZ) - z0,
      // Від найвищої зайнятої клітинки потрібні лише сусіди AO та весь шлях сонця.
      // Порожні шари вищі за цей діапазон не копіюємо навіть коли H велике.
      snapshotHeight = Math.min(H, localTop + maxY + 2),
      snapshot = new Uint8Array(w * d * snapshotHeight);
    for (let y = 0; y < snapshotHeight; y++) for (let z = 0; z < d; z++) {
      const off = x0 + N * (z0 + z + N * y);
      snapshot.set(blocks.subarray(off, off + w), w * (z + d * y));
    }
    const palette = terrainPalette(), id = ++terrainJobId;
    const job = { id, k, sx, sz, localTop, shadows, quality, palette, world: blocks, map: mapIndex, sent: performance.now(), result: null };
    terrainWorkerStats.snapshotMs += job.sent - start;
    terrainWorkerStats.snapshotBytes += snapshot.byteLength;
    terrainJob = job;
    terrainMeshingWorker.postMessage({ id, sx, sz, localTop, shadows, quality, n: N, h: H,
      surface: TERRAIN_SURFACE_HEIGHT, x0, z0, w, d, snapshotHeight, snapshot, path, palette: palette.data, faceDefs: faces }, [snapshot.buffer]);
    terrainWorkerStats.submitted++;
    return true;
  } catch (e) {
    failTerrainWorker();
    // Поточну секцію викликаючий код уже перебудує синхронно.
    terrainBakeState.pending.delete(k);
    terrainForceSync.delete(k);
    return false;
  }
}
