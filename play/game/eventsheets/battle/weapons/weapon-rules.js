// Спільні правила зброї, точність, розкид, віддача та напрямок пострілу.

'use strict';

// Розраховує точність пострілу, розкид і вплив руху персонажа.
function isActorMovingForSpread(actor, fallback = false) {
  const m = actor?.actorMotionState;
  return m && Number.isFinite(m.vx) && Number.isFinite(m.vz) ? Math.hypot(m.vx, m.vz) > 0.24 : !!fallback;
}
function getActorBurstSpread(actor, now) {
  const old = actor?.actorSpreadState;
  if (!old || !Number.isFinite(old.time) || now < old.time) return 0;
  const gap = now - old.time;
  return Math.min(8, gap > 0.65 ? 0 : Math.max(0, old.burst - gap * 3.5));
}
function spreadRadius(gun, actor, now, moving, aiming, running, skill = 1) {
  const object = getWeaponDefinition(gun);
  if (object?.spreadRadius && gun === String(gun).toUpperCase()) return object.spreadRadius(actor, now, moving, aiming, running, skill);
  const base =
    {SIDEARM: 0.02, DEAGLE: 0.022}[gun] || 0.018;
  const crouch = Math.max(0, Math.min(1, actor?.crouchAmount || 0));
  return (
    base *
    0.27 *
    (1 + getActorBurstSpread(actor, now) * 0.105) *
    (moving ? 1.8 : 1) *
    (running && moving ? 1.45 : 1) *
    (aiming ? 0.62 : 1) *
    (1 - 0.24 * crouch) *
    skill
  );
}
function calculateWeaponSpread(gun, actor, now, moving, aiming, running, random = Math.random, skill = 1) {
  const radius = spreadRadius(gun, actor, now, moving, aiming, running, skill);
  actor.actorSpreadState = { time: now, burst: getActorBurstSpread(actor, now) + 1 };
  const r = Math.sqrt(random()) * radius,
    angle = random() * Math.PI * 2;
  return [Math.cos(angle) * r, Math.sin(angle) * r];
}

// Спільні правила типів зброї, дистанцій та допустимих бойових дій.
function isMelee(slot) {
  return slot === 4 || slot === 7;
}
function isMeleeEvent(e) {
  return e.type === 'melee1167' || (e.type === 'shot' && (e.gun === 'KNIFE' || e.gun === 'SHOVEL'));
}
function firearmEvent(e) {
  return e.type === 'shot' && !isMeleeEvent(e);
}
function eventSlot(e) {
  return e.slot === 1 || e.slot === 2
    ? e.slot
    : Object.hasOwn(sideCatalog, String(e.gun || '').toLowerCase())
      ? 2
      : 1;
}
function bulletDir(yaw, pitch, offset) {
  // Рівномірний круговий розкид у площині прицілу, навіть коли дивимося високо/низько.
  // Перетворення лише локального ігрового напряму; серверний протокол не змінюється.
  const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
  const center = [sy * cp, sp, -cy * cp], right = [cy, 0, sy], up = [-sy * sp, cp, cy * sp];
  const x = offset[0], y = offset[1], radius = Math.hypot(x, y);
  if (!radius) return center;
  const scale = Math.sin(radius) / radius, cos = Math.cos(radius);
  return center.map((v,i) => v * cos + (right[i] * x + up[i] * y) * scale);
}
function applyWeaponRecoil(gun, actor, now) {
  const object = getWeaponDefinition(gun);
  if (object?.kick && gun === String(gun).toUpperCase()) return object.kick(actor, now);
  const old = actor.actorRecoilState || { time: -10, count: 0 };
  let gap = now - old.time,
    n = gap > 0.38 ? 0 : Math.max(0, old.count - gap * 2);
  actor.actorRecoilState = { time: now, count: Math.min(10, n + 1) };
  // Напрямок погляду не змінюється від ігрової анімації віддачі.
}
