// Реєстр стабільних ідентифікаторів ресурсів. Якщо переміщуєш GLB, змінюй відповідний шлях тут, а не назви
// предметів у каталозі.

'use strict';

// Шляхи до ресурсів і параметри запечених матеріалів передає гра.
// ENGINE не повинен містити назв скінів, моделей чи їх розташування.
const renderResourceConfig = Object.freeze({
  blockAtlas: 'game/object-types/blocks/block-materials.glb',
  lowAtlas: 'game/assets/shared/textures/material-atlas-low.webp',
  materialOverlay: 'game/assets/shared/textures/material-overlays.webp',
  actorMaterials: 'game/object-types/characters/shared/materials/actor-surfaces.glb',
  actorMaterialNames: Object.freeze(['sleeve','glove','uniform','boot','metal','hard']),
  bakedAtlasLength: 4152780,
  bakedAtlasHash: 0x69234cce,
  resolveTerrainFace: faceMat,
  decodeBlockMaterials: decodeBlockMaterialLibrary
});

// Логічні ключі моделей незмінні; фізичні ресурси лежать разом з об'єктами.
function modelAssetUrl(path) {
  // Реєстр ресурсів уже повертає повні локальні шляхи; не додаємо game/assets/ вдруге.
  if (path.startsWith('game/object-types/') || path.startsWith('game/assets/')) return path;
  const roots={weapons:'game/object-types/weapons',characters:'game/object-types/characters',equipment:'game/object-types/equipment',blocks:'game/object-types/blocks'};
  const slash=path.indexOf('/'), root=roots[path.slice(0,slash)];
  return root?root+path.slice(slash):'game/assets/'+path;
}

// Один ключ кешу всіх авторських GLB, незалежний від мережевого протоколу.
// Після нового експорту моделі браузер отримує нову редакцію, а не старий
// файл під вручну закодованою версією конкретного предмета.
function modelResourceURL(path) {
  return modelAssetUrl(path) + '?v=' + GAME_BUILD_VERSION;
}

// Імена ресурсів відповідають назвам скінів; службові ID перетворюються лише на межі протоколу.
// Файли названо за скінами: голова, форма і сезонні деталі лежать у папці персонажа.
// Спільні пакети класів містять базову й жіночу модель; обидві назви є в імені файла.
// Єдина відповідність ID з мережі/збереження до імен скінів. Назви файлів не містять ID.
const characterSkinNames = Object.freeze(["standard", "arctic", "ghost", "sapper", "medic", "woodland", "night-ops", "desert-ops", "rescue", "falcon", "ram", "thunder", "phantom", "guardian", "smith", "bastion", "wolf", "mirage", "polar", "storm", "titan", "commander", "pumpkin-raider", "night-spirit", "field-alchemist", "shadow-mechanic", "grave-sentinel", "ice-assault", "winter-shadow", "snow-rescuer", "frost-mechanic", "polar-guard", "valkyrie", "raven", "sable", "ember", "aegis"]);
const characterHeadPacks = Object.freeze(["assault-standard-and-valkyrie", "recon-standard-and-raven", "medic-standard-and-sable", "engineer-standard-and-ember", "support-standard-and-aegis", "falcon-head", "ram-head", "thunder-head", "phantom-head", "guardian-head", "smith-head", "bastion-head", "wolf-head", "mirage-head", "polar-head", "storm-head", "titan-head", "commander-head"]);
const characterUniformPack = skin => characterSkinNames[skin] + '-uniform';
const characterFestivalPack = skin => characterSkinNames[skin] + '-festival';

const modelResourcePaths = Object.freeze({
  'characters': {
    'pumpkin-raider-festival': 'game/object-types/characters/assault/skins/pumpkin-raider/pumpkin-raider-festival.glb',
    'night-spirit-festival': 'game/object-types/characters/recon/skins/night-spirit/night-spirit-festival.glb',
    'field-alchemist-festival': 'game/object-types/characters/medic/skins/field-alchemist/field-alchemist-festival.glb',
    'shadow-mechanic-festival': 'game/object-types/characters/engineer/skins/shadow-mechanic/shadow-mechanic-festival.glb',
    'grave-sentinel-festival': 'game/object-types/characters/support/skins/grave-sentinel/grave-sentinel-festival.glb',
    'ice-assault-festival': 'game/object-types/characters/assault/skins/ice-assault/ice-assault-festival.glb',
    'winter-shadow-festival': 'game/object-types/characters/recon/skins/winter-shadow/winter-shadow-festival.glb',
    'snow-rescuer-festival': 'game/object-types/characters/medic/skins/snow-rescuer/snow-rescuer-festival.glb',
    'frost-mechanic-festival': 'game/object-types/characters/engineer/skins/frost-mechanic/frost-mechanic-festival.glb',
    'polar-guard-festival': 'game/object-types/characters/support/skins/polar-guard/polar-guard-festival.glb',
    'assault-standard-and-valkyrie': 'game/object-types/characters/assault/skins/standard-and-valkyrie/assault-standard-and-valkyrie.glb',
    'recon-standard-and-raven': 'game/object-types/characters/recon/skins/standard-and-raven/recon-standard-and-raven.glb',
    'smith-head': 'game/object-types/characters/engineer/skins/smith/smith-head.glb',
    'bastion-head': 'game/object-types/characters/support/skins/bastion/bastion-head.glb',
    'wolf-head': 'game/object-types/characters/assault/skins/wolf/wolf-head.glb',
    'mirage-head': 'game/object-types/characters/recon/skins/mirage/mirage-head.glb',
    'polar-head': 'game/object-types/characters/medic/skins/polar/polar-head.glb',
    'storm-head': 'game/object-types/characters/engineer/skins/storm/storm-head.glb',
    'titan-head': 'game/object-types/characters/support/skins/titan/titan-head.glb',
    'commander-head': 'game/object-types/characters/all/skins/commander/commander-head.glb',
    'medic-standard-and-sable': 'game/object-types/characters/medic/skins/standard-and-sable/medic-standard-and-sable.glb',
    'engineer-standard-and-ember': 'game/object-types/characters/engineer/skins/standard-and-ember/engineer-standard-and-ember.glb',
    'support-standard-and-aegis': 'game/object-types/characters/support/skins/standard-and-aegis/support-standard-and-aegis.glb',
    'falcon-head': 'game/object-types/characters/recon/skins/falcon/falcon-head.glb',
    'ram-head': 'game/object-types/characters/assault/skins/ram/ram-head.glb',
    'thunder-head': 'game/object-types/characters/assault/skins/thunder/thunder-head.glb',
    'phantom-head': 'game/object-types/characters/recon/skins/phantom/phantom-head.glb',
    'guardian-head': 'game/object-types/characters/medic/skins/guardian/guardian-head.glb',
    'standard-uniform': 'game/object-types/characters/all/skins/standard/standard-uniform.glb',
    'ram-uniform': 'game/object-types/characters/assault/skins/ram/ram-uniform.glb',
    'thunder-uniform': 'game/object-types/characters/assault/skins/thunder/thunder-uniform.glb',
    'phantom-uniform': 'game/object-types/characters/recon/skins/phantom/phantom-uniform.glb',
    'guardian-uniform': 'game/object-types/characters/medic/skins/guardian/guardian-uniform.glb',
    'smith-uniform': 'game/object-types/characters/engineer/skins/smith/smith-uniform.glb',
    'bastion-uniform': 'game/object-types/characters/support/skins/bastion/bastion-uniform.glb',
    'wolf-uniform': 'game/object-types/characters/assault/skins/wolf/wolf-uniform.glb',
    'mirage-uniform': 'game/object-types/characters/recon/skins/mirage/mirage-uniform.glb',
    'polar-uniform': 'game/object-types/characters/medic/skins/polar/polar-uniform.glb',
    'storm-uniform': 'game/object-types/characters/engineer/skins/storm/storm-uniform.glb',
    'titan-uniform': 'game/object-types/characters/support/skins/titan/titan-uniform.glb',
    'commander-uniform': 'game/object-types/characters/all/skins/commander/commander-uniform.glb',
    'pumpkin-raider-uniform': 'game/object-types/characters/assault/skins/pumpkin-raider/pumpkin-raider-uniform.glb',
    'night-spirit-uniform': 'game/object-types/characters/recon/skins/night-spirit/night-spirit-uniform.glb',
    'field-alchemist-uniform': 'game/object-types/characters/medic/skins/field-alchemist/field-alchemist-uniform.glb',
    'shadow-mechanic-uniform': 'game/object-types/characters/engineer/skins/shadow-mechanic/shadow-mechanic-uniform.glb',
    'grave-sentinel-uniform': 'game/object-types/characters/support/skins/grave-sentinel/grave-sentinel-uniform.glb',
    'ice-assault-uniform': 'game/object-types/characters/assault/skins/ice-assault/ice-assault-uniform.glb',
    'winter-shadow-uniform': 'game/object-types/characters/recon/skins/winter-shadow/winter-shadow-uniform.glb',
    'snow-rescuer-uniform': 'game/object-types/characters/medic/skins/snow-rescuer/snow-rescuer-uniform.glb',
    'frost-mechanic-uniform': 'game/object-types/characters/engineer/skins/frost-mechanic/frost-mechanic-uniform.glb',
    'polar-guard-uniform': 'game/object-types/characters/support/skins/polar-guard/polar-guard-uniform.glb',
    'falcon-uniform': 'game/object-types/characters/recon/skins/falcon/falcon-uniform.glb'
  },
  'weapons': {
    'ex08': 'game/object-types/weapons/engineer/ex-08-shard/motion.glb',
    'ex11': 'game/object-types/weapons/engineer/ex-11-cinder/motion.glb',
    'ex16': 'game/object-types/weapons/engineer/ex-16-quake/motion.glb',
    'ex24': 'game/object-types/weapons/engineer/ex-24-surge/motion.glb',
    'ex32': 'game/object-types/weapons/engineer/ex-32-volt/motion.glb',
    'ex44': 'game/object-types/weapons/engineer/ex-44-anvil/motion.glb',
    'ex60': 'game/object-types/weapons/engineer/ex-60-torrent/motion.glb',
    'hx25': 'game/object-types/weapons/support/hx-25-tempest/motion.glb',
    'hx36': 'game/object-types/weapons/support/hx-36-forge/motion.glb',
    'hx44': 'game/object-types/weapons/support/hx-44-golem/motion.glb',
    'hx52': 'game/object-types/weapons/support/hx-52-glacier/motion.glb',
    'hx64': 'game/object-types/weapons/support/hx-64-titan/motion.glb',
    'hx80': 'game/object-types/weapons/support/hx-80-colossus/motion.glb',
    'kx07': 'game/object-types/weapons/assault/kx-07-rime/motion.glb',
    'kx12': 'game/object-types/weapons/assault/kx-12-ember/motion.glb',
    'kx18': 'game/object-types/weapons/assault/kx-18-nox/motion.glb',
    'kx24': 'game/object-types/weapons/assault/kx-24-talon/motion.glb',
    'kx31': 'game/object-types/weapons/assault/kx-31-flint/motion.glb',
    'kx42': 'game/object-types/weapons/assault/kx-42-brim/motion.glb',
    'kx50': 'game/object-types/weapons/assault/kx-50-orbit/motion.glb',
    'kx66': 'game/object-types/weapons/assault/kx-66-strix/motion.glb',
    'kx77': 'game/object-types/weapons/assault/kx-77-val/motion.glb',
    'mx05': 'game/object-types/weapons/medic/mx-05-flicker/motion.glb',
    'mx09': 'game/object-types/weapons/medic/mx-09-drift/motion.glb',
    'mx13': 'game/object-types/weapons/medic/mx-13-shade/motion.glb',
    'mx21': 'game/object-types/weapons/medic/mx-21-trace/motion.glb',
    'mx30': 'game/object-types/weapons/medic/mx-30-prism/motion.glb',
    'mx38': 'game/object-types/weapons/medic/mx-38-dash/motion.glb',
    'mx47': 'game/object-types/weapons/medic/mx-47-gale/motion.glb',
    'px01': 'game/object-types/weapons/pistols/px-01-moth/motion.glb',
    'px02': 'game/object-types/weapons/pistols/px-02-tusk/motion.glb',
    'px03': 'game/object-types/weapons/pistols/px-03-zip/motion.glb',
    'px04': 'game/object-types/weapons/pistols/px-04-crown/motion.glb',
    'px05': 'game/object-types/weapons/pistols/px-05-viper/motion.glb',
    'px06': 'game/object-types/weapons/pistols/px-06-bolt/motion.glb',
    'px07': 'game/object-types/weapons/pistols/px-07-rook/motion.glb',
    'px12': 'game/object-types/weapons/pistols/px-12-stryzh/motion.glb',
    'px17': 'game/object-types/weapons/pistols/px-17-hrim/motion.glb',
    'px20': 'game/object-types/weapons/pistols/px-20-falcon/motion.glb',
    'vx10': 'game/object-types/weapons/recon/vx-10-slate/motion.glb',
    'vx19': 'game/object-types/weapons/recon/vx-19-osprey/motion.glb',
    'vx24': 'game/object-types/weapons/recon/vx-24-echo/motion.glb',
    'vx42': 'game/object-types/weapons/recon/vx-42-frost/motion.glb',
    'vx55': 'game/object-types/weapons/recon/vx-55-horizon/motion.glb',
    'vx62': 'game/object-types/weapons/recon/vx-62-spire/motion.glb',
    'vx90': 'game/object-types/weapons/recon/vx-90-obsidian/motion.glb',
    'vx91': 'game/object-types/weapons/recon/vx-91-vanta/motion.glb'
  },
  'gaits': {
    'crouch-0': 'game/object-types/characters/shared/animations/soldiers/crouch.glb',
    'crouch-1': 'game/object-types/characters/shared/animations/soldiers/crouch.glb',
    'crouch-2': 'game/object-types/characters/shared/animations/soldiers/crouch.glb',
    'crouch-3': 'game/object-types/characters/shared/animations/soldiers/crouch.glb',
    'crouch-4': 'game/object-types/characters/shared/animations/soldiers/crouch.glb',
    'crouch-5': 'game/object-types/characters/shared/animations/soldiers/crouch.glb',
    'crouch-6': 'game/object-types/characters/shared/animations/soldiers/crouch.glb',
    'crouch-7': 'game/object-types/characters/shared/animations/soldiers/crouch.glb',
    'infected-idle-0': 'game/object-types/characters/shared/animations/infected/idle.glb',
    'infected-run-0': 'game/object-types/characters/shared/animations/infected/run.glb',
    'infected-run-1': 'game/object-types/characters/shared/animations/infected/run.glb',
    'infected-run-7': 'game/object-types/characters/shared/animations/infected/run.glb',
    'infected-walk-0': 'game/object-types/characters/shared/animations/infected/walk.glb',
    'infected-walk-1': 'game/object-types/characters/shared/animations/infected/walk.glb',
    'infected-walk-2': 'game/object-types/characters/shared/animations/infected/walk.glb',
    'infected-walk-3': 'game/object-types/characters/shared/animations/infected/walk.glb',
    'infected-walk-4': 'game/object-types/characters/shared/animations/infected/walk.glb',
    'infected-walk-5': 'game/object-types/characters/shared/animations/infected/walk.glb',
    'infected-walk-6': 'game/object-types/characters/shared/animations/infected/walk.glb',
    'infected-walk-7': 'game/object-types/characters/shared/animations/infected/walk.glb',
    'run-0': 'game/object-types/characters/shared/animations/soldiers/run.glb',
    'run-1': 'game/object-types/characters/shared/animations/soldiers/run.glb',
    'run-7': 'game/object-types/characters/shared/animations/soldiers/run.glb',
    'walk-0': 'game/object-types/characters/shared/animations/soldiers/walk.glb',
    'walk-1': 'game/object-types/characters/shared/animations/soldiers/walk.glb',
    'walk-2': 'game/object-types/characters/shared/animations/soldiers/walk.glb',
    'walk-3': 'game/object-types/characters/shared/animations/soldiers/walk.glb',
    'walk-4': 'game/object-types/characters/shared/animations/soldiers/walk.glb',
    'walk-5': 'game/object-types/characters/shared/animations/soldiers/walk.glb',
    'walk-6': 'game/object-types/characters/shared/animations/soldiers/walk.glb',
    'walk-7': 'game/object-types/characters/shared/animations/soldiers/walk.glb'
  }
});


// Читаємо авторський торс зараженого з UV-розгорткою Blender, зберігаючи його поверхню.
function loadInfectedTorso(buffer) {
  const {view:dv, base, json:g} = openGLB(buffer, 'Infected torso');
  const prim = g.meshes.find(m => m.name === 'infectedTorso90').primitives[0];
  const a = i => modelAccessor(g, dv, base, i);
  const p = a(prim.attributes.POSITION), uv = a(prim.attributes.TEXCOORD_0), idx = a(prim.indices);
  const faces = [];
  for (let i = 0;i < idx.length;i += 3) {
    const ids = idx.slice(i, i + 3), pts = ids.map(k => p[k]);
    const u = pts[1].map((x, k) => x - pts[0][k]), v = pts[2].map((x, k) => x - pts[0][k]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], len = Math.hypot(...n);
    if (len > 1e-10) faces.push([n.map(x => x / len), pts, 1, ids.map(k => uv[k])]);
  }
  if (!faces.length) throw Error('Empty infected torso model');
  shapesMeshPrimitives.infectedTorso90 = faces;
}
// Перевіряємо індексовані трикутники авторських об'єктів світу Blender і зберігаємо локальні координати.
const worldPropNames = ['worldShieldRing93', 'worldDebris93', 'worldFragment94', 'worldMarkerTile94', 'worldRail94', 'arenaTrim94', 'arenaWindow94', 'arenaPillarBase94', 'arenaPillarTrim94', 'arenaBalcony94', 'arenaFountain94', 'arenaDoor94', 'arenaBench94', 'arenaLantern94', 'arenaPostLantern94', 'abilityRing95_20_0', 'abilityRing95_16_22', 'abilityRing95_8_28', 'abilityRing95_8_40', 'abilityRing95_12_42', 'abilityRing95_24_10', 'abilityRing95_20_22', 'abilityCross95', 'worldFXPanel95', 'worldFXDiamond95'];
// Відновлюємо кожен авторський чотирикутник із двох індексованих трикутників експорту Blender.
// UV та вершини пласкої моделі графіті зберігаються разом у GLB.
let sprayDecalVertices = [];
function authoredQuad(q) {
  if (q.length !== 6 || new Set(q).size !== 4) return null;
  const edges = new Map();
  for (let t = 0;t < 6;t += 3)for (let k = 0;k < 3;k++) {
    const u = q[t + k], v = q[t + (k + 1)%3], key = Math.min(u, v) + ':' + Math.max(u, v);
    if (edges.has(key))edges.delete(key);else edges.set(key, [u, v]);
  }
  if (edges.size !== 4) return null;
  const next = new Map(edges.values()), start = next.keys().next().value, ids = [start];
  for (let k = 1;k < 4;k++)ids.push(next.get(ids[k - 1]));
  return next.get(ids[3]) === start && new Set(ids).size === 4?ids: null;
}
let worldSkyClouds = [];
function loadSkyClouds(g, d, base) {
  const a = i => modelAccessor(g, d, base, i);
  const result = [];
  // У Blender позначте об'єкт custom property kubuSkyCloud=true.
  // Старі позначки координат також розпізнаються; назва та кількість вільні.
  for (const node of gltfSceneNodes({json: g})) {
    if (node.extras?.kubuSkyCloud !== true &&
        !(node.extras?.kubuCloudCenter && node.extras?.kubuCloudBottom !== undefined)) continue;
    const mesh = g.meshes[node.mesh];
    if (!mesh) throw Error('Missing sky mesh ' + node.name);
    const faces = [], min = [Infinity,Infinity,Infinity], max = [-Infinity,-Infinity,-Infinity];
    for (const prim of mesh.primitives) {
      const p = a(prim.attributes.POSITION).map(v => transformPointByMatrix(node.matrix, v));
      const ix = prim.indices === undefined ? p.map((_,i)=>i) : a(prim.indices);
      const material = g.materials?.[prim.material];
      const c = material?.extras?.kubuRGB ??
        (material?.name?.startsWith('KUBU_RGB_') ? material.name.slice(9).split(',').map(Number) :
          (material?.pbrMetallicRoughness?.baseColorFactor ?? [1,1,1,1]).slice(0,3));
      if (c.length !== 3 || !c.every(Number.isFinite) || ix.length % 3 || (prim.mode ?? 4) !== 4)
        throw Error('Invalid sky primitive ' + node.name);
      for (let j=0;j<ix.length;) {
        // Зберігаємо попередній порядок вершин для авторських чотирикутників.
        // Окремі трикутники з Blender також підтримуються.
        const pair = ix.slice(j,j+6);
        const candidate = authoredQuad(pair);
        const shared = candidate ? pair.slice(0,3).filter(k=>pair.slice(3).includes(k)) : [];
        const quad = candidate && shared.length===2 && shared.includes(candidate[0]) && shared.includes(candidate[2]) ? candidate : null;
        const ids = quad || ix.slice(j,j+3);
        j += quad ? 6 : 3;
        const pts = ids.map(k => p[k]);
        if (pts.some(v=>!v || !v.every(Number.isFinite))) throw Error('Invalid sky vertex');
        const u=pts[1].map((x,k)=>x-pts[0][k]), v=pts[2].map((x,k)=>x-pts[0][k]);
        const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
        const length=Math.hypot(...n);
        if (!(length > 1e-10)) throw Error('Degenerate sky face');
        for (const point of pts) for (let k=0;k<3;k++) {
          min[k]=Math.min(min[k],point[k]); max[k]=Math.max(max[k],point[k]);
        }
        faces.push({pts,n:n.map(v=>v/length),c});
      }
    }
    if (!faces.length) throw Error('Empty sky model ' + node.name);
    // Межі випливають із фактичних вершин після TRS, а не зі старих чисел.
    result.push({x:(min[0]+max[0])/2,z:(min[2]+max[2])/2,bottom:min[1],min,max,faces});
  }
  return result;
}
function loadWorldPropModels(buffer, names = worldPropNames, includeSky = true) {
  const {view:d, base, json:g} = openGLB(buffer, 'World props');
  const a = i => modelAccessor(g, d, base, i);
  for (const name of names) {
    const mesh = g.meshes.find(m => m.name === name), triangles = [], textured = [];
    if (!mesh) throw Error('Missing world prop ' + name);
    for (const prim of mesh.primitives) {
      if ((prim.mode ?? 4) !== 4) throw Error('Invalid world prop topology ' + name);
      const p = a(prim.attributes.POSITION), inds = prim.indices === undefined?p.map((_, i) => i): a(prim.indices);
      const material = g.materials?.[prim.material];
      const rgb = !includeSky ? (material?.pbrMetallicRoughness?.baseColorFactor ?? [1, 1, 1, 1]).slice(0, 3) :
        material?.extras?.kubuRGB ?? (material?.name?.startsWith('KUBU_RGB_') ? material.name.slice(9).split(',').map(Number) : null);
      if (!includeSky && !material) throw Error('Missing decal material ' + name);
      if (name === 'combat-spray-decal') {
        if (prim.attributes.TEXCOORD_0 === undefined) throw Error('Missing spray UV');
        const uv = a(prim.attributes.TEXCOORD_0);
        for (const i of inds) {
          if (!p[i]?.every(Number.isFinite) || !uv[i]?.every(Number.isFinite)) throw Error('Invalid spray vertex');
          textured.push([p[i], uv[i]]);
        }
      }
      if (rgb && (rgb.length !== 3 || !rgb.every(v => Number.isFinite(v) && v >= 0 && v <= 1))) throw Error('Invalid prop color ' + name);
      if (inds.length % 3) throw Error('Invalid world prop indices');
      for (let i = 0;i < inds.length;i += 3) {
        const pts = inds.slice(i, i + 3).map(k => p[k]);
        if (pts.some(p => !p || !p.every(Number.isFinite))) throw Error('Invalid world prop position');
        const u = pts[1].map((x, k) => x - pts[0][k]), v = pts[2].map((x, k) => x - pts[0][k]);
        const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n);
        const face = l > 1e-10?[n.map(x => x / l), pts, rgb]: null;
        if (face)triangles.push(face);
      }

    }
    if (!triangles.length) throw Error('Empty world prop ' + name);
    shapesMeshPrimitives[name] = triangles;
    if (name === 'combat-spray-decal') sprayDecalVertices = textured;
  }
  if (includeSky) worldSkyClouds = loadSkyClouds(g, d, base);
}

// Формати кешування авторських сіток KUBUMIX. Редаговані моделі використовують
// загальний шлях, щоб жодні старі кеші не замінили нову геометрію.
function gameMeshRenderProfile(shape, hasAuthoredMesh) {
  if (window.characterShapeEdited?.(shape)) return 'general';
  if (shape.startsWith('paintedHead127_')) return 'painted-quads';
  if (/^(paintedUniform507_|boot177Paint507_|worldGlovePaint507_|paintedTorso127$|paintedCloth127$)/.test(shape) ||
      shape.includes('|item/') && hasAuthoredMesh) return 'static-indexed';
  return 'general';
}

// Завантажуємо бібліотеку авторських примітивів до виконання залежних сценаріїв.
function startGamePrimitiveModels() {
  if (window.primitiveModelReady) return window.primitiveModelReady;
  configureMeshRendering(gameMeshRenderProfile);
  window.primitiveModelReady = (async () => {
    // Логічні ключі відповідають призначенню файлів, а не порядковим номерам.
    const paths = {
      characterParts: 'characters/shared/body-parts.glb',
      blockShapes: 'blocks/base-shapes.glb',
      weaponParts: 'weapons/component-shapes.glb',
      characterLayout: 'characters/shared/body-layout.glb',
      infectedTorso: 'characters/shared/infected-torso.glb',
      worldProps: 'shared/world-props.glb',
      worldDecals: 'effects/world-decals.glb'
    };
    const buffers = Object.fromEntries(await Promise.all(
      Object.entries(paths).map(async ([key, path]) => [
        key,
        await fetchModelData(modelResourceURL(path))
      ])
    ));
    const parts = new Map();
    for (const buffer of [buffers.characterParts, buffers.blockShapes, buffers.weaponParts])
      for (const [name, mesh] of loadBlenderQuadLibrary(buffer)) {
        if (parts.has(name)) throw Error('Duplicate primitive model: ' + name);
        parts.set(name, mesh);
      }
    loadEditableBodyLayout(buffers.characterLayout, parts);
    if (parts.size !== 53 || !parts.has('__default')) throw Error('Invalid primitive library');
    installPrimitiveLibrary(parts);
    // Названі спільні кисті використовують авторський базовий куб, а не
    // випадкову підміну відсутньої форми. Стандартна рукавичка буде
    // замінена її власним GLB одразу при імпорті пакета персонажа.
    shapesMeshPrimitives.worldGloveJoined = defaultFaces;
    shapesMeshPrimitives.worldSkinHandJoined = defaultFaces;
    loadInfectedTorso(buffers.infectedTorso);
    loadWorldPropModels(buffers.worldProps);
    loadWorldPropModels(buffers.worldDecals, ['block-break-marker', 'combat-spray-decal', 'grenade-impact-marker'], false);
    if (typeof voxelSky !== 'undefined') voxelSky.installSkyModels(worldSkyClouds);
    return parts;
  })();
  void window.primitiveModelReady.catch(() => {});
  return window.primitiveModelReady;
}

