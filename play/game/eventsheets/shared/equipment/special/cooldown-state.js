// Стан спеціального спорядження та загальний час відновлення.
'use strict';

let ownSupplyLife = null,
  heavyAction = null,
  heavyShotAt = -1e6,
  heavyEnd = null;
function specialCooldownRemaining() {
  return player && player.specialCooldownLife236 === player.spawn
    ? Math.max(0, (player.specialCooldownUntil236 || 0) - performance.now())
    : 0;
}
function setSpecialCooldown(seconds, actor = player) {
  if (!actor) return;
  actor.specialCooldownLife236 = actor.spawn;
  actor.specialCooldownUntil236 = performance.now() + seconds * 1000;
}
