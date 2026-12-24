// Чиста геометрія, матеріали, AO, сонце й greedy meshing поза основним потоком.
'use strict';
importScripts('terrain-mesh-kernel.js' + self.location.search);
self.onmessage = ({ data: job }) => {
  const start = performance.now(), { n, h, x0, z0, w, d, snapshotHeight, snapshot, path, palette, faceDefs, surface, sx, sz, localTop, shadows, quality } = job;
  function sample(x, y, z) {
    if (x < 0 || y < 0 || z < 0 || x >= n || y >= h || z >= n) return 0;
    if (y >= snapshotHeight || x < x0 || z < z0 || x >= x0 + w || z >= z0 + d) throw new Error('Terrain snapshot outside bounds');
    return snapshot[x - x0 + w * (z - z0 + d * y)];
  }
  const cache = new Map();
  function sunlight(x, y, z) {
    if (!shadows) return 1;
    const key = x + 2 + 512 * (z + 2) + 262144 * (y + 2);
    if (cache.has(key)) return cache.get(key);
    let value = 1;
    for (let i = 0; i < path.length; i += 3) {
      const a = x + path[i], b = y + path[i + 1], c = z + path[i + 2];
      if (a < 0 || b >= h || c >= n) break;
      const t = sample(a, b, c);
      if (t && t !== 24) { value = y < surface ? 0.76 : 0.69; break; }
    }
    cache.set(key, value);
    return value;
  }
  const faceIndex = (nx, ny, nz) => Math.abs(nx) > .9 ? (nx > 0 ? 0 : 1) :
    Math.abs(ny) > .9 ? (ny > 0 ? 2 : 3) : (nz > 0 ? 4 : 5);
  function color(t, y, id, f = -1) {
    const cat = y === surface - 1 ? 2 : y > 0 ? 1 : 0;
    const i = ((id * 3 + cat) * 7 + f + 1) * 3;
    return [palette.colors[i], palette.colors[i + 1], palette.colors[i + 2]];
  }
  const context = { nWorld: n, surface, faceDefs, sample, resolve: t => t, legacyTree: null,
    hasBlock: id => !!palette.exists[id], tile: id => palette.tiles[id],
    hasFaceMaterials: id => !!palette.hasMaterials[id], hasFaceColors: id => !!palette.hasColor[id],
    color, faceIndex, faceMaterial: (id, ...normal) => palette.faceKeys[id * 6 + faceIndex(...normal)],
    sunlight, quality };
  const result = prepareTerrainSectionGPU(generateTerrainSection(context, sx, sz, localTop), sx, sz, shadows, faceDefs);
  const buffers = [result.section.data, result.section.materialIds, result.water.data, result.water.materialIds, result.shadow]
    .filter(Boolean).map(a => a.buffer);
  self.postMessage({ id: job.id, result, ms: performance.now() - start }, [...new Set(buffers)]);
};
