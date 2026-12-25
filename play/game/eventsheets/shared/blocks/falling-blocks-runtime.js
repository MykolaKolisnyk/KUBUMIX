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
    queueTerrainTransition(e.cells);
  } else if (e.type === 'fallLand') {
    const g = remoteFalls.get(e.id);
    remoteFalls.delete(e.id);
    for (const [x, y, z, t] of e.placed) setTeamScoreboard(x, y, z, t);
    if (g) landFallingSprays(collectionSprays, g.sprays, e.placed, e.drop);
    queueTerrainTransition(e.placed);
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
              queueTerrainTransition(e.cells);
              g.sprays = captureFallingSprays(collectionSprays, g.cells);
              for(const [x,y,z] of g.cells)queueWaterCell(localWaterFlow,x,y,z,N,H);
            }
            else {
              queueTerrainTransition(e.placed);
              landFallingSprays(collectionSprays, g.sprays, e.placed, e.drop);
            }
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
  if (g.visual?.map === mapIndex && g.visual.catalog === networkCatalogWorld) return g.visual.cells;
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
    cells.push({ x, y, z, t, id, colorId, mask, tile, faceKeys, faceColors, color: terrainFxColor(t, y) });
  }
  g.visual = { map: mapIndex, catalog: networkCatalogWorld, cells, occupied, key, lighting: null };
  return cells;
}
// Освітлення групи однакове з нерухомим рельєфом, включно з AO
// сусідніх вокселів. Кеш двох сусідніх висот і плавна інтерполяція
// не дають стрибка яскравості при русі між клітинками.
function fallingLightingContexts(g) {
  const visual = g.visual, sun = worldSunDirection.join(','), shadows = cfg.shadowQuality > 0,
    quality = cfg.quality, revision = voxelMutation;
  let cache = visual.lighting;
  if (!cache || cache.revision !== revision || cache.sun !== sun ||
      cache.shadows !== shadows || cache.quality !== quality) {
    cache = visual.lighting = { revision, sun, shadows, quality, levels: new Map() };
  }
  const low = Math.floor(g.drop), high = Math.ceil(g.drop);
  for (const shift of cache.levels.keys()) if (shift !== low && shift !== high) cache.levels.delete(shift);
  const legacy = netActive && !networkCatalogWorld ? legacyBlockTables[mapIndex] : null;
  const path = shadows ? terrainSunOffsets() : null;
  function context(shift) {
    let entry = cache.levels.get(shift);
    if (entry) return entry;
    // Рухомий компонент віртуально присутній на поточній висоті.
    // Самозатінення та контакт з іншою геометрією обчислюються разом.
    const sample = (x, y, z) => {
      const originalY = y + shift;
      return inside(x, originalY, z)
        ? visual.occupied.get(visual.key(x, originalY, z)) || get(x, y, z)
        : get(x, y, z);
    };
    const sunCache = new Map();
    const sunlight = (x, y, z) => {
      if (!shadows) return 1;
      const key = x + 2 + 512 * (z + 2) + 262144 * (y + 2);
      if (sunCache.has(key)) return sunCache.get(key);
      let occluded = false;
      if (path) {
        for (let i = 0; i < path.length; i += 3) {
          if (terrainSunOpaque(sample(x + path[i], y + path[i+1], z + path[i+2]), legacy)) {
            occluded = true;
            break;
          }
        }
      } else occluded = voxelRay(sample, x + .5, y + .5, z + .5, ...worldSunDirection, 23).a !== undefined;
      const value = occluded ? (y < TERRAIN_SURFACE_HEIGHT ? .76 : .69) : 1;
      sunCache.set(key, value);
      return value;
    };
    entry = { shift, sample, sunlight, quality, colors: new WeakMap() };
    cache.levels.set(shift, entry);
    return entry;
  }
  return { low: context(low), high: context(high), blend: g.drop - low };
}
function fallingVertexLight(cell, context) {
  const cached = context.colors.get(cell);
  if (cached) return cached;
  const {x,z,t,id,colorId,mask} = cell, y = cell.y - context.shift;
  const colors = new Float32Array(72), base = terrainBlockColor(t, y, colorId),
    shade = .98 + .045 * ((x * 13 + z * 7 + y * 11) % 17) / 16;
  for (let f = 0; f < 6; f++) {
    if (!mask[f]) continue;
    const [n,pts] = faces[f], faceIndex = blockFaceIndex(...n),
      sun = id === 46 ? 1 : context.sunlight(x+n[0], y+n[1], z+n[2]),
      factor = shade * sun,
      faceColor = cell.faceColors ? terrainBlockColor(t, y, colorId, faceIndex) : base,
      color = id === 46 ? faceColor.map(v=>Math.min(1,.25+v)) :
        [terrainClamp(faceColor[0]*factor+(sun<1?.012:0),0,1),
         terrainClamp(faceColor[1]*factor+(sun<1?.022:0),0,1),
         terrainClamp(faceColor[2]*factor+(sun<1?.041:0),0,1)],
      ao = context.quality > 0 ? terrainFaceAO(x,y,z,n,pts,context.sample) : null;
    for (let i=0;i<4;i++) {
      const at=faceIndex*12+i*3, light=ao ? ao[i] : 1;
      colors[at]=color[0]*light;colors[at+1]=color[1]*light;colors[at+2]=color[2]*light;
    }
  }
  context.colors.set(cell, colors);
  return colors;
}
const uploadBasePhysicalGameplay = upload;
upload = function (m) {
  if (m === dynamic && (state === 'play' || (netActive && state === 'chat')) && player) {
    const px = player.x,
      pz = player.z;
    for (const g of netActive ? remoteFalls.values() : localStructure.groups) {
      const cells = fallingVisual(g), light = fallingLightingContexts(g);
      for (const c of cells) {
        if ((px - c.x) ** 2 + (pz - c.z) ** 2 >= 2704) continue;
        const y = c.y - g.drop,
          begin = m.data.length;
        box(m, c.x, y, c.z, 1, 1, 1, c.color, c.mask);
        const low = fallingVertexLight(c, light.low), high = light.blend ? fallingVertexLight(c, light.high) : low;
        fallingSurface(m.data, begin, c.x, y, c.z, c.tile, c.faceKeys, c.faceColors, low, high, light.blend);
      }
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
