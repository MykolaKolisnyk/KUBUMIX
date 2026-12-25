// Анімація зміни зброї та підняття зброї після гранати.

'use strict';

let weaponSwap = 0,
  lastSlotPlayerClient = slot,
  grenadeRaise = null;
const GRENADE_RAISE_MS = 470;
function grenadeRaiseCurve(age) {
  const u = Math.max(0, Math.min(1, age / GRENADE_RAISE_MS));
  return 1 - u * u * (3 - 2 * u);
}
function startWeaponSwap(afterGrenade = false) {
  if (afterGrenade && typeof clearFirearmVisualMotion === 'function') clearFirearmVisualMotion();
  else if (typeof syncFirearmVisualIdentity === 'function') syncFirearmVisualIdentity();
  lastSlotPlayerClient = slot;
  weaponSwap = 1;
  grenadeRaise = afterGrenade
    ? { at: performance.now(), owner: player, spawn: player?.spawn, slot }
    : null;
  if (afterGrenade && slot <= 2) raiseAt = grenadeRaise.at;
}
const swapUpdate = update;
update = function (dt) {
  swapUpdate(dt);
  if (slot !== lastSlotPlayerClient) startWeaponSwap();
  if (
    grenadeRaise &&
    (player !== grenadeRaise.owner ||
      player?.spawn !== grenadeRaise.spawn ||
      player?.dead ||
      slot !== grenadeRaise.slot ||
      state !== 'play')
  )
    grenadeRaise = null;
  if (grenadeRaise) {
    weaponSwap = grenadeRaiseCurve(performance.now() - grenadeRaise.at);
    if (!weaponSwap) grenadeRaise = null;
  } else weaponSwap = Math.max(0, weaponSwap - dt * 3.8);
};
