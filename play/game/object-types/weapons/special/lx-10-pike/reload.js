// Власна перезарядка LX-10 Pike, локальний годинник і синхронізація.
'use strict';

function rocketReloadRemaining() {
  return player && player.rocketReloadLife231 === player.spawn
    ? Math.max(0, (player.rocketReloadUntil231 || 0) - performance.now())
    : 0;
}
// Використаний RPG лишається порожнім до завершення ручного або автоматичного перезаряджання.
function rocketNeedsReload(actor = player) {
  return !!(actor && actor.rocketReloadLife231 === actor.spawn && actor.rocketUnloaded285);
}
function startRocketReload(actor = player) {
  if (
    !actor ||
    actor !== player ||
    actor.dead ||
    actor.awaitingDeployment ||
    actor.zombie ||
    slot !== 8 ||
    selectedSpecialKind !== 'lx10' ||
    !selectedSpecialAmmo ||
    !rocketNeedsReload(actor) ||
    actor.rocketReloadUntil231 > 0
  )
    return false;
  actor.rocketReloadUntil231 = performance.now() + heavyTypes.lx10.cool * 1000;
  aim = false;
  sound('reload', 0.8, 'LX10', 0, 20000, 0, heavyTypes.lx10.cool);
  return true;
}
function requestRocketReload() {
  if (
    !player ||
    player.dead ||
    player.awaitingDeployment ||
    player.zombie ||
    !selectedSpecialAmmo ||
    supplyBusy ||
    !rocketNeedsReload() ||
    rocketReloadRemaining()
  )
    return;
  if (netActive && player.rocketServer285) {
    reloadRequested = true;
    return;
  }
  startRocketReload();
}
function rocketShot(actor) {
  actor.rocketReloadLife231 = actor.spawn;
  actor.rocketUnloaded285 = true;
  if (!(netActive && actor.rocketServer285)) {
    actor.rocketReloadUntil231 = 0;
    if (cfg.autoReload !== false) startRocketReload(actor);
  }
}
function tickRocketReload(now) {
  if (!player || player.dead || !rocketNeedsReload() || (netActive && player.rocketServer285)) return;
  if (player.rocketReloadUntil231 > 0) {
    if (now >= player.rocketReloadUntil231) {
      player.rocketReloadUntil231 = 0;
      player.rocketUnloaded285 = false;
    }
    return;
  }
  if (cfg.autoReload !== false && state === 'play' && !supplyBusy) startRocketReload();
}
function syncRocketReload(o) {
  if (!player || typeof o?.rocketUnloaded285 !== 'boolean' || !Number.isFinite(o.rocketReload231)) return;
  const actor = player,
    remaining = Math.max(0, o.rocketReload231),
    sameLife = actor.rocketReloadLife231 === actor.spawn;
  if (remaining > 0 && (!sameLife || !actor.rocketSound285) && slot === 8 && selectedSpecialKind === 'lx10') {
    aim = false;
    sound('reload', 0.8, 'LX10', 0, 20000, 0, heavyTypes.lx10.cool);
  }
  actor.rocketServer285 = true;
  actor.rocketReloadLife231 = actor.spawn;
  actor.rocketUnloaded285 = o.rocketUnloaded285;
  actor.rocketSound285 = remaining > 0;
  actor.rocketReloadUntil231 = remaining > 0 ? performance.now() + remaining * 1000 : 0;
}
