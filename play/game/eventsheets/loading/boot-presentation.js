// Візуальне оформлення запуску.

'use strict';

const boot = $('bootScreen');
let bootTimer, bootFadeTimer;
function reducedMotion() {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}
function bootReveal() {
  clearTimeout(bootFadeTimer);
  bootFadeTimer = undefined;
  boot.classList.remove('bootFading');
  boot.hidden = false;
}
function showLoadingScreen() {
  clearTimeout(bootTimer);
  setLoadingHeading(true, gameLanguage === 'uk');
  bootReveal();
}
function hideLoadingScreen() {
  clearTimeout(bootTimer);
  if (boot.hidden || bootFadeTimer !== undefined) return;
  window.loadingStages?.end();
  if (reducedMotion()) {
    boot.hidden = true;
    return;
  }
  boot.classList.add('bootFading');
  bootFadeTimer = setTimeout(() => {
    bootFadeTimer = undefined;
    boot.hidden = true;
    boot.classList.remove('bootFading');
  }, 270);
}

const priorStart = start;
start = function () {
  bodies = [];
  seenActors.clear();
  if (typeof ownBody !== 'undefined') ownBody = null;
  return priorStart();
};
const priorOnline = startOnline;
startOnline = function (m) {
  bodies = [];
  seenActors.clear();
  if (typeof ownBody !== 'undefined') ownBody = null;
  return priorOnline(m);
};
let inventorySlot = 1;
const fixedGear = {
  2: {
    name: 'SIDEARM',
    title: "SIDEARM",
    stats: [
      ['Magazine', 12],
      ['Reserve', 72]
    ]
  },
  3: { name: 'BLOCKS', title: "BUILDING", stats: [['BLOCKS', '20']] },
  4: { name: 'KNIFE', title: "KNIFE", stats: [] },
  5: { name: 'EQUIPMENT', title: "EQUIPMENT", stats: [] }
};
// Каталог моделей встановлює геометрію один раз; процедурного резерву немає.
function buildBlockModel() {
  throw Error('Block models not initialized');
}
function gearModel() {
  throw Error('Equipment models not initialized');
}
const oldRenderArsenal = renderArsenal;
renderArsenal = function () {
  for (let b of $('inventoryTabs').querySelectorAll('button'))
    b.classList.toggle('active', +b.dataset.slot === inventorySlot);
  if (inventorySlot === 1) {
    oldRenderArsenal();
    $('equipWeapon').disabled = false;
    $('skinList').hidden = false;
    for (let [i, b] of [...$('skinList').children].entries()) {
      let sw = b.querySelector('i');
      let cn = document.createElement('canvas');
      cn.className = 'skinpreview';
      sw.replaceWith(cn);
      renderPreview(cn, gunModel(classes[inspected].gun, skins[i].c), 0.1, -0.08, 0.8, 0, false);
    }
    return;
  }
  let g = fixedGear[inventorySlot];
  $('weaponList').replaceChildren();
  let btn = document.createElement('button');
  btn.className = 'weaponitem active';
  let thumb = document.createElement('canvas');
  thumb.className = 'weaponthumb';
  btn.append(thumb, document.createTextNode(g.title));
  $('weaponList').append(btn);
  renderPreview(thumb, gearModel(inventorySlot), 0.18, -0.12, 0.95, 0, false);
  $('weaponClass').textContent = g.title;
  $('weaponName').textContent = g.name;
  $('weaponStats').replaceChildren();
  for (let [label, val] of g.stats) {
    let box = uiElement('div', 'ui-bootPresentation-box-div'),
      l = uiElement('small', 'ui-bootPresentation-l-small'),
      v = uiElement('strong', 'ui-bootPresentation-v-strong');
    l.textContent = label;
    v.textContent = val;
    box.append(l, v);
    $('weaponStats').append(box);
  }
  $('skinList').hidden = true;
  $('equipWeapon').disabled = true;
  $('equipStatus').textContent = "EQUIPPED, KEY " + inventorySlot;
};
$('inventoryTabs').onclick = (e) => {
  let b = e.target.closest('[data-slot]');
  if (!b) return;
  inventorySlot = +b.dataset.slot;
  renderArsenal();
  sound('equip', 0.4);
};

function shopTab(which) {
  $('shopCoins').hidden = which !== 'coins';
  $('shopSkins').hidden = which !== 'skins';
  for (let b of $('shopTabs').querySelectorAll('button'))
    b.classList.toggle('active', b.dataset.shop === which);
}
$('shopTabs').onclick = (e) => {
  let b = e.target.closest('[data-shop]');
  if (!b) return;
  shopTab(b.dataset.shop);
  paintShop();
  sound('equip', 0.3);
};
$('coinBadge').addEventListener('click', () => {
  shopTab('coins');
});
const previousPaint = paintShop;
paintShop = function () {
  previousPaint();
  for (let [i, art] of [...$('premiumSkins').querySelectorAll('.skinart')].entries()) {
    let cn = document.createElement('canvas');
    art.replaceChildren(cn);
    renderPreview(cn, gunModel(classes[equipped].gun, skins[i].c), 0.2, -0.15, 2.1, 0.1, false);
  }
};
const previousGoBootPresentation = go;
go = function (p) {
  if (p === 'arsenal') inventorySlot = 1;
  previousGoBootPresentation(p);
  if (p === 'shop') paintShop();
};

function vsub(a, b) {
  return a.map((v, i) => v - b[i]);
}
function vadd(a, b) {
  return a.map((v, i) => v + b[i]);
}
function vmul(a, n) {
  return a.map((v) => v * n);
}
function vdot(a, b) {
  return a.reduce((v, x, i) => v + x * b[i], 0);
}
function vcross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function vnorm(a) {
  let l = Math.hypot(...a) || 1;
  return vmul(a, 1 / l);
}
function actorLocal(b, x, y, z) {
  let a = -b.yaw,
    c = Math.cos(a),
    s = Math.sin(a);
  return [b.x + x * c + z * s, b.y + y, b.z - x * s + z * c];
}
// Модуль character-rig.js встановлює рендер персонажів до початку гри.
function soldier(b) {}

let bodies = [],
  seenActors = new Map(),
  ownBody = null;
const links = [
  [0, 3],
  [0, 6],
  [1, 9],
  [1, 12],
  [3, 9],
  [6, 12],
  [3, 12],
  [6, 9],
  [0, 1],
  [1, 2],
  [1, 3],
  [3, 4],
  [4, 5],
  [1, 6],
  [6, 7],
  [7, 8],
  [0, 9],
  [9, 10],
  [10, 11],
  [0, 12],
  [12, 13],
  [13, 14],
  [3, 6],
  [9, 12]
];
function createBody(b) {
  let coords = [
      [0, 0.7, 0],
      [0, 1.19, 0],
      [0, 1.59, 0],
      [-0.36, 1.17, 0],
      [-0.45, 0.99, -0.16],
      [-0.44, 0.99, -0.39],
      [0.36, 1.17, 0],
      [0.45, 0.99, -0.16],
      [0.44, 0.99, -0.39],
      [-0.15, 0.61, 0],
      [-0.15, 0.33, 0],
      [-0.15, 0.13, -0.09],
      [0.15, 0.61, 0],
      [0.15, 0.33, 0],
      [0.15, 0.13, -0.09]
    ],
    impulse = [-Math.sin(b.yaw) * 0.025, 0.008, Math.cos(b.yaw) * 0.025];
  let points = coords.map((v, i) => {
    let p = actorLocal(b, ...v);
    return {
      p,
      old: vsub(p, vadd(impulse, [((i % 3) - 1) * 0.003, 0, 0])),
      r: i === 2 ? 0.2 : i === 1 ? 0.19 : 0.1
    };
  });
  return {
    points,
    links: links.map(([i, j]) => [i, j, Math.hypot(...vsub(points[i].p, points[j].p))]),
    team: b.team,
    zombie: b.zombie,
    role: b.role,
    age: 0,
    acc: 0,
    yaw: b.yaw,
    pitch: b.pitch || 0
  };
}
function terrainContact(q) {
  let [x, y, z] = q.p;
  let bx = Math.floor(x),
    bz = Math.floor(z),
    by = Math.floor(y - q.r);
  if (get(bx, by, bz)) {
    let surface = by + 1;
    for (let k = 0; k < 4 && get(bx, surface, bz); k++) surface++;
    q.p[1] = surface + q.r;
    q.old[0] += (q.p[0] - q.old[0]) * 0.58;
    q.old[2] += (q.p[2] - q.old[2]) * 0.58;
    q.old[1] = q.p[1];
  }
  if (q.p[1] < q.r + 1) {
    q.p[1] = q.r + 1;
    q.old[1] = q.p[1];
  }
}
function updateBodies(dt) {
  if (player?.dead && !ownBody) {
    ownBody = createBody({ ...player, role: equipped, own: true });
    ownBody.own = true;
    let f = [Math.sin(player.yaw), 0, -Math.cos(player.yaw)];
    for (let [i, q] of ownBody.points.entries()) {
      let k = i === 2 ? 0.034 : i === 1 ? 0.023 : 0.006;
      q.old = vadd(q.old, vmul(f, k));
    }
    bodies.push(ownBody);
  } else if (!player?.dead) ownBody = null;
  let now = new Set();
  for (let [i, b] of bots.entries()) {
    let key = b.id || b;
    now.add(key);
    let last = seenActors.get(key);
    if (b.dead && (!last || !last.dead)) {
      bodies.push(createBody(b));
      if (bodies.length > 20) bodies.shift();
    }
    seenActors.set(key, { dead: !!b.dead });
  }
  for (let k of seenActors.keys()) if (!now.has(k)) seenActors.delete(k);
  const step = 1 / 60;
  for (let body of bodies) {
    body.age += dt;
    if (body.age > 8) continue;
    body.acc = Math.min(0.1, (body.acc || 0) + dt);
    for (; body.acc >= step; body.acc -= step) {
      for (let q of body.points) {
        let p = q.p.slice(),
          velocity = vmul(vsub(q.p, q.old), 0.94);
        q.p = vadd(vadd(q.p, velocity), [0, -18 * step * step, 0]);
        q.old = p;
        terrainContact(q);
      }
      for (let k = 0; k < 9; k++) {
        for (let [i, j, len] of body.links) {
          let a = body.points[i],
            b = body.points[j],
            d = vsub(b.p, a.p),
            l = Math.hypot(...d) || 1,
            cor = vmul(d, ((l - len) / l) * 0.5);
          a.p = vadd(a.p, cor);
          b.p = vsub(b.p, cor);
        }
        for (let q of body.points) terrainContact(q);
      }
    }
  }
  bodies = bodies.filter((b) => b.age < 8);
}

