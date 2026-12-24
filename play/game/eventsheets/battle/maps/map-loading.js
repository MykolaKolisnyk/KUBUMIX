// Читання JSON обраної карти, перевірка і встановлення світу.

'use strict';

// Два обмежені кеші: метадані для передзавантаження та декодовані карти для бою.
// Файли карти є безпосередніми джерелами. Ручна збірка не потрібна.
const mapMetadataCache = new Map(), mapMetadataRequests = new Map();
const mapLightColors = ['fog', 'ground', 'wall', 'roof'];
const mapLightProperties = ['winter', 'sun', 'dayFogOverride', 'nightFog'];
const isMapObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
function mapDirectoryIndex(name) {
  const index = mapFileNames.indexOf(name);
  if (typeof name !== 'string' || (index < 0 && name !== 'studio-range'))
    throw Error('Unknown map: ' + name);
  return index;
}
function fetchMapJson(name, file) {
  mapDirectoryIndex(name);
  // Після перезавантаження сторінки HTTP-кеш перевіряє актуальність джерела.
  return fetchModelData('game/maps/' + name + '/' + file + '.json?v=' + GAME_BUILD_VERSION, 'json', 'no-cache', 1);
}
function validateMapLight(light) {
  const vec = (v, min = 0, max = 1) => Array.isArray(v) && v.length === 3 &&
    v.every(x => typeof x === 'number' && Number.isFinite(x) && x >= min && x <= max);
  if (!isMapObject(light) || !mapLightColors.every(key => vec(light[key])) ||
      typeof light.winter !== 'boolean' || !vec(light.sun, -1, 1) || !light.sun.some(Boolean) ||
      !vec(light.nightFog) || (light.dayFogOverride !== null && !vec(light.dayFogOverride)))
    throw Error('Invalid map lighting');
  return light;
}
function applyMapLight(index, light) {
  for (const key of mapLightColors) mapDefs[index][key] = light[key];
  mapLighting[index] = Object.fromEntries(mapLightProperties.map(key => [key, light[key]]));
}
async function loadMapMetadata(name) {
  const index = mapDirectoryIndex(name);
  if (mapMetadataCache.has(name)) {
    const cached = mapMetadataCache.get(name);
    mapMetadataCache.delete(name);
    mapMetadataCache.set(name, cached);
    return structuredClone(cached);
  }
  if (!mapMetadataRequests.has(name)) {
    const request = (async () => {
      // Publish package: one metadata response per map, geometry still loaded separately.
      const packed = await fetchMapJson(name, 'metadata');
      if (!isMapObject(packed)) throw Error('Invalid map metadata package: ' + name);
      const {config, 'spawn-points': spawns, objects, lighting: light} = packed;
      if (!isMapObject(config) || !isMapObject(config.metadata) ||
          !isMapObject(spawns) || !isMapObject(objects))
        throw Error('Invalid map metadata sections: ' + name);
      const sections = [config.metadata, spawns, objects];
      const keys = sections.flatMap(Object.keys);
      if (new Set(keys).size !== keys.length) throw Error('Duplicate map metadata: ' + name);
      const meta = Object.assign({}, ...sections);
      const size = index < 0 ? 64 : mapSize(index);
      validateMapMetadata(meta, size);
      if (index < 0) {
        if (config.networkId !== null || config.definition !== null || config.displayNameUk !== null ||
            !isMapObject(light) || light.inherits !== 'depot')
          throw Error('Invalid studio range configuration');
        // Полігон успадковує освітлення Depot, але не завантажує її геометрію.
        if (!mapMetadataCache.has('depot')) {
          await loadMapMetadata('depot');
        }
      } else {
        const def = config.definition;
        if (config.networkId !== index || !isMapObject(def) || def.size !== size ||
            typeof def.name !== 'string' || typeof def.desc !== 'string' ||
            typeof config.displayNameUk !== 'string' || mapLightColors.some(key => Object.hasOwn(def, key)))
          throw Error('Invalid network map definition: ' + name);
        validateMapLight(light);
        mapDefs[index] = { ...def };
        mapNamesUk[index] = config.displayNameUk;
        applyMapLight(index, light);
      }
      mapMetadataCache.set(name, meta);
      while (mapMetadataCache.size > 6)
        mapMetadataCache.delete(mapMetadataCache.keys().next().value);
      return meta;
    })();
    mapMetadataRequests.set(name, request);
  }
  const pending = mapMetadataRequests.get(name);
  try {
    return structuredClone(await pending);
  } finally {
    if (mapMetadataRequests.get(name) === pending) mapMetadataRequests.delete(name);
  }
}

// RLE-рядки розгортаються тільки для обраної карти, прямо в Uint8Array.
async function loadMapGeometry(name, metadata = loadMapMetadata(name)) {
  const [geometry, meta] = await Promise.all([fetchMapJson(name, 'geometry'), metadata]);
  const { n, height } = meta;
  if (!isMapObject(geometry) || geometry.encoding !== 'row-rle-v1' ||
      geometry.size !== n || geometry.height !== height ||
      !Array.isArray(geometry.layers) || geometry.layers.length !== height)
    throw Error('Invalid map geometry: ' + name);
  const data = new Uint8Array(n * n * height);
  let offset = 0;
  for (const layer of geometry.layers) {
    if (!Array.isArray(layer) || layer.length !== n) throw Error('Invalid map layer: ' + name);
    for (const row of layer) {
      if (!Array.isArray(row) || !row.length || row.length > 2 * n || row.length % 2)
        throw Error('Invalid map row: ' + name);
      const end = offset + n;
      for (let i = 0; i < row.length; i += 2) {
        const id = row[i], count = row[i + 1];
        if (!Number.isInteger(id) || id < 0 || id > 255 || !blockCatalog[id] ||
            !Number.isInteger(count) || count <= 0 || count > end - offset)
          throw Error('Invalid map RLE run: ' + name);
        if(count===1)data[offset]=id;
        else data.fill(id, offset, offset + count);
        offset += count;
      }
      if (offset !== end) throw Error('Incomplete map row: ' + name);
    }
  }
  return data.buffer;
}
// Спільне читання геометрії та метаданих для бою, майстерні й полігону.
async function readMapAssets(mapName) {
  const metadata = loadMapMetadata(mapName);
  const results = await Promise.allSettled([metadata, loadMapGeometry(mapName, metadata)]);
  const errors = results.filter(r => r.status === 'rejected').map(r => r.reason);
  if (errors.length) {
    const cause = errors.find(e => !e?.modelRetryable) || errors[0];
    if (!cause?.modelRetryable) throw cause;
    const error = new Error('Map download interrupted', { cause });
    error.code = 'MAP_NETWORK';
    throw error;
  }
  return results.map(r => r.value);
}
function validateMapMetadata(meta, size) {
  const validPoints = entries => Array.isArray(entries) && entries.length > 0 &&
    entries.every(v => Array.isArray(v) && v.length === 2 &&
      v.every(x => Number.isFinite(x) && x >= 0 && x < size));
  if (!meta || !Number.isInteger(size) || size <= 0 || meta.n !== size ||
      !Number.isInteger(meta.height) || meta.height > WORLD_HEIGHT || meta.height < 6 ||
      meta.surface !== TERRAIN_SURFACE_HEIGHT || meta.materialEncoding !== 'catalog-v1' ||
      !validPoints(meta.bases) || meta.bases.length !== 4 || !validPoints(meta.points) ||
      (meta.spawns !== undefined && (!Array.isArray(meta.spawns) ||
        meta.spawns.some(m => !m || ![m.x, m.y, m.z, m.team].every(Number.isInteger) ||
          m.x < 0 || m.x >= size || m.z < 0 || m.z >= size ||
          m.y < 0 || m.y >= meta.height || m.team < 0 || m.team > 3))))
    throw Error('Invalid map metadata');
  if (meta.targets !== undefined && (!Array.isArray(meta.targets) ||
      meta.targets.some(t => !Number.isInteger(t) || t < 0 || t >= size * size * meta.height)))
    throw Error('Invalid map targets');
  // Декорації — лише посилання на готові GLB і трансформації. Зміна
  // блока може приховати деталь, але не генерує її геометрію.
  const vector=(v,positive=false)=>Array.isArray(v)&&v.length===3&&
    v.every(n=>Number.isFinite(n)&&(!positive||n>0));
  const condition=r=>Array.isArray(r)&&(r.length===4||r.length===5)&&
    r.slice(0,3).every(Number.isInteger)&&r[0]>=0&&r[0]<size&&r[1]>=0&&r[1]<meta.height&&r[2]>=0&&r[2]<size&&
    (r[3]==='solid'?r.length===4:['eq','ne'].includes(r[3])&&Number.isInteger(r[4])&&r[4]>=0&&r[4]<=255);
  const rules=r=>Array.isArray(r)&&r.length<=16&&r.every(condition);
  const model=d=>d&&typeof d.model==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(d.model)&&
    vector(d.size,true)&&(d.color===null||vector(d.color)&&d.color.every(v=>v>=0&&v<=1))&&
    rules(d.require)&&(d.any===undefined||rules(d.any));
  if(meta.decorations!==undefined&&(!Array.isArray(meta.decorations)||meta.decorations.length>512||
    meta.decorations.some(d=>!model(d)||!vector(d.center))))throw Error('Invalid map decorations');
  if(meta.fountainEffects!==undefined&&(!Array.isArray(meta.fountainEffects)||meta.fountainEffects.length>8||
    meta.fountainEffects.some(d=>!model(d)||!vector(d.origin)||!Number.isInteger(d.count)||d.count<1||d.count>64||
    !Array.isArray(d.radius)||d.radius.length!==2||!d.radius.every(v=>Number.isFinite(v)&&v>=0)||
    ![d.speed,d.phaseStep,d.height,d.arch,d.fall].every(Number.isFinite))))throw Error('Invalid map effect assets');
  if (meta.mapGraffiti !== undefined && (!Array.isArray(meta.mapGraffiti) ||
      meta.mapGraffiti.length>8 || meta.mapGraffiti.some(d=>!d ||
        typeof d.id!=='string'||!d.id.match(/^[a-z0-9-]{1,64}$/)||
        ![d.x,d.y,d.z,d.width,d.height,d.material].every(Number.isInteger)||
        d.x<0||d.y<1||d.z<0||d.z>=size-1||d.width<1||d.width>24||d.height<1||d.height>8||
        d.x+d.width>size||d.y+d.height>meta.height||!blockCatalog[d.material]||
        !Array.isArray(d.normal)||d.normal.join(',')!=='0,0,1'||
        typeof d.texture!=='string'||!d.texture.startsWith('data:image/png;base64,')||d.texture.length>100000)))
    throw Error('Invalid authored map graffiti');
}
function validateMapData(meta, raw, size) {
  validateMapMetadata(meta, size);
  if (raw.byteLength !== size * size * meta.height) throw Error('Invalid map geometry length');
  const data = new Uint8Array(raw);
  if (data.some(id => !blockCatalog[id])) throw Error('Invalid block material in map');
  return { meta, data };
}
// Зберігаємо тільки недавні карти; активний вибір не витісняємо під час висадки.
function cacheBundledMap(index, map) {
  bundledMapCache.delete(index);
  bundledMapCache.set(index, map);
  while (bundledMapCache.size > 6) {
    const oldest = [...bundledMapCache.keys()].find(key => key !== index && key !== Number(mapIndex));
    if (oldest === undefined) break;
    bundledMapCache.delete(oldest);
  }
  return map;
}
async function loadBundledMap(index) {
  index = Number(index);
  if (!Number.isInteger(index) || !mapFileNames[index]) throw Error('Invalid map index');
  if (bundledMapCache.has(index)) return cacheBundledMap(index, bundledMapCache.get(index));
  if (bundledMapRequests.has(index)) return bundledMapRequests.get(index);
  const request = (async () => {
    const [meta, raw] = await readMapAssets(mapFileNames[index]);
    return cacheBundledMap(index, validateMapData(meta, raw, mapSize(index)));
  })();
  bundledMapRequests.set(index, request);
  try {
    return await request;
  } finally {
    if (bundledMapRequests.get(index) === request) bundledMapRequests.delete(index);
  }
}
// Вбудовані карти містять авторський периметр.
function prepareBattleMap(data, meta, mode, index) {
  return filterBases(data, meta.n, meta.height, mode, meta.bases,
    meta.materialEncoding === 'catalog-v1' ? index : null);
}
function installBundledMap(index, mode) {
  const entry = bundledMapCache.get(Number(index));
  if (!entry) return false;
  cacheBundledMap(Number(index), entry);
  const { meta, data } = entry;
  N = meta.n;
  H = WORLD_HEIGHT;
  blocks = new Uint8Array(N * N * H);
  blocks.set(data);
  voxelMutation++;
  bases.splice(0, bases.length, ...meta.bases.map((v) => v.slice()));
  points.splice(0, points.length, ...meta.points.map((v) => v.slice()));
  prepareBattleMap(blocks, meta, mode, index);
  installSpawnMarkers(meta.spawns || defaultSpawnMarkers(blocks, N, H, bases));
  installContraProtection(mode);
  palette = blockPalette();
  voxelDamage.clear();
  dirty = true;
  return true;
}
function genMap() {
  if (!installBundledMap(mapIndex, modeIndex)) throw Error('Map not loaded');
}

function baseCount(mode) {
  return [1, 2].includes(mode) ? 4 : mode === 3 || mode === TRAINING_MODE_ID || mode === 5 ? 1 : 2;
}
function filterBases(data, n, h, mode, spots, catalogMap = null) {
  const count=baseCount(mode);
  // У режимах на чотири команди декоративні бази не видаляються.
  if(count===4)return data;
  const ground=catalogMap===null?1:legacyBlockId(1,catalogMap),
    wall=catalogMap===null?2:legacyBlockId(2,catalogMap),
    area=n*n, end=Math.min(data.length,area*h);
  // Більшість вокселів не є командними блоками. Координати обчислюємо
  // тільки для матеріалів баз, які не беруть участі в обраному режимі.
  for(let k=0;k<end;k++){
    const t=data[k];
    if(t<8+count||t>11)continue;
    const y=Math.floor(k/area),z=Math.floor(k/n)%n,x=k%n,b=spots[t-8];
    if(b&&Math.abs(x-b[0])<=5&&Math.abs(z-b[1])<=5)
      data[k]=y===TERRAIN_SURFACE_HEIGHT-1?ground:y>=TERRAIN_SURFACE_HEIGHT?0:16;
    else data[k]=y===TERRAIN_SURFACE_HEIGHT-1?ground:wall;
  }
  return data;
}
