// Ефекти заражених та реакція персонажів на влучання.

'use strict';

const updateHudBeforeInfectionEffects = updateHUD;
updateHUD = function () {
  let r = updateHudBeforeInfectionEffects();
  if (!player) return r;
  const live = ['play', 'chat'].includes(state);
  if (live && modeIndex === 5 && player.zombie) {
    setHudText($('weapon'), labelGameModes('INFECTED HANDS', 'РУКИ ЗОМБІ'));
    setHudText($('mag'), '∞');
    setHudText($('reserve'), '');
    setHudText($('action'), labelGameModes('LMB: ATTACK / BREAK', 'ЛКМ: УДАР / ЛАМАТИ'));
    $('hpbar').style.width = Math.min(100, (100 * player.hp) / Math.max(3000, player.maxHp || 3000)) + '%';
  }
  return r;
};

const hitOverlay = uiElement('div', 'ui-sectorControl-hitOverlay-div');
hitOverlay.id = 'hitOverlay';
hitOverlay.innerHTML = '<div class="hitArrow"></div>';
document.body.append(hitOverlay);
const infectOverlay = uiElement('div', 'ui-sectorControl-infectOverlay-div');
infectOverlay.id = 'infectOverlay';
infectOverlay.innerHTML = '<strong class="ui-sectorControl-strong"></strong>';
document.body.append(infectOverlay);
let hitAt = -1e6,
  hitAngle = 0,
  hitKnown = false,
  beatAt = -1e6,
  zAttack = -1e6,
  zBreath = -1e6;
function pulseSound(kind) {
  if (!cfg.volume || !audio || !master) return;
  try {
    let t = audio.currentTime;
    for (let [delay, len, f1, f2, amp] of kind === 'beat'
      ? [
          [0, 0.16, 68, 34, 0.22],
          [0.19, 0.12, 59, 31, 0.15]
        ]
      : [[0, 0.38, 95, 36, 0.14]]) {
      let o = audio.createOscillator(),
        g = audio.createGain();
      o.type = kind === 'beat' ? 'sine' : 'triangle';
      o.frequency.setValueAtTime(f1, t + delay);
      o.frequency.exponentialRampToValueAtTime(f2, t + delay + len);
      g.gain.setValueAtTime(amp, t + delay);
      g.gain.exponentialRampToValueAtTime(0.001, t + delay + len);
      o.connect(g);
      g.connect(master);
      o.start(t + delay);
      o.stop(t + delay + len);
    }
  } catch {}
}
function gotHit(a) {
  hitAt = performance.now();
  hitKnown = !!a && Number.isFinite(a.x) && Number.isFinite(a.z);
  if (hitKnown) hitAngle = Math.atan2(a.x - player.x, player.z - a.z);
}
registerDamageLayer(
  'sector-control',
  (damageSectorControl) =>
    function (e, d, a) {
      if (!e || e.dead) return;
      let hp = e.hp,
        armor = e.armor,
        r = damageSectorControl(e, d, a);
      if (e === player && (e.hp < hp || e.armor < armor)) gotHit(a);
      return r;
    }
);
const eventSectorControl = netEvent;
netEvent = function (e) {
  if (e.type === 'hit' && e.target === myId && player) gotHit(findRemoteActor(e.source));
  return eventSectorControl(e);
};
const transformSectorControl = infectedGameModes;
infectedGameModes = function (e, source = null) {
  if (e.zombie) return;
  transformSectorControl(e, source);
  e.shot = 0.35;
  if (e === player) {
    zAttack = -1e6;
    mag = [0, 0];
    reserve = [0, 0];
    selectedSpecialAmmo = 0;
    throwAction = null;
    mouse = [false, false];
    keys = {};
    zBreath = performance.now();
  }
};
const attackSectorControl = fire;
fire = function () {
  if (!(modeIndex === 5 && player?.zombie && !netActive)) {
    if (weaponBlocked(player, slot)) return;
    return attackSectorControl();
  }
  if (player.dead || cool > 0) return;
  cool = meleeRules(4, true).cool;
  zAttack = performance.now();
  player.safeUntil = 0;
  sound('knife', 0.55, 'HANDS');
  const p = player,
    eye = p.y + eyeHeight(p),
    d = dir(p.yaw, p.pitch),
    r = ray(p.x, eye, p.z, ...d, meleeRules(4, true).range),
    hit = firstHit(
      bots.filter((b) => !b.zombie && !b.dead),
      [p.x, eye, p.z],
      d,
      r.t,
      p.team
    );
  if (hit) {
    hurt(hit.e, 1, p);
    sound('knifeHit123', 0.7);
    return;
  }
  if (r.a === undefined || r.b <= 0 || !inside(r.a, r.b, r.c)) return;
  const t = get(r.a, r.b, r.c);
  if (!canDamageTerrainAt(r.a, r.b, r.c, t)) return;
  const k = idx(r.a, r.b, r.c),
    hp = (voxelDamage.get(k) || 0) + digDamage(4, t, 'bx01', true);
  if (hp >= blockHP(t)) {
    set(r.a, r.b, r.c, 0);
    dirty = true;
    terrainBreakFx(r.a, r.b, r.c, t);
    sound('break122', 0.8, impactMaterial(t, r.b));
  } else {
    voxelDamage.set(k, hp);
    const start = [p.x, eye, p.z];
    meleeBlockChips(
      start,
      start.map((v, i) => v + d[i] * r.t),
      t,
      r.b
    );
    sound('blockHit137', 0.6, impactMaterial(t, r.b));
  }
};

window.addEventListener(
  'keydown',
  (e) => {
    if (
      modeIndex === 5 &&
      player?.zombie &&
      state === 'play' &&
      [
        'KeyQ',
        'KeyG',
        'KeyR',
        'Digit1',
        'Digit2',
        'Digit3',
        'Digit4',
        'Digit5',
        'Digit6',
        'Digit7',
        'Digit8'
      ].includes(e.code)
    ) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },
  true
);
function zombieFirstPersonPose(side, age, phase, walk, motion, now) {
  const t = clamp(age / 190, 0, 1),
    strike = Math.sin(Math.PI * t) ** 2;
  const beat = Math.sin(phase + side * 0.65) * walk * (1 - strike),
    breath = Math.sin(now * 0.00215) * 0.009;
  const rear = [
    side * 0.43 + (motion.handX || 0) * 0.42,
    -0.68 + (motion.handY || 0) * 0.45 + breath,
    -0.12 + (motion.handZ || 0) * 0.35
  ];
  const angle = 0.3 + 0.54 * strike + 0.032 * beat,
    heading = side * 0.075;
  const direction = [
    Math.sin(heading) * Math.cos(angle),
    Math.sin(angle),
    -Math.cos(heading) * Math.cos(angle)
  ];
  const hand = vadd(rear, vmul(direction, 0.89));
  return { rear, hand };
}
function drawZombie(actor = player, observedMotion = null) {
  if (!actor || actor.dead) return;
  beginGameView(.18);
  const now = performance.now(),
    style = zombieArmStyle(actor);
  for (const side of [-1, 1]) {
    const pose = zombieFirstPersonPose(
      side,
      now - (observedMotion ? Math.max(actor.zSwing ?? -Infinity, actor.digSwing ?? -Infinity) : zAttack),
      observedMotion?.phase ?? firstPersonMotionState.phase,
      observedMotion?.blend ?? firstPersonMotionState.walk,
      observedMotion ? {} : motionViewmodelMotion,
      now
    );
    // Руки зараженого завжди беруть форму з infected-arm.glb, а не
    // зі звичайного рукава солдата. Залишаємо масштаб камери і позу атаки.
    const fit = { ...firstPersonArmFit(pose.hand, 0.092, 0.83), infectedView: true },
      width = fit.width;
    continuousVoxelArm(
      pose.rear,
      null,
      pose.hand,
      [1, 0, 0],
      width,
      style.shirt,
      style.skin,
      (...args) => emitMeshPrimitives(view.data, ...args),
      true,
      fit
    );
  }
  upload(view);
  draw(view);
}
const cameraSectorControl = drawWorld;
drawWorld = function (eye, yaw, pitch, zoom, roll = 0) {
  let age = performance.now() - hitAt,
    shake = state === 'play' && age < 230 ? Math.exp(-age / 72) * Math.sin(age * 0.076) * 0.013 : 0;
  return cameraSectorControl(eye, yaw + shake * 0.5, pitch + shake, zoom, roll + shake * 0.7);
};
const fxFrame = frame;
frame = function (now) {
  fxFrame(now);
  let live = player && !player.dead && ['play', 'chat'].includes(state),
    z = live && modeIndex === 5 && player.zombie,
    low = live && player.hp / (z ? Math.max(3000, player.maxHp || 3000) : classDef.hp) < 0.25;
  let hit = live ? Math.max(0, 1 - (now - hitAt) / 580) : 0;
  hitOverlay.style.opacity = String(
    Math.max(hit * 0.86, low ? 0.16 + 0.14 * (0.5 + 0.5 * Math.sin(now * 0.009)) : 0)
  );
  hitOverlay.firstElementChild.style.visibility = hit && hitKnown ? 'visible' : 'hidden';
  hitOverlay.firstElementChild.style.transform = `translate(-50%,-50%) rotate(${hitAngle - (player?.yaw || 0)}rad)`;
  infectOverlay.style.opacity = '0';
  if (low && now - beatAt > 720) {
    beatAt = now;
    pulseSound('beat');
  }
  if (z && now - zBreath > 3500) {
    zBreath = now;
    zBreath = performance.now();
  }
};
const menuSectorControl = menu;
menu = function () {
  hitAt = zAttack = -1e6;
  return menuSectorControl();
};

iconCache.clear();
meshPreviewCache.clear();
