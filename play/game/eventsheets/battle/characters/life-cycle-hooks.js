// Скидання стану життя та HUD-обробники.
'use strict';

const startBase = start;
start = function () {
  rivalries.clear();
  resetDeath();
  return startBase();
};
const respBase = respawn;
respawn = function () {
  respBase();
  resetDeath(false);
};
const hudBase = updateHUD;
updateHUD = function () {
  hudBase();
  if (!player) return;
  grenadeHud.textContent = 'G: GRENADE  ' + ownedEquipmentState.grenades;
  grenadeHud.hidden = true;
};
