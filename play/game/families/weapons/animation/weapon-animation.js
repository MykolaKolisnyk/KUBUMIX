// Анімація перезарядження, механізмів зброї та рух від першої особи.

'use strict';

// Анімації перезаряджання.

function reloadDurationSeconds(type, empty = false) {
  return Math.max(
    0.85,
    ((String(type).startsWith('PX') || String(type) === String(type).toUpperCase() || String(type).startsWith('px') ? getWeaponDefinition(type)?.reloadBase : undefined) || 2.0) * 0.82 +
      (empty ? 0.18 : 0)
  );
}
let netReloadDuration = 0,
  cycleReloadAnimation = null;
const easeReloadAnimation = (x) => {
  x = clamp(x, 0, 1);
  return clamp(x * x * x * (x * (x * 6 - 15) + 10), 0, 1);
};
function reloadVisualPose(t, type) {
  // Локальні криві Blender використовують нормалізований час. Ігровий годинник, обмеження набоїв і серверна тривалість перезаряджання незмінні.
  return sampleReloadClip(t,type);
}
function reloadPose() {
  if (!player || player.dead || slot > 2 || !Number.isFinite(reload) || reload <= 0)
    return { t: 0, dip: 0, pull: 0, hand: 0, fore: 0, active: false };
  let type = slot === 1 ? classDef.gun : ownedEquipmentState.side,
    total =
      netActive && netReloadDuration > 0
        ? netReloadDuration
        : localReload(type, mag[slot - 1] === 0);
  return reloadVisualPose(1 - reload / total, type);
}
// Фаза видимих GLB деталей: старий предмет і новий предмет — різні
// косметичні появи; між ними у видимій збірці нічого немає.
const MAGAZINE_RELEASE_PHASE = 0.35, MAGAZINE_RETURN_PHASE = 0.435, MAGAZINE_SEATED_PHASE = 0.565;
function reloadMagazinePhase(r) {
  if (!r?.active) return 'held';
  const clip = reloadClipName(r.type);
  if (clip === 'pump' || clip === 'revolver') return 'fixed';
  if (r.t < MAGAZINE_RELEASE_PHASE) return 'old';
  if (r.t < MAGAZINE_RETURN_PHASE) return 'away';
  return 'new';
}
function reloadMagazineDrop(r) {
  const phase = reloadMagazinePhase(r);
  if (phase === 'old' || phase === 'fixed') return r.drop ?? 0;
  if (phase === 'away') {
    const t = clamp((r.t - MAGAZINE_RELEASE_PHASE) / (MAGAZINE_RETURN_PHASE - MAGAZINE_RELEASE_PHASE), 0, 1);
    return 1 + .6 * easeReloadAnimation(t);
  }
  if (phase === 'new') {
    const t = clamp((r.t - MAGAZINE_RETURN_PHASE) / (MAGAZINE_SEATED_PHASE - MAGAZINE_RETURN_PHASE), 0, 1);
    return 1.6 * (1 - easeReloadAnimation(t));
  }
  return 0;
}
function visibleReloadPart(part, r) {
  return part !== 'mag' || reloadMagazinePhase(r) !== 'away';
}
function partOffset(part, r) {
  if (!r.active) return [0, 0, 0];
  if (part === 'mag') {
    let drop = reloadMagazineDrop(r);
    const profile = weaponReloadVisual(r.type);
    // M60 — старий службовий ідентифікатор; збережено резервну поведінку.
    const offset = profile?.magazineOffset || (r.type === 'M60' ? [-0.13, -0.55, -0.19] : [-0.08, -0.79, -0.15]);
    return [offset[0] * drop, offset[1] * drop, offset[2] * drop];
  }
  if (part === 'fore') return [-0.29 * r.fore, 0, 0];
  if (part === 'slide') return [-0.26 * r.fore, 0, 0];
  if (part === 'charge') return [-0.24 * r.fore, 0, 0];
  if (part === 'cylinder') return [0, -0.1 * r.pull, -0.43 * r.pull];
  return [0, 0, 0];
}

function shotPartMotion(age) {
  const a = Number.isFinite(age) ? age : Infinity;
  const pulse = (start, duration) =>
    a > start && a < start + duration ? Math.sin((Math.PI * (a - start)) / duration) : 0;
  return { slide: pulse(0, 95), pump: pulse(95, 340), bolt: pulse(50, 300) };
}
function visualPartOffset(part, r, motion, type) {
  const d = partOffset(part, r || { active: false });
  if (part === 'boltWeaponFinishes') d[0] -= Math.max(r?.fore || 0, r?.active ? 0 : motion?.bolt || 0) * 0.27;
  if (!r?.active) {
    if (part === 'slide') d[0] = Math.min(d[0], -(motion?.slide || 0) * 0.15);
    if (part === 'fore' && weaponPumpMotion(type)) d[0] = Math.min(d[0], -(motion?.pump || 0) * 0.22);
  }
  return d;
}
const reloadTargets = new WeakMap(),
  reloadPortCache = new WeakMap();
function reloadTargetsFor(model) {
  let result = reloadTargets.get(model);
  if (result) return result;
  const largest = (parts) => parts.reduce((a, b) => (!a || b.w * b.h * b.d > a.w * a.h * a.d ? b : a), null);
  const valid = (g) =>
    !g.sightSprintEffect &&
    !String(g.shape || '').startsWith('paint') &&
    g.w > 0.02 &&
    g.h > 0.02 &&
    g.d > 0.02;
  const envelope = (parts) => {
    if (!parts.length) return null;
    const lo = ['x', 'y', 'z'].map((k) => Math.min(...parts.map((g) => g[k]))),
      hi = ['x', 'y', 'z'].map((k, i) => Math.max(...parts.map((g) => g[k] + g[['w', 'h', 'd'][i]])));
    return {
      x: lo[0],
      y: lo[1],
      z: lo[2],
      w: hi[0] - lo[0],
      h: hi[1] - lo[1],
      d: hi[2] - lo[2],
      motionPart: parts[0].motionPart
    };
  };
  result = {
    feed: envelope(model.filter((g) => valid(g) && (g.motionPart === 'mag' || g.motionPart === 'cylinder'))),
    fore:
      model.find((g) => g.contactRole203 === 'support' && g.motionPart === 'fore') ||
      largest(model.filter((g) => valid(g) && g.motionPart === 'fore')),
    top: largest(
      model.filter((g) => valid(g) && (g.motionPart === 'slide' || g.motionPart === 'boltWeaponFinishes' || g.motionPart === 'charge'))
    )
  };
  reloadTargets.set(model, result);
  return result;
}

function reloadPartAngle(part, r) {
  if (!r?.active || !['mag', 'cylinder'].includes(part)) return 0;
  const amount = reloadMagazineDrop(r);
  return part === 'cylinder' ? -0.2 * r.pull : (weaponReloadVisual(r.type)?.magazineAngle ?? 0.23) * amount;
}
function animatedPartPoint(model, part, point, r, motion, type) {
  const d = visualPartOffset(part, r, motion, type),
    angle = reloadPartAngle(part, r),
    feed = angle ? reloadTargetsFor(model).feed : null;
  if (!feed) return point.map((v, i) => v + d[i]);
  const pivot = [feed.x + feed.w * 0.5, feed.y + feed.h * 0.5, feed.z + feed.d * 0.5],
    x = point[0] - pivot[0],
    y = point[1] - pivot[1],
    co = Math.cos(angle),
    si = Math.sin(angle);
  return [pivot[0] + x * co - y * si + d[0], pivot[1] + x * si + y * co + d[1], point[2] + d[2]];
}
function reloadPartAxes(A, angle) {
  if (!angle) return A;
  const co = Math.cos(angle),
    si = Math.sin(angle);
  return [vadd(vmul(A[0], co), vmul(A[1], si)), vadd(vmul(A[1], co), vmul(A[0], -si)), A[2]];
}
function reloadHand(model, r, normal) {
  if (!r?.active) return normal;
  const { feed, fore, top } = reloadTargetsFor(model),
    pump = weaponPumpMotion(r.type);
  // Контакт долоні визначає видима поверхня конкретної GLB-деталі,
  // а не фіксований лівий бік для всіх моделей. Для центральної
  // деталі використовуємо бік опорної долоні у звичайній позі.
  const faceZ = m => m.z >= 0 ? m.z + m.d : m.z + m.d <= 0 ? m.z :
    normal[2] > m.z + m.d * .5 ? m.z + m.d : m.z;
  const contact = (m, x = 0.5, y = 0.5) =>
    animatedPartPoint(model, m.motionPart, [m.x + m.w * x, m.y + m.h * y, faceZ(m)], r, null, r.type);
  let target = feed ? contact(feed, weaponReloadVisual(r.type)?.magazineContactX ?? 0.5, 0.52) : normal.slice();
  if (pump) {
    let port = reloadPortCache.get(model);
    if (!port) {
      const handle = firearmHandle(model),
        receiver = model
          .filter(
            (g) =>
              !g.motionPart &&
              !g.sightSprintEffect &&
              g.w > 0.26 &&
              g.h > 0.12 &&
              g.d > 0.12 &&
              g.x < normal[0] &&
              g.x + g.w > (handle?.x || -0.35)
          )
          .sort((a, b) => b.w * b.h * b.d - a.w * a.h * a.d)[0];
      port = receiver
        ? [
            clamp((handle?.x || -0.35) + 0.35, receiver.x + 0.05, receiver.x + receiver.w - 0.04),
            receiver.y + 0.015,
            receiver.z
          ]
        : [normal[0] - 0.32, normal[1], normal[2]];
      reloadPortCache.set(model, port);
    }
    const d = visualPartOffset('fore', r, null, r.type),
      pumpPoint = normal.map((x, i) => x + d[i]);
    const q = r.chamber ?? 0;
    const feedPoint = [port[0] - .08 * r.drop, port[1] - .47 * r.drop, port[2] - .12 * r.drop];
    target = feedPoint.map((x, i) => x + (pumpPoint[i] - x) * q);
  } else if (!weaponReloadVisual(r.type)?.skipTopContact && top) {
    // Опорна рука охоплює задню частину затвора або фактичну рукоятку.
    const point = contact(top, top.motionPart === 'slide' ? 0.2 : 0.5, 0.66),
      q = r.chamber ?? 0;
    target = target.map((x, i) => x + (point[i] - x) * q);
  }
  return normal.map((x, i) => x + (target[i] - x) * r.hand);
}
function animatedSupportContact(model, type, r, normal, motion) {
  if (r?.active) return reloadHand(model, r, normal);
  if (weaponPumpMotion(type)) {
    const d = visualPartOffset('fore', null, motion, type);
    return normal.map((x, i) => x + d[i]);
  }
  return normal;
}
const barReloadAnimation = uiElement('div', 'ui-reloadAnimation-barReloadAnimation-div');
barReloadAnimation.id = 'reloadReloadAnimation';
barReloadAnimation.hidden = true;
barReloadAnimation.innerHTML =
  '<span class="reloadHudLabel">RELOADING</span><i class="reloadHudProgress"></i>';
barReloadAnimation.setAttribute('role', 'progressbar');
barReloadAnimation.setAttribute('aria-valuemin', '0');
barReloadAnimation.setAttribute('aria-valuemax', '100');
document.getElementById('hud').append(barReloadAnimation);
const hudReloadAnimation = updateHUD;
updateHUD = function () {
  hudReloadAnimation();
  let r = reloadPose();
  barReloadAnimation.hidden = !r.active;
  if (!r.active) {
    cycleReloadAnimation = null;
    return;
  }
  aim = false;
  let pct = Math.round(r.t * 100);
  barReloadAnimation.setAttribute('aria-valuenow', String(pct));
  barReloadAnimation.lastElementChild.style.transform = `scaleX(${r.t})`;
  if (!cycleReloadAnimation || cycleReloadAnimation.type !== r.type || r.t + 0.12 < cycleReloadAnimation.t)
    cycleReloadAnimation = { type: r.type, t: 0 };
  cycleReloadAnimation.t = r.t;
};

// Рух рук і зброї від першої особи.

const motionViewmodelMotion = {
  actor: null,
  spawn: null,
  vy: 0,
  handY: 0,
  handX: 0,
  handZ: 0,
  tilt: 0,
  landing: 0,
  ground: true,
  swimming: false,
  swimBlend: 0,
  sprint: 0,
  breath: 0,
  wall: 0,
  wallSide: 0
};

function weaponClearance(p, reach, trace) {
  const d = dir(p.yaw, p.pitch || 0),
    y = p.y + eyeHeight(p);
  const hit = trace(p.x, y, p.z, ...d, reach),
    near = clamp(hit.t ?? reach, 0, reach);
  const soft = Math.min(reach, 0.65);
  return {
    amount: clamp((soft - near) / Math.max(0.1, soft - 0.1), 0, 1),
    side: 0,
    distance: near,
    blocked: near < 0.1
  };
}
function weaponReach(s) {
  return s === 1 ? 1.42 : s === 2 ? 0.95 : 1.05;
}
function weaponWall(p, reach = 1.45) {
  return weaponClearance(p, reach, ray);
}
function weaponBlocked(p, s) {
  return !!p && s <= 2 && s >= 1 && weaponWall(p, weaponReach(s)).blocked;
}

function landingCamera(eye) {
  const m = motionViewmodelMotion;
  if (!player || player.dead || !['play', 'chat'].includes(state) ||
      m.actor !== player || m.spawn !== player.spawn || !m.landing) return eye;
  const crouch = Math.max(0, Math.min(1, player.crouchAmount || 0));
  const depth = m.landing * (1 - crouch * 0.85) * 0.75;
  return [eye[0], eye[1] - depth, eye[2]];
}

const updateViewmodelMotion = update;
update = function (dt) {
  updateViewmodelMotion(dt);
  let p = player,
    m = motionViewmodelMotion;
  if (!p || p.dead || m.actor !== p || m.spawn !== p.spawn) {
    Object.assign(m, {
      actor: p,
      spawn: p?.spawn,
      vy: 0,
      handY: 0,
      handX: 0,
      handZ: 0,
      tilt: 0,
      pitch: 0,
      landing: 0,
      landPeak541: 0,
      landAge541: 0,
      landingSequence: p?.landingSequence,
      ground: true,
      swimming: false,
      swimBlend: 0,
      sprint: 0,
      breath: 0,
      crouch: 0,
      air: 0,
      wall: 0,
      wallSide: 0
    });
    return;
  }
  const vy = p.vy || 0,
    crouch = clamp(p.crouchAmount || 0, 0, 1),
    ground = collides(p.x, p.y - 0.09, p.z, 0.29, 1.72 - 0.45 * crouch) && vy < 0.8,
    smooth = (a, b, k) => a + (b - a) * (1 - Math.exp(-dt * k));
  const swimming=movementWaterAmount(p,1.72-.45*crouch,
    (x,y,z)=>resolvedBlockId(get(Math.floor(x),Math.floor(y),Math.floor(z))))>=2/3;
  m.swimBlend=smooth(m.swimBlend||0,swimming?1:0,9);
  const impact = p.landingSequence !== undefined && p.landingSequence !== m.landingSequence;
  if (ground && !swimming && !m.swimming && (impact || !m.ground))
    startLandingAnimation(m, impact ? p.landingSpeed541 : -m.vy);
  m.landingSequence = p.landingSequence;
  m.landing = advanceLandingAnimation(m, dt);
  m.air = smooth(m.air || 0, ground || swimming ? 0 : 1, 12);
  m.crouch = smooth(m.crouch || 0, crouch, 10);
  const walk = firstPersonMotionState.walk,
    phase = firstPersonMotionState.phase,
    dx = firstPersonMotionState.dx || 0,
    dz = firstPersonMotionState.dz ?? -1,
    look = clamp((-p.pitch - 0.55) / 0.85, 0, 1);
  const vertical = ground ? 0 : clamp(-vy * 0.025, -0.2, 0.32)*(1-.72*m.swimBlend),
    // Під водою повільніше погойдування зі спільним положенням моделі й рук.
    step = Math.sin(phase * 2) * 0.016 * walk * (1 - 0.65 * m.crouch) * (1 - m.air) * (1-.4*m.swimBlend);
  // Спокійне спільне дихання без незалежного крену зброї.
  const breathPhase = performance.now() * 0.0022;
  m.breath =
    (Math.sin(breathPhase) + 0.16 * Math.sin(breathPhase * 2)) *
    0.022 *
    (1 - 0.55 * walk) *
    (1 - 0.35 * m.air);
  m.handY = smooth(m.handY, vertical + step - m.landing * 0.6 - 0.13 * look - 0.048 * m.crouch + m.breath, 10);
  m.handX = smooth(m.handX, -dx * 0.045 * walk + Math.cos(phase) * 0.013 * walk * (1 - m.air), 10);
  m.handZ = smooth(m.handZ, -dz * 0.055 * walk + 0.06 * look + 0.035 * m.crouch, 9);
  m.tilt = smooth(m.tilt, 0, 14);
  m.pitch = smooth(m.pitch, (ground ? 0 : clamp(-vy * 0.014, -0.1, 0.15)*(1-.72*m.swimBlend)) - m.landing * 0.35, 10);
  const wall = weaponWall(p, weaponReach(slot));
  m.wall = smooth(m.wall || 0, wall.amount, wall.amount > m.wall ? 22 : 24);
  m.wallSide = smooth(m.wallSide || 0, wall.side, 12);
  const tactical = !swimming && firstPersonMotionState.speed > 1.35 && isLocalPlayerSprinting() && reload <= 0 && crouch < 0.05 && (slot <= 2 || p.sprint104);
  m.sprint = smooth(m.sprint || 0, Number(tactical), tactical ? 12 : 13);
  m.ground = ground;
  m.swimming = swimming;
  m.vy = vy;
};


const navNames = {
  servers: 'Play',
  lobby: 'Profile',
  arsenal: 'Inventory',
  shop: 'Shop',
  stats: 'Stats',
  options: 'Settings',

  upgrade: 'Workshop'
};
for (let btn of $('mainNav').querySelectorAll('button[data-page]')) {
  let name = navNames[btn.dataset.page];
  if (name) {
    let span = btn.querySelector('span');
    if (span) span.textContent = name;
    btn.title = name;
    btn.setAttribute('aria-label', name);
  }
}
