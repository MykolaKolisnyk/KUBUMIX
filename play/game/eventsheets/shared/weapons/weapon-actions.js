// Перезарядка, прицілювання і зміна спорядження.

'use strict';

function beginReload() {
  if (!player || player.dead || player.awaitingDeployment || player.zombie || state !== 'play' || throwAction) return;
  // Повний магазин та холодна зброя не запускають анімацію перезаряджання.
  if (reload <= 0 && (isMelee(slot) ||
      ((slot === 1 || slot === 2) && mag[slot - 1] >= getLocalMagazineCapacity(slot - 1)))) {
    if (netActive) reloadRequested = false;
    return;
  }
  if (reload > 0 || isMelee(slot)) return;

  if (slot === 8 && typeof selectedSpecialKind !== 'undefined' && selectedSpecialKind === 'lx10') {
    requestRocketReload();
    return;
  }
  if (typeof netActive !== 'undefined' && netActive) {
    reloadRequested = true;
    return;
  }
  if (slot > 2 || reload > 0) return;
  let i = slot - 1,
    cap = i === 0 ? getLocalMagazineCapacity(0) : getLocalMagazineCapacity(1);
  if (mag[i] < cap && reserve[i] > 0) {
    reload = localReload(slot === 1 ? classDef.gun : ownedEquipmentState.side, mag[i] === 0);
    aim = false;
    sound('reload', 0.8, slot === 1 ? classDef.gun : String(ownedEquipmentState.side).toUpperCase());
  }
}
function cancelAimOnEquip() {
  aim = false;
  if (inputAimToggle()) mouse[1] = false;
  if (typeof firstPersonMotionState !== 'undefined') {
    firstPersonMotionState.ads = 0;
    firstPersonMotionState.adsVelocity = 0;
  }
}
function pressAim() {

  if (!inputAimToggle()) {
    mouse[1] = true;
    return;
  }
  mouse[1] = !!(
    player &&
    !player.dead &&
    !player.awaitingDeployment &&
    !player.zombie &&
    (slot === 1 || slot === 2 || rocketOpticActive()) &&
    !mouse[1]
  );
}
// Слот блоків дозволений за будь-якого залишку; сама побудова перевіряє запас.
function equip(n, supplyCrate = false) {
  if (isMelee(n)) n = knifeChoice === 'bx06' ? 7 : 4;
  if (n >= 1 && n <= 8 && allowedSlot(n)) {
    if (slot === n) return;
    if (player) {
      player.actorSpreadState = null;
      player.actorRecoilState = null;
      recoil = 0;
    }

    slot = n;
    reload = 0;
    cancelAimOnEquip();
    startWeaponSwap();
    sound('equip');
  }
}
