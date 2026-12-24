// Панель слотів спорядження.

'use strict';

const stripEquipmentStrip = $('slots');
let stripLife = null,
  stripSpawn = null,
  stripSlot = -1,
  stripUntil = 0;
const hudBefore = updateHUD;
updateHUD = function () {
  const r = hudBefore();
  const live =
    !window.studioRangeSession &&
    !!player &&
    !player.dead &&
    !player.awaitingDeployment &&
    ['play', 'chat'].includes(state);
  if (!live) {
    stripLife = null;
    stripUntil = 0;
    stripEquipmentStrip.classList.remove('visibleEquipmentStrip');
    return r;
  }
  const now = performance.now();
  if (player !== stripLife || player.spawn !== stripSpawn || slot !== stripSlot) {
    stripLife = player;
    stripSpawn = player.spawn;
    stripSlot = slot;
    stripUntil = now + 2000;
  }
  stripEquipmentStrip.classList.toggle('visibleEquipmentStrip', !player.zombie && now < stripUntil);
  return r;
};
const equipBefore = equip;
equip = function (n, ...args) {
  let old = slot;
  let r = equipBefore(n, ...args);
  if (!window.studioRangeSession && slot !== old && player && state === 'play') {
    stripSlot = slot;
    stripUntil = performance.now() + 2000;
    stripEquipmentStrip.classList.add('visibleEquipmentStrip');
  }
  return r;
};

// Точний ортографічний SVG-профіль початкової геометрії спорядження.
const killVectorCache = new Map();
function killVectorProfile(mesh) {
  const {faces, vertices} = iconFaces(mesh, 0, 0);
  if (!faces.length || !vertices.length) return null;
  let loX = Infinity, hiX = -Infinity, loY = Infinity, hiY = -Infinity;
  for (const p of vertices) {
    loX = Math.min(loX, p[0]);
    hiX = Math.max(hiX, p[0]);
    loY = Math.min(loY, p[1]);
    hiY = Math.max(hiY, p[1]);
  }
  const scale = 300 / Math.max(hiX - loX, hiY - loY, 0.001);
  const width = Math.ceil((hiX - loX)*scale + 4), height = Math.ceil((hiY - loY)*scale + 4);
  const fmt = n => Number(n.toFixed(2));
  // Створюємо один непрозорий білий силует. Однаковий обхід вершин об'єднує бічні полігони без сірих матеріалів чи прозорих швів.
  const paths = [];
  for (const f of faces) {
    const points = f.p.map(p => [fmt((p[0] - loX)*scale + 2), fmt((hiY - p[1])*scale + 2)]);
    const area = points.reduce((sum, p, i) => {
      const q = points[(i + 1)%points.length];
      return sum + p[0] * q[1] - q[0] * p[1];
    }, 0);
    if (Math.abs(area) < 1e-6) continue;
    if (area < 0)points.reverse();
    paths.push('M' + points.map(p => p.join(' ')).join('L') + 'Z');
  }
  if (!paths.length) return null;
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height + '" viewBox="0 0 ' + width + ' ' + height + '"><path fill="#FFFFFF" fill-rule="nonzero" d="' + paths.join('') + '"/></svg>';
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}
function killIcon(key, knife, finish = 0, special, optic) {
  key = String(key || 'UNKNOWN').toUpperCase();
  const side = key === 'SIDEARM' ? 'px05' : key.toLowerCase(),
    mine = isMine(special) ? special : Object.keys(mineTypes).find(k => specialLabel(k).toUpperCase() === key);
  let id, build;
  if (mine || isLauncher(special) || key === 'LAUNCHER') {
    const k = mine || (isLauncher(special)?special: 'lx10');
    id = 'special:' + k;
    build = () => specialMesh(k);
  } else if (Object.hasOwn(sideCatalog, side)) {
    const o = allowedOptic('PISTOL', optic || 'iron');
    id = 'side:' + side + ':' + o;
    build = () => pistolMesh(side, 0, o);
  } else if (key === 'KNIFE' || key === 'MELEE') {
    const k = knife || 'bx01';
    id = 'knife:' + k;
    build = () => knifeMesh(k);
  } else if (key === 'GRENADE' || key === 'BLAST') {
    const k = grenadeKey(special);
    id = 'grenade:' + k;
    build = () => grenadeModel(k);
  } else if (key === 'SHOVEL') {
    id = 'shovel';
    build = () => gearModel(7);
  } else if (Object.values(classes).some(c => c.gun === key)) {
    const o = allowedOptic(key, optic || 'iron');
    id = 'primary:' + key + ':' + o;
    build = () => primaryMesh(key, skins[0].c, o);
  } else return null;
  // Камуфляжі навмисно виключено: усі іконки стрічки білі й мають спільний вектор.
  if (killVectorCache.has(id)) return killVectorCache.get(id);
  const mesh = build();
  if (!mesh?.length) return null;
  const src = killVectorProfile(mesh);
  if (src) {
    killVectorCache.set(id, src);
    if (killVectorCache.size > 180)killVectorCache.delete(killVectorCache.keys().next().value);
  }
  return src;
}
function svgIcon(path, label) {
  return window.createGameIcon(label === 'Headshot' ? 'headshot' : 'elimination', label);
}

// Іконка блока відповідно до кольору команди.
function blockHudIcon(team) {
  return weaponIcon(buildBlockModel(team), 'block:' + team, null, null, false, 0, true, false, false, 0, true);
}
