// Каталог блоків, палітра та відповідність матеріалам.

'use strict';

// Сервер і старі карти використовують стабільні ID; оформлення на клієнті
// надходить із GLB. Каталожні значення залишаються резервом до завантаження.
let blockModelMaterials = null;
// Каталог лише збирає окремі об'єкти. Node використовує ті самі файли для перевірок.
const blockRecords = typeof blockDefinitions !== 'undefined'
  ? blockDefinitions
  : [
    require('../../object-types/blocks/00-empty/block.js'),
    require('../../object-types/blocks/01-earth/block.js'),
    require('../../object-types/blocks/02-brick/block.js'),
    require('../../object-types/blocks/03-roof-panels/block.js'),
    require('../../object-types/blocks/04-stone-slab/block.js'),
    require('../../object-types/blocks/05-wood-crate/block.js'),
    require('../../object-types/blocks/06-metal-panels/block.js'),
    require('../../object-types/blocks/07-concrete/block.js'),
    require('../../object-types/blocks/08-blue-team/block.js'),
    require('../../object-types/blocks/09-red-team/block.js'),
    require('../../object-types/blocks/10-green-team/block.js'),
    require('../../object-types/blocks/11-yellow-team/block.js'),
    require('../../object-types/blocks/12-green-foliage/block.js'),
    require('../../object-types/blocks/13-container/block.js'),
    require('../../object-types/blocks/14-steel/block.js'),
    require('../../object-types/blocks/15-sandstone-tiles/block.js'),
    require('../../object-types/blocks/16-subsoil/block.js'),
    require('../../object-types/blocks/17-bedrock/block.js'),
    require('../../object-types/blocks/18-grass/block.js'),
    require('../../object-types/blocks/19-snow/block.js'),
    require('../../object-types/blocks/20-sand/block.js'),
    require('../../object-types/blocks/21-autumn-foliage/block.js'),
    require('../../object-types/blocks/22-frosted-foliage/block.js'),
    require('../../object-types/blocks/23-ice/block.js'),
    require('../../object-types/blocks/24-water-surface/block.js'),
    require('../../object-types/blocks/25-large-masonry/block.js'),
    require('../../object-types/blocks/26-square-paving/block.js'),
    require('../../object-types/blocks/27-rough-rock/block.js'),
    require('../../object-types/blocks/28-tree-bark/block.js'),
    require('../../object-types/blocks/29-timber-planks/block.js'),
    require('../../object-types/blocks/30-asphalt/block.js'),
    require('../../object-types/blocks/31-red-brick/block.js'),
    require('../../object-types/blocks/32-pale-sandstone/block.js'),
    require('../../object-types/blocks/33-dark-metal/block.js'),
    require('../../object-types/blocks/34-dark-stone/block.js'),
    require('../../object-types/blocks/35-light-concrete/block.js'),
    require('../../object-types/blocks/36-copper-panel/block.js'),
    require('../../object-types/blocks/37-hazard-tile/block.js'),
    require('../../object-types/blocks/38-gravel/block.js'),
    require('../../object-types/blocks/39-rich-soil/block.js'),
    require('../../object-types/blocks/40-slate-roof/block.js'),
    require('../../object-types/blocks/41-white-brick/block.js'),
    require('../../object-types/blocks/42-olive-metal/block.js'),
    require('../../object-types/blocks/43-blue-ceramic-tile/block.js'),
    require('../../object-types/blocks/44-reinforced/block.js'),
    require('../../object-types/blocks/45-armored/block.js'),
    require('../../object-types/blocks/46-light/block.js'),
    require('../../object-types/blocks/47-transparent/block.js'),
    require('../../object-types/blocks/48-concealment/block.js'),
    require('../../object-types/blocks/49-regenerative/block.js'),
    require('../../object-types/blocks/50-cushion/block.js'),
    require('../../object-types/blocks/51-ice-special/block.js'),
    require('../../object-types/blocks/52-gilded/block.js')
  ];
if (blockRecords.length !== 53 || Array.from(blockRecords).some((m, id) => m?.material.id !== id))
  throw Error('Incomplete block catalog');
const blockPhysicsTable = Object.freeze(blockRecords.map(m => Object.freeze(m.physics)));
const blockCatalog = Object.freeze(blockRecords.map(({material: m}) => {
  const rgb = Object.freeze(m.rgb);
  return Object.freeze({
    ...m,
    get tile() { return blockModelMaterials?.[m.id]?.tile ?? m.tile; },
    get rgb() { return blockModelMaterials?.[m.id]?.rgb ?? rgb; },
    get hex() { return blockModelMaterials?.[m.id]?.hex ?? m.hex; }
  });
}));
let networkCatalogWorld = false;
const blockBuildIds = Object.freeze(
  blockCatalog.filter((m) => blockPhysicsTable[m.id].buildable).map((m) => m.id)
);
const blockParent = (t) => blockCatalog[t]?.parent ?? t;
const blockPalette = () =>
  blockCatalog.map((m) =>
    m.id
      ? m.id >= 8 && m.id <= 11 && typeof cfg !== 'undefined' && cfg.colorblindTeams === true
        ? teams[m.id - 8].col.slice()
        : m.rgb.slice()
      : []
  );
// Вибір матеріалу блоку для старого формату карти.
function legacyBlockId(t, map, tree = false) {
  return typeof t === 'number' ? blockRecords[t]?.legacy?.(map, tree) ?? t : t;
}
const legacyBlockTables = Object.freeze(
  Array.from({ length: 51 }, (_, map) => Object.freeze(blockCatalog.map((m) => legacyBlockId(m.id, map))))
);
function materialTree(data, n, h, x, y, z) {
  let top = y + 1;
  const at = (X, Y, Z) =>
    X >= 0 && Z >= 0 && X < n && Z < n && Y >= 0 && Y < h ? data[X + n * (Z + n * Y)] : 0;
  while (top < h && at(x, top, z) === 5) top++;
  const leaf = (t) => blockParent(t) === 12;
  return (
    leaf(at(x, top, z)) ||
    leaf(at(x, top + 1, z)) ||
    [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1]
    ].some(([a, b]) => leaf(at(x + a, top - 1, z + b)))
  );
}
function migrateLegacyBlocks(data, n, h, map) {
  const area = n * n,
    limit = Math.min(data.length, area * h);
  const lut = Array.from({ length: 18 }, (_, t) => legacyBlockId(t, map));
  for (let i = 0; i < limit; i++) {
    const t = data[i];
    if (t === 5) {
      const y = Math.floor(i / area),
        z = Math.floor(i / n) % n,
        x = i % n;
      if (y >= 5 && materialTree(data, n, h, x, y, z)) data[i] = 28;
    } else if (t < 18) data[i] = lut[t];
  }
  return data;
}
// Компонування зразка матеріалу в редакторі.
function blockSwatch(el, id) {
  const m = blockCatalog[id];
  if (!m) return;
  el.style.backgroundColor = m.hex;
  const sample = typeof blockSwatchSurface === 'function' ? blockSwatchSurface(id) : null;
  el.style.backgroundImage = sample ? 'url("' + sample + '")' : 'url(game/assets/shared/textures/material-overlays.webp)';
  el.style.backgroundSize = sample ? '100% 100%' : '400% 800%';
  el.style.backgroundPosition = sample ? 'center' : ((m.tile % 4) * 100) / 3 + '% ' + (Math.floor(m.tile / 4) * 100) / 7 + '%';
  el.style.backgroundBlendMode = 'multiply';
  // Якщо зразок відкрито до завершення завантаження готового overlay,
  // повторно відображаємо лише актуальний блок, а не вже змінений вибір.
  el.dataset.blockSwatchId = String(id);
  if (!sample && blockModelMaterials?.[id]?.faceUV[2] &&
      typeof materialSwatchOverlay !== 'undefined' && !materialSwatchOverlay.complete) {
    materialSwatchOverlay.addEventListener('load', () => {
      if (el.isConnected && el.dataset.blockSwatchId === String(id)) blockSwatch(el,id);
    }, {once:true});
  }
}
if (typeof module !== 'undefined' && module.exports)
  module.exports = {
    blockCatalog,
    blockPhysics399: blockPhysicsTable,
    blockBuildIds,
    blockParent,
    blockPalette,
    legacyBlockId,
    migrateLegacyBlocks
  };


// Ігрові правила для старих ID карт, дерев, поверхонь і відображення блоків.
function resolvedBlockId(t, tree = false) {
  return typeof netActive !== 'undefined' && netActive && !networkCatalogWorld
    ? tree && t === 5
      ? 28
      : (legacyBlockTables[mapIndex]?.[t] ?? t)
    : t;
}

function terrainFxColor(t, y = 0) {
  return t > 0 ? terrainBlockColor(t, Math.floor(y), resolvedBlockId(t)) : [0.5, 0.5, 0.5];
}
function shotTerrainType(e) {
  const t = e.blockType;
  if (!t) return 0;
  const dx = e.end[0] - e.start[0],
    dy = e.end[1] - e.start[1],
    dz = e.end[2] - e.start[2],
    len = Math.hypot(dx, dy, dz) || 1;

  const x = Math.floor(e.end[0] + (dx / len) * 0.025),
    y = Math.floor(e.end[1] + (dy / len) * 0.025),
    z = Math.floor(e.end[2] + (dz / len) * 0.025),
    hit = get(x, y, z);
  return hit && blockParent(hit) === blockParent(t) ? hit : t;
}
function faceMat(a, i) {
  let x = (a[i] + a[i + 18]) * 0.5 - a[i + 3] * 0.02,
    y = (a[i + 1] + a[i + 19]) * 0.5 - a[i + 4] * 0.02,
    z = (a[i + 2] + a[i + 20]) * 0.5 - a[i + 5] * 0.02;
  let X = Math.floor(x),
    Y = Math.floor(y),
    Z = Math.floor(z);
  let isTree = false;
  if (typeof netActive !== 'undefined' && netActive && !networkCatalogWorld && get(X, Y, Z) === 5) {
    let top = Y + 1;
    while (top < H && get(X, top, Z) === 5) top++;
    if (
      get(X, top, Z) === 12 ||
      get(X, top + 1, Z) === 12 ||
      [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1]
      ].some(([dx, dz]) => get(X + dx, top - 1, Z + dz) === 12)
    )
      isTree = true;
  }
  return blockFaceMaterial(resolvedBlockId(get(X, Y, Z), Y >= TERRAIN_SURFACE_HEIGHT && isTree), a[i + 3], a[i + 4], a[i + 5]);
}
function blockFaceMaterial(id, nx, ny, nz) {
  const row = blockModelMaterials?.[id];
  if (!row?.hasFaceMaterials) return blockCatalog[id]?.tile ?? 0;
  return row.faceKeys[blockFaceIndex(nx, ny, nz)];
}
function terrainUVTransform(key) {
  const i = Math.floor(key / 32) - 1;
  return i >= 0 ? blockModelMaterials?.[Math.floor(i / 6)]?.faceUV[i % 6] : null;
}

// Зчитуємо призначені у Blender матеріали й UV без повторного декодування геометрії.
// Кожна грань може мати власний слот та RGB-матеріал зі спільного атласу.
// Числові ID карт і мережі не залежать від оформлення.
function decodeBlockMaterialLibrary(buffer) {
  const doc = openGLB(buffer, 'Block material library'), {view:dv,base,json:g}=doc;
  // Читаємо UV разом із координатами та нормалями: порядок вершин у Blender не фіксований.
  const floats = (index, width, count) => {
    const a = g.accessors?.[index];
    if (!a || a.type !== 'VEC' + width || a.componentType !== 5126 || a.sparse ||
        !Number.isInteger(a.count) || a.count < 1 || (count !== undefined && a.count !== count))
      throw Error('Invalid block vertex accessor');
    const {shape,pos} = gltfAccessorLayout(g,dv,base,index);
    if (!pos) throw Error('Missing block vertex data');
    return {count:a.count,read:i=>shape.offsets.map(off=>dv.getFloat32(pos.start+i*pos.stride+off,true))};
  };
  const rows = new Array(blockCatalog.length);
  let imageIndex = null;
  for (const node of g.nodes || []) {
    const id = node.extras?.kubuBlockId;
    if (id === undefined) continue;
    if (!Number.isInteger(id) || id <= 0 || !blockCatalog[id] || rows[id]) throw Error('Invalid block material ID');
    const mesh = g.meshes?.[node.mesh];
    if (!mesh?.primitives?.length) throw Error('Missing block mesh: ' + node.name);
    const faceTiles = new Array(6).fill(-1), faceRGB = new Array(6).fill(null);
    const corners = Array.from({length: 6}, () => new Array(4).fill(null));
    for (const part of mesh.primitives) {
      const pbr = g.materials?.[part.material]?.pbrMetallicRoughness;
      const color = pbr?.baseColorFactor || [1, 1, 1, 1], info = pbr?.baseColorTexture;
      const tex = g.textures?.[info?.index], image = tex?.extensions?.EXT_texture_webp?.source ?? tex?.source;
      if (!info || !Number.isInteger(image) || (imageIndex !== null && imageIndex !== image) ||
          color.length !== 4 || !color.every(c => Number.isFinite(c) && c >= 0 && c <= 1) ||
          info.extensions?.KHR_texture_transform) throw Error('Invalid block texture: ' + node.name);
      imageIndex = image;
      const uv = floats(part.attributes?.['TEXCOORD_' + (info.texCoord || 0)], 2);
      const pos = floats(part.attributes?.POSITION, 3, uv.count);
      const norm = floats(part.attributes?.NORMAL, 3, uv.count);
      const rgb = Object.freeze(color.slice(0, 3));
      for (let i = 0; i < uv.count; i++) {
        const [u, w] = uv.read(i), p = pos.read(i), n = norm.read(i);
        const col = Math.floor(u * 4), line = Math.floor(w * 8), t = col + line * 4;
        if (!Number.isFinite(u) || !Number.isFinite(w) || col < 0 || col >= 4 || line < 0 || line >= 8)
          throw Error('Block UV outside atlas: ' + node.name);
        const axis = n.findIndex(k => Math.abs(k) > .9999);
        if (axis < 0 || !n.every((k,j) => Number.isFinite(k) && (j === axis ? Math.abs(Math.abs(k)-1) < .0001 : Math.abs(k) < .0001)) ||
            !p.every(k => Number.isFinite(k) && Math.abs(Math.abs(k)-.5) < .0001) ||
            Math.abs(p[axis] - n[axis] * .5) > .0001) throw Error('Invalid cube face: ' + node.name);
        const f = axis * 2 + (n[axis] < 0 ? 1 : 0);
        if (faceTiles[f] >= 0 && faceTiles[f] !== t)
          throw Error('Block face UV crosses atlas tiles: ' + node.name);
        if (faceRGB[f]?.some((c,j) => c !== rgb[j]))
          throw Error('Conflicting RGB within block face: ' + node.name);
        faceTiles[f] = t;
        faceRGB[f] = rgb;
        const k = +(p[axis === 0 ? 2 : 0] > 0) + 2 * +(p[axis === 1 ? 2 : 1] > 0);
        // Атлас GLB має 4 пікселі захисного поля з кожного боку плитки.
        const q = [(u * 4 - col - 1/64) / (31/32), (w * 8 - line - 1/64) / (31/32)];
        if (q.some(c => c < -.0001 || c > 1.0001)) throw Error('Block UV outside tile interior: ' + node.name);
        const value = q.map(c => Math.max(0, Math.min(1, c)));
        if (corners[f][k]?.some((c,j) => Math.abs(c-value[j]) > .0001))
          throw Error('Conflicting block UV corner: ' + node.name);
        corners[f][k] = value;
      }
    }
    const faceUV = corners.map(q => {
      if (q.some(c => !c)) throw Error('Missing block UV corner: ' + node.name);
      const [a,b,c,d] = q;
      const m = [b[0]-a[0], c[0]-a[0], a[0], b[1]-a[1], c[1]-a[1], a[1]];
      if (Math.abs(a[0]+m[0]+m[1]-d[0]) > .0001 || Math.abs(a[1]+m[3]+m[4]-d[1]) > .0001 ||
          Math.abs(m[0]*m[4]-m[1]*m[3]) < .000001)
        throw Error('Non-affine or collapsed block UV: ' + node.name);
      return m.every((c,i) => Math.abs(c-[1,0,0,0,1,0][i]) < .00001) ? null : Object.freeze(m);
    });
    // Верхня грань — представницький колір для палітри, радара і уламків.
    // Матеріали всіх граней залишаються окремими навіть у межах одного GLB-примітива.
    const tile = faceTiles[2], rgb = faceRGB[2], old = blockCatalog[id];
    const hex = rgb.every((c, i) => c === old.rgb[i]) ? old.hex :
      '#' + rgb.map(c => Math.round(c * 255).toString(16).padStart(2, '0')).join('');
    const repeatFaceUV = faceUV.map(m => !!m && m.every(c => Math.abs(c - Math.round(c)) < .00001));
    // Прив’язуємо точні цілі коефіцієнти щоб уникнути накопичення похибки
    // на великих об’єднаних прямокутниках.
    for (let f = 0; f < 6; f++) if (repeatFaceUV[f]) faceUV[f] = Object.freeze(faceUV[f].map(Math.round));
    const faceKeys = faceTiles.map((t,f) => t + (faceUV[f] ? 32 * (id * 6 + f + 1) : 0));
    const tint=node.extras?.kubuTerrainTint;
    if(tint!==undefined&&(!Array.isArray(tint)||tint.length!==3||!tint.every(c=>Number.isFinite(c)&&c>=0&&c<=1)))
      throw Error('Invalid terrain tint: '+node.name);
    rows[id] = Object.freeze({
      tile, rgb, hex, terrainTint:tint?Object.freeze(tint.slice()):null, faceTiles: Object.freeze(faceTiles), faceRGB: Object.freeze(faceRGB),
      faceUV: Object.freeze(faceUV), repeatFaceUV: Object.freeze(repeatFaceUV), faceKeys: Object.freeze(faceKeys),
      hasFaceUV: faceUV.some(Boolean), hasFaceMaterials: faceKeys.some(k => k !== tile),
      hasFaceColors: faceRGB.some(c => c.some((v,i) => v !== rgb[i]))
    });
  }
  for (let id = 1; id < blockCatalog.length; id++) if (!rows[id]) throw Error('Missing block material: ' + id);
  const image = g.images?.[imageIndex];
  if (!image || !['image/webp', 'image/png', 'image/jpeg'].includes(image.mimeType) || image.uri)
    throw Error('Block atlas must be embedded in GLB');
  const bytes = gltfImage(doc,imageIndex).bytes;
  return Object.freeze({ rows: Object.freeze(rows), image: new Blob([bytes], { type: image.mimeType }),
    bakedVariants: matchesBakedAtlas(bytes) });
}

// Колір грані авторського матеріалу та ігрова палітра команди.
function terrainBlockColor(t, y, id = resolvedBlockId(t), face = -1) {
  // Спеціальна тональність поверхні — властивість GLB, а не кодове правило матеріалу.
  const tint=blockModelMaterials?.[id]?.terrainTint ?? blockCatalog[id]?.terrainTint;
  if(tint)return tint;
  let c =
    t >= 8 && t <= 11 && cfg.colorblindTeams === true
      ? teams[t - 8].col
      : (face >= 0 ? blockModelMaterials?.[id]?.faceRGB[face] : null) || blockCatalog[id]?.rgb || [0.38, 0.4, 0.42];
  if (t >= 8 && t <= 11 && y > 0) c = rigMix([0.4, 0.42, 0.44], c, 0.92);
  if (t >= 8 && t <= 11 && y === TERRAIN_SURFACE_HEIGHT - 1) c = rigMix([0.42, 0.43, 0.4], c, 0.52);
  return c;
}
