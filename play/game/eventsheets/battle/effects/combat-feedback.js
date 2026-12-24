// Візуальні та звукові реакції на бойові події.

'use strict';

const combatCombatFeedback = {
  marks: [],
  chips: [],
  kick: 0,
  roll: 0,
  damage: 0,
  bearing: 0,
  lastMag: null,
  match: null
};
const indicatorCombatFeedback = uiElement('div', 'directionHudIndicator');
indicatorCombatFeedback.id = 'directionCombatFeedback';
indicatorCombatFeedback.hidden = true;
indicatorCombatFeedback.innerHTML = '<i class="directionHudArrow"></i>';
hudBattleHudExtras.append(indicatorCombatFeedback);
const flashCombatFeedback = uiElement('div', 'ui-combatFeedback-flashCombatFeedback-div');
flashCombatFeedback.id = 'flashCombatFeedback';
hudBattleHudExtras.append(flashCombatFeedback);
function resetCombat() {
  combatCombatFeedback.marks = [];
  combatCombatFeedback.chips = [];
  combatCombatFeedback.kick = 0;
  combatCombatFeedback.roll = 0;
  combatCombatFeedback.damage = 0;
  combatCombatFeedback.lastMag = null;
  combatCombatFeedback.lastSlot = null;
  combatCombatFeedback.match = player;
  indicatorCombatFeedback.hidden = true;
}
const startCombatFeedback = start;
start = function () {
  startCombatFeedback();
  resetCombat();
};
const onlineStart = startOnline;
startOnline = function (m) {
  const result = onlineStart(m);
  resetCombat();
  return result;
};

function impactCombatFeedback(r, origin, d) {
  let normal = r.last.map((v, i) => v - [r.a, r.b, r.c][i]);
  if (Math.abs(normal[0]) + Math.abs(normal[1]) + Math.abs(normal[2]) !== 1) return;
  let p = origin.map((v, i) => v + d[i] * r.t);
  let cell = [r.a, r.b, r.c];
  let axis = normal.findIndex((v) => v !== 0);
  p[axis] = cell[axis] + (normal[axis] > 0 ? 1 : 0) + normal[axis] * 0.006;
  for (let j = 0; j < 3; j++) if (j !== axis) p[j] = clamp(p[j], cell[j] + 0.055, cell[j] + 0.945);
  combatCombatFeedback.marks.push({ p, n: normal, cell, life: 18 });
  if (combatCombatFeedback.marks.length > 72) combatCombatFeedback.marks.shift();
  let col = palette[get(...cell)] || [0.5, 0.5, 0.5];
  for (let i = 0; i < 5; i++) {
    let vel = normal.map((v) => v * rand(0.7, 2.3));
    combatCombatFeedback.chips.push({
      p: p.slice(),
      v: [vel[0] + rand(-1, 1), vel[1] + rand(0.2, 2.5), vel[2] + rand(-1, 1)],
      life: rand(0.45, 1.1),
      size: rand(0.025, 0.065),
      col
    });
  }
  if (combatCombatFeedback.chips.length > 100)
    combatCombatFeedback.chips.splice(0, combatCombatFeedback.chips.length - 100);
}
const fireCombatFeedback = fire;
fire = function () {
  if (!player || player.dead || slot > 2 || cool > 0 || reload > 0 || mag[slot - 1] <= 0)
    return fireCombatFeedback();
  let d = dir(player.yaw, player.pitch),
    origin = [player.x, player.y + 1.55, player.z],
    r = ray(...origin, ...d, 65),
    before = mag[slot - 1];
  fireCombatFeedback();
  if (mag[slot - 1] >= before) return;
  combatCombatFeedback.kick = Math.min(1, combatCombatFeedback.kick + 0.52);
  let t = tracers[tracers.length - 1];
  if (
    !studioRangeSession &&
    r.a !== undefined &&
    t &&
    get(r.a, r.b, r.c) &&
    Math.hypot(t.a - origin[0], t.b - origin[1], t.c - origin[2]) >= r.t - 0.13
  )
    impactCombatFeedback(r, origin, d);
};
registerDamageLayer(
  'combat-feedback',
  (hurtCombatFeedback) =>
    function (e, d, a) {
      if (e === player && !e.dead && a && a !== player && d > 0) {
        combatCombatFeedback.damage = 0.8;
        combatCombatFeedback.bearing = Math.atan2(a.x - player.x, -(a.z - player.z));
      }
      return hurtCombatFeedback(e, d, a);
    }
);
// Спільний візуальний крок уламків: зберігаємо порядок колізій X,Y,Z
// і перевірку існування блока, але не створюємо масиви координат на кожній осі.
function tickImpactEffects(marks, chips, dt) {
  let live = 0;
  for (const a of marks) {
    a.life -= dt;
    if (a.life > 0 && get(a.cell[0], a.cell[1], a.cell[2])) marks[live++] = a;
  }
  marks.length = live;
  live = 0;
  for (const a of chips) {
    a.life -= dt;
    a.v[1] -= dt * 8;
    const p = a.p, v = a.v;
    for (let i = 0; i < 3; i++) {
      const q = p[i] + v[i] * dt;
      if (get(Math.floor(i === 0 ? q : p[0]),
              Math.floor(i === 1 ? q : p[1]),
              Math.floor(i === 2 ? q : p[2]))) v[i] *= -0.32;
      else p[i] = q;
    }
    if (a.life > 0) chips[live++] = a;
  }
  chips.length = live;
}
const updCombatFeedback = update;
update = function (dt) {
  updCombatFeedback(dt);
  if (!player) return;
  if (combatCombatFeedback.match !== player) resetCombat();
  let current = slot <= 2 ? mag[slot - 1] : null;
  if (
    netActive &&
    combatCombatFeedback.lastSlot === slot &&
    current !== null &&
    combatCombatFeedback.lastMag !== null &&
    current < combatCombatFeedback.lastMag
  )
    combatCombatFeedback.kick = Math.min(1, combatCombatFeedback.kick + 0.5);
  if (combatCombatFeedback.lastSlot !== slot) combatCombatFeedback.kick = 0;
  combatCombatFeedback.lastSlot = slot;
  combatCombatFeedback.lastMag = current;
  combatCombatFeedback.kick = Math.max(0, combatCombatFeedback.kick - dt * 5.5);
  let target =
    reload > 0 && slot <= 2 ? Math.sin(clamp(reload / (slot === 1 ? 1.65 : 1.1), 0, 1) * Math.PI) * 0.43 : 0;
  combatCombatFeedback.roll += (target - combatCombatFeedback.roll) * Math.min(1, dt * 12);
  combatCombatFeedback.damage = Math.max(0, combatCombatFeedback.damage - dt);
  indicatorCombatFeedback.hidden = player.dead || combatCombatFeedback.damage <= 0;
  indicatorCombatFeedback.style.transform = `translate(-50%,-50%) rotate(${combatCombatFeedback.bearing - player.yaw}rad)`;
  indicatorCombatFeedback.style.opacity = String(Math.min(1, combatCombatFeedback.damage * 3));
  flashCombatFeedback.style.opacity =
    cfg.quality === 0 || player.dead ? '0' : String(combatCombatFeedback.kick * 0.12);
  tickImpactEffects(combatCombatFeedback.marks, combatCombatFeedback.chips, dt);
};
const uploadCombatFeedback = upload;
upload = function (m) {
  if (m === dynamic && state !== 'menu' && cfg.quality > 0) {
    for (let a of combatCombatFeedback.marks) {
      let [x, y, z] = a.p,
        n = a.n,
        s = 0.042,
        axis = n.findIndex((v) => v !== 0),
        u = [0, 0, 0],
        v = [0, 0, 0];
      u[(axis + 1) % 3] = s;
      v[(axis + 2) % 3] = s;
      emitWorldProp(m, a.p, [s * 2, s * 2, 1], [.12, .105, .09], "worldFXPanel95", [u.map(x => x / s), v.map(x => x / s), n]);
    }
    for (let a of combatCombatFeedback.chips) placeWorldProp(m, ...a.p, a.size, a.size, a.size, a.col, "worldFragment94");
  }
  if (m === view && player && !player.dead && slot <= 2) {
    let a = m.data,
      pivot = [aim ? 0 : 0.34, -0.34, -0.86],
      roll = combatCombatFeedback.roll,
      tilt = combatCombatFeedback.kick * 0.035,
      co = Math.cos(roll),
      si = Math.sin(roll),
      ct = Math.cos(tilt),
      st = Math.sin(tilt);
    for (let i = 0; i < a.length; i += 9) {
      let x = a[i] - pivot[0],
        y = a[i + 1] - pivot[1],
        z = a[i + 2] - pivot[2];
      let xx = x * co - y * si,
        yy = x * si + y * co;
      a[i] = xx + pivot[0];
      a[i + 1] = yy * ct - z * st + pivot[1];
      a[i + 2] = yy * st + z * ct + pivot[2];
      x = a[i + 3];
      y = a[i + 4];
      z = a[i + 5];
      a[i + 3] = x * co - y * si;
      yy = x * si + y * co;
      a[i + 4] = yy * ct - z * st;
      a[i + 5] = yy * st + z * ct;
    }
  }
  return uploadCombatFeedback(m);
};

