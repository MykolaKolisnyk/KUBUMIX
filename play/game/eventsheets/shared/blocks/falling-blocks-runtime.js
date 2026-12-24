// Локальне й мережеве падіння блоків, їх симуляція, відображення та очищення.

'use strict';
let localStructure = newStructure(),
  remoteFalls = new Map(),
  structureWorld = null,
  localWaterFlow = createWaterFlow();
const setBase = set;
set = function (x, y, z, t) {
  let old = get(x, y, z),
    r = setBase(x, y, z, t);
  if (!netActive && state === 'play' && old && !get(x, y, z)) {
    if (structureWorld !== blocks) {
      localStructure = newStructure();
      localWaterFlow = createWaterFlow();
      structureWorld = blocks;
    }
    enqueue(localStructure, x, y, z);
    queueWaterCell(localWaterFlow,x,y,z,N,H);
  }
  return r;
};
function writeLocal(x, y, z, t) {
  setTeamScoreboard(x, y, z, t);
  locallyPlacedBlocks.delete(idx(x, y, z));
  dirty = true;
}
// Мережевий клієнт зберігає графіті до очищення світу та переносить після приземлення.
function fallEvent(e) {
  if (!isValidTerrainEvent(e, N, H, blockCatalog.length)) return;
  if (e.type === 'fallStart') {
    const sprays = captureFallingSprays(collectionSprays, e.cells);
    for (const [x, y, z] of e.cells) setTeamScoreboard(x, y, z, 0);
    remoteFalls.set(e.id, { cells: e.cells, drop: 0, v: 0, sprays });
  } else if (e.type === 'fallLand') {
    const g = remoteFalls.get(e.id);
    remoteFalls.delete(e.id);
    for (const [x, y, z, t] of e.placed) setTeamScoreboard(x, y, z, t);
    if (g) landFallingSprays(collectionSprays, g.sprays, e.placed, e.drop);
  }
  dirty = true;
}
const eventBase = netEvent;
netEvent = function (e) {
  if (e.type === 'fallStart' || e.type === 'fallLand') {
    fallEvent(e);
    return;
  }
  return eventBase(e);
};
const netBase = handleNet;
handleNet = function (m) {
  const result = netBase(m);
  if (m.type === 'joined') {
    remoteFallScans = remoteFallReuses = 0;
    remoteFalls.clear();
    for (const g of Array.isArray(m.falling171) ? m.falling171 : []) {
      if (!g || !isValidTerrainEvent({ type: 'fallStart', id: g.id, cells: g.cells }, N, H, blockCatalog.length) ||
          !g.cells.length || !Number.isFinite(g.drop ?? 0) || (g.drop ?? 0) < 0 || (g.drop ?? 0) >= H ||
          !Number.isFinite(g.v ?? 0) || (g.v ?? 0) < 0 || (g.v ?? 0) > 18) continue;
      remoteFalls.set(g.id, {
        cells: g.cells,
        drop: g.drop ?? 0,
        v: g.v ?? 0,
        sprays: Array.isArray(g.sprays) ? g.sprays : []
      });
    }
  }
  return result;
};

let remoteFallScans = 0,
  remoteFallReuses = 0;
function remoteFallLimit(g) {
  if (g.limitWorld !== blocks || g.limitMutation !== voxelMutation) {
    g.limit = dropDistance(g.cells, get, N, H);
    g.limitWorld = blocks;
    g.limitMutation = voxelMutation;
    remoteFallScans++;
  } else remoteFallReuses++;
  return g.limit;
}
const updateBasePhysicalGameplay = update;
update = function (dt) {
  let r = updateBasePhysicalGameplay(dt);
  if ((state === 'play' || (netActive && state === 'chat')) && player) {
    if (!netActive) {
      if (structureWorld !== blocks) {
        localStructure = newStructure();
        localWaterFlow = createWaterFlow();
        structureWorld = blocks;
      }
      if (localStructure.queue.length || localStructure.groups.length)
        structureTick(
          localStructure,
          dt,
          get,
          N,
          H,
          writeLocal,
          [player, ...bots],
          (e, g) => {
            if (e.type === 'fallStart') {
              g.sprays = captureFallingSprays(collectionSprays, g.cells);
              for(const [x,y,z] of g.cells)queueWaterCell(localWaterFlow,x,y,z,N,H);
            }
            else landFallingSprays(collectionSprays, g.sprays, e.placed, e.drop);
          },
          () => voxelMutation,
          originalTerrainAt
        );
      advanceWaterFlow(localWaterFlow,get,N,H,(x,y,z,t)=>{set(x,y,z,t);dirty=true;},12,dt);
    } else
      for (let g of remoteFalls.values()) {
        g.v = Math.min(18, g.v + dt * 19);
        g.drop = Math.min(remoteFallLimit(g), g.drop + dt * g.v);
      }
  }
  return r;
};

function fallingVisual(g) {
  if (g.visual251?.map === mapIndex && g.visual251.catalog === networkCatalogWorld) return g.visual251.cells;
  const key = (x, y, z) => x + N * (z + N * y),
    occupied = new Map(g.cells.map(([x, y, z, t]) => [key(x, y, z), t]));
  const cells = [];
  for (const [x, y, z, t] of g.cells) {
    // Крайні комірки мають відкриту грань, а не сусіда з іншого рядка буфера.
    const mask = faces.map(([n]) => {
      const X=x+n[0], Y=y+n[1], Z=z+n[2];
      return !inside(X,Y,Z) || !occupied.has(key(X,Y,Z));
    });
    if (!mask.some(Boolean)) continue;
    let tree = false;
    if (netActive && !networkCatalogWorld && t === 5) {
      let top = y + 1;
      while (occupied.get(key(x, top, z)) === 5) top++;
      const leaf = (a, b, c) => blockParent(occupied.get(key(a, b, c)) || 0) === 12;
      tree =
        leaf(x, top, z) ||
        leaf(x, top + 1, z) ||
        [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1]
        ].some(([a, b]) => leaf(x + a, top - 1, z + b));
    }
    const id = resolvedBlockId(t, tree), colorId = resolvedBlockId(t),
      tile = blockCatalog[id]?.tile ?? 0;
    const row = blockModelMaterials?.[id], colorRow = blockModelMaterials?.[colorId];
    // Кешуємо матеріали разом із видимими гранями, а не шукаємо на кожній вершині кадру.
    const faceKeys = row?.hasFaceMaterials ? row.faceKeys : null;
    const faceColors = colorRow?.hasFaceColors
      ? Array.from({length: 6}, (_, f) => terrainBlockColor(t, y, colorId, f)) : null;
    cells.push({ x, y, z, mask, tile, faceKeys, faceColors, color: terrainFxColor(t, y) });
  }
  g.visual251 = { map: mapIndex, catalog: networkCatalogWorld, cells };
  return cells;
}
const uploadBasePhysicalGameplay = upload;
upload = function (m) {
  if (m === dynamic && (state === 'play' || (netActive && state === 'chat')) && player) {
    const px = player.x,
      pz = player.z;
    for (const g of netActive ? remoteFalls.values() : localStructure.groups)
      for (const c of fallingVisual(g)) {
        if ((px - c.x) ** 2 + (pz - c.z) ** 2 >= 2704) continue;
        const y = c.y - g.drop,
          begin = m.data.length;
        box(m, c.x, y, c.z, 1, 1, 1, c.color, c.mask);
        fallingSurface(m.data, begin, c.x, y, c.z, c.tile, c.faceKeys, c.faceColors);
      }
  }
  return uploadBasePhysicalGameplay(m);
};
const menuBasePhysicalGameplay = menu;
menu = function () {
  localStructure = newStructure();
  structureWorld = null,
  localWaterFlow = createWaterFlow();
  remoteFalls.clear();
  return menuBasePhysicalGameplay();
};
