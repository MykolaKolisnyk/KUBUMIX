// Ігрові позначки захоплених секторів та меж бойової зони.
'use strict';

const sectorMesh = mesh(true),
  battleVolume = mesh(true);
battleVolume.opacity = 0.21;
let sectorKey = '',
  sectorWorld = null,
  sectorRevision = -1,
  sectorDependencies = [],
  sectorBuilds = 0;

function battleMarkers(m, n, owner, sample, height, volume = battleVolume) {
  const [lo, hi] = battleBounds(n),
    col = owner >= 0 ? teams[owner].col : owner === -2 ? [1, 0.29, 0.13] : [1, 0.65, 0.06],
    y = TERRAIN_SURFACE_HEIGHT + 0.04,
    top = Math.min(height - 0.1, y + 3.15),
    w = hi - lo;
  const panel = (center, size, axes) => emitWorldProp(volume, center, size, col, "worldFXPanel95", axes),
    mid = (y + top)/2, h = top - y;
  const south = [[1, 0, 0], [0, 1, 0], [0, 0, -1]], north = [[-1, 0, 0], [0, 1, 0], [0, 0, 1]],
    west = [[0, 0, -1], [0, 1, 0], [-1, 0, 0]], east = [[0, 0, 1], [0, 1, 0], [1, 0, 0]],
    ground = [[1, 0, 0], [0, 0, -1], [0, 1, 0]];
  for (let i = lo;i < hi;i++) {
    panel([i + .5, mid, lo], [1, h, 1], south);
    panel([i + .5, mid, hi], [1, h, 1], north);
    panel([lo, mid, i + .5], [1, h, 1], west);
    panel([hi, mid, i + .5], [1, h, 1], east);
    for (const [x, z] of [[i, lo], [i, hi - 1], [lo, i], [hi - 1, i]]) {
      if (sample(x, TERRAIN_SURFACE_HEIGHT, z) || !sample(x, TERRAIN_SURFACE_HEIGHT - 1, z)) continue;
      panel([x + .5, y, z + .5], [1, 1, 1], ground);
    }
  }

  for (const h of [y, top]) {
    placeWorldProp(m, lo, h, lo, w, 0.055, 0.055, col, "worldRail94");
    placeWorldProp(m, lo, h, hi - 0.055, w, 0.055, 0.055, col, "worldRail94");
    placeWorldProp(m, lo, h, lo, 0.055, 0.055, w, col, "worldRail94");
    placeWorldProp(m, hi - 0.055, h, lo, 0.055, 0.055, w, col, "worldRail94");
  }
  for (const x of [lo, hi - 0.055])
    for (const z of [lo, hi - 0.055]) placeWorldProp(m, x, y, z, 0.055, top - y, 0.055, col, "worldRail94");
}
function refreshSectorMesh() {
  let owner = modeIndex === 1 ? battleOwner([player, ...bots], N) : -1;
  let key = [
    N,
    H,
    modeIndex,
    owner,
    ...captureSectorStates.flatMap(s => [s.id, s.owner >= 0 ? s.owner : s.claim]),
    ...teams.flatMap(t => t.col)
  ].join(':');
  if (key === sectorKey && sectorWorld === blocks) {
    if (sectorRevision === terrainRevision) return false;
    // Маркери залежать тільки від наявності блока в конкретних клітинках.
    // Якщо опора під усіма маркерами та їхній вільний простір не змінилися,
    // нова ревізія рельєфу не потребує завантаження сітки до GPU.
    if (sectorDependencies.every(([x,y,z,occupied]) => !!get(x,y,z) === occupied)) {
      sectorRevision = terrainRevision;
      return false;
    }
  }
  const dependencies = [];
  const sample = (x,y,z) => {
    const value = get(x,y,z);
    dependencies.push([x,y,z,!!value]);
    return value;
  };
  sectorMesh.data.length = 0;
  battleVolume.data.length = 0;
  if (modeIndex === 1) {
    battleMarkers(sectorMesh, N, owner, sample, H);
  } else
    for (let s of captureSectorStates) {
      let t = s.owner >= 0 ? s.owner : s.claim;
      if (t < 0) continue;
      let x0 = Math.ceil(((s.id % 3) * N) / 3),
        x1 = Math.ceil((((s.id % 3) + 1) * N) / 3) - 1,
        z0 = Math.ceil((Math.floor(s.id / 3) * N) / 3),
        z1 = Math.ceil(((Math.floor(s.id / 3) + 1) * N) / 3) - 1,
        col = teams[t].col;
      for (let x = x0; x <= x1; x++) {
        mark(x, z0, col);
        if (z1 !== z0) mark(x, z1, col);
      }
      for (let z = z0 + 1; z < z1; z++) {
        mark(x0, z, col);
        if (x1 !== x0) mark(x1, z, col);
      }
    }
  upload(sectorMesh);
  upload(battleVolume);
  sectorKey = key;
  sectorWorld = blocks;
  sectorRevision = terrainRevision;
  sectorDependencies = dependencies;
  sectorBuilds++;
  return true;
  function mark(x, z, col) {
    if (sample(x, TERRAIN_SURFACE_HEIGHT, z) || !sample(x, TERRAIN_SURFACE_HEIGHT - 1, z)) return;
    placeWorldProp(sectorMesh, x + .05, TERRAIN_SURFACE_HEIGHT + .018, z + .05, .9, .018, .9, col, "worldMarkerTile94");
  }
}
const drawBeforeSectorOverlays = draw;
draw = function (m) {
  if (
    m !== dynamic ||
    ![1, 2].includes(modeIndex) ||
    !player ||
    onlineWarmup() ||
    netEnded ||
    !['play', 'chat', 'teamselect', 'pause'].includes(state)
  )
    return drawBeforeSectorOverlays(m);
  const alpha = 1,
    result = drawBeforeSectorOverlays(m);
  if (alpha <= 0) return result;
  refreshSectorMesh();
  if (!sectorMesh.count && !battleVolume.count) return result;
  setGameTransparency(true);
  try {
    setGameFlat(0.92);
    sectorMesh.opacity = alpha;
    battleVolume.opacity = 0.21 * alpha;
    if (sectorMesh.count) drawBeforeSectorOverlays(sectorMesh);
    if (modeIndex === 1 && battleVolume.count) drawBeforeSectorOverlays(battleVolume);
  } finally {
    setGameTransparency(false);
    setGameFlat(0);
  }
  return result;
};

