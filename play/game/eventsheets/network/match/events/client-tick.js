// Формування пакетів введення, idle та крок мережевої симуляції.

'use strict';

// Пакети введення та крок клієнтської мережевої симуляції.

// Формування пакетів введення та idle-пакетів.

function inputPacket(idle = false) {
  const combat = !idle && isCombatInputFocused();
  const blocked = combat && weaponBlocked(player, slot);
  const { swimFast, ...motion } = localMotionControls(idle);
  return {
    type: 'input',
    ...(typeof netServer !== 'undefined' && netServer?.autoReload270 === 1
      ? { autoReload: cfg.autoReload !== false }
      : {}),
    ...motion,
    run: !!motion.run || (supportsWaterSwim && !!swimFast),
    ...(supportsWaterSwim ? {swim: !!motion.jump && !idle} : {}),
    yaw: player.yaw,
    pitch: player.pitch,
    slot,
    inputBlocked: blocked,
    fire:
      combat &&
      slot !== 3 &&
      !!mouse[0] &&
      !blocked &&
      !(isLocalPlayerSprinting() && (slot === 1 || slot === 2 || slot === 8)),
    alt: combat && aimAllowed() && !blocked,
    reload: combat && reloadRequested
  };
}
function sendIdle() {
  if (netActive && player) send(inputPacket(true));
}

// Крок мережевої симуляції.

function effects(dt) {
  recoil = Math.max(0, recoil - dt * 0.65);
  damageFlash = Math.max(0, damageFlash - dt);
  tickBattleNotices();
  tickCombatFeed(dt);
  tickCombatParticles(dt);
  let k = 1 - Math.exp(-dt * clamp(600 / remoteInterval, 9, 22));
  for (let b of bots) {
    if (netActive && typeof tracks !== 'undefined' && tracks.has(b.id) && !b.dead) continue;
    if (Number.isFinite(b.tpitch)) b.pitch += (b.tpitch - b.pitch) * k;
    if (Number.isFinite(b.tyaw)) b.yaw += Math.atan2(Math.sin(b.tyaw - b.yaw), Math.cos(b.tyaw - b.yaw)) * k;
    b.moving = hypot(b.tx - b.x, b.tz - b.z) > 0.025;
    if (b.moving) b.phase += dt * 11;
    b.x += (b.tx - b.x) * k;
    b.y += (b.ty - b.y) * k;
    b.z += (b.tz - b.z) * k;
  }
}
function updateOnline(dt) {
  if (!player) return;
  tickCollection(dt);
  if (!onlineWarmup()) matchElapsed += dt;
  cool = Math.max(0, cool - dt);
  effects(dt);
  const focused = isMovementInputFocused();
  aim = focused && aimAllowed();
  let moving = focused && (keys.KeyW || keys.KeyS || keys.KeyA || keys.KeyD);
  if (!player.dead)
    footsteps(
      dt,
      moving,
      focused && (keys.ShiftLeft || keys.ShiftRight) && !aim && !(player.crouchAmount > 0.05),
      player
    );
  updateHUD();
}
function idleOnline(dt) {
  effects(dt);
}
