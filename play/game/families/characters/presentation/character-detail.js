// Піксельні та геометричні деталі персонажів.

'use strict';

iconCache.clear();
meshPreviewCache.clear();

const paletteCharacterDetail = rigPalette;
rigPalette = function (n, t, z) {
  let p = paletteCharacterDetail(n, t, z);
  if (!z) {
    p.cloth = rigMix(p.cloth, p.team, 0.26);
    p.skin = rigMix(p.skin, [0.89, 0.7, 0.47], 0.18);
    p.vest = rigMix(p.vest, [0.22, 0.25, 0.28], 0.27);
  }
  return p;
};

const reloadHUD = updateHUD;
let reloadSlotCharacterDetail = -1,
  reloadPeak = 0,
  reloadLast = 0,
  reloadActor = null;
updateHUD = function () {
  let r = reloadHUD();
  const rocket =
    slot === 8 &&
    selectedSpecialKind === 'lx10' &&
    selectedSpecialAmmo > 0 &&
    typeof rocketReloadRemaining === 'function';
  const left = rocket ? rocketReloadRemaining() / 1000 : reload;
  let live =
    !!player &&
    !player.dead &&
    !player.awaitingDeployment &&
    ['play', 'chat'].includes(state) &&
    (slot <= 2 || rocket) &&
    left > 0 &&
    !player.zombie;
  barReloadAnimation.hidden = !live;
  if (!live) {
    reloadPeak = 0;
    reloadLast = 0;
    reloadSlotCharacterDetail = -1;
    reloadActor = null;
    return r;
  }
  if (
    reloadSlotCharacterDetail !== slot ||
    reloadActor !== player ||
    left > reloadLast + 0.08 ||
    reloadPeak <= 0
  ) {
    reloadSlotCharacterDetail = slot;
    reloadActor = player;
    reloadPeak = Math.max(
      left,
      rocket
        ? heavyTypes.lx10.cool
        : netActive && netReloadDuration > 0
          ? netReloadDuration
          : reloadDurationSeconds(slot === 1 ? classDef.gun : ownedEquipmentState.side, mag[slot - 1] === 0)
    );
  }
  reloadLast = left;
  let pct = clamp(1 - left / reloadPeak, 0, 1);
  const percent = Math.round(pct * 100);
  setHudText(
    barReloadAnimation.firstElementChild,
    (gameLanguage === 'uk' ? 'ПЕРЕЗАРЯДКА' : localize('RELOADING')) + ' ' + percent + '%'
  );
  barReloadAnimation.style.setProperty('--progressWeaponGripPoints', percent + '%');
  barReloadAnimation.lastElementChild.style.transform = `scaleX(${pct})`;
  barReloadAnimation.setAttribute('aria-valuenow', String(Math.round(pct * 100)));
  return r;
};
barReloadAnimation.setAttribute('role', 'progressbar');
barReloadAnimation.setAttribute('aria-valuemin', '0');
barReloadAnimation.setAttribute('aria-valuemax', '100');
