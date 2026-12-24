// Придбані предмети, поточне спорядження, баланс та параметри вибраної зброї.
'use strict';

const starter = () => ({
  coins: 60,
  primary: ['vx10'],
  sidearms: ['px05'],
  operators: [0],
  medkit: false,
  helmet: false,
  vest: false,
  grenades: 0,
  side: 'px05',
  finishes: {},
  selected: {},
  upgrades: {}
});
let ownedEquipmentState = {
  ...starter(),
  coins: 0,
  primary: Object.keys(primaryCatalog).filter((k) => k !== 'vx91'),
  sidearms: Object.keys(sideCatalog),
  operators: [0],
  grenades: 0
};


function spend(n) {
  return false;
}

function upgradeEquipmentCatalog(k) {
  let u = ownedEquipmentState.upgrades[k] || {};
  return {
    d: Math.min(5, Math.max(0, Math.floor(+u.d || 0))),
    r: Math.min(5, Math.max(0, Math.floor(+u.r || 0)))
  };
}
function getPrimaryWeaponStats(id) {
  return combatStats(id, classes);
}
function sideStats(id = ownedEquipmentState.side) {
  if (!ownedEquipmentState.sidearms.includes(id)) id = 'px05';
  let c = sideCatalog[id],
    u = upgradeEquipmentCatalog(id);
  return { ...c, dmg: c.dmg + u.d * 2, range: c.range + u.r * 3 };
}
function getNetworkLoadout() {
  let p = upgradeEquipmentCatalog($('class').value),
    s = upgradeEquipmentCatalog(ownedEquipmentState.side);
  let selected = sanitizeLoadout({
    optic116: activeOptic(classes[$('class').value]?.gun),
    sideOptic116: activeOptic('PISTOL'),
    grenadeKind147: selectedGrenadeKind,
    specialKind147: selectedSpecialKind,
    helmetType: ownedEquipmentState.helmetType,
    vestType: ownedEquipmentState.vestType,
    side: ownedEquipmentState.side,
    knife: typeof knifeChoice === 'undefined' ? 'bx06' : knifeChoice,
    finish110: activeFinish($('class').value),
    sideFinish110: activeFinish(ownedEquipmentState.side),
    pd: p.d,
    pr: p.r,
    sd: s.d,
    sr: s.r,
    battleCard520: typeof equippedBattleCard === 'function' ? equippedBattleCard().cardIndex : 0,
    outfit: typeof characterOutfit === 'function' ? characterOutfit(roleKey($('class').value)) : outfit,
    medkit: false,
    helmet: ownedEquipmentState.helmet,
    vest: ownedEquipmentState.vest,
    grenades: ownedEquipmentState.grenades
  });
  if (!Object.hasOwn(grenadeTypes, selectedGrenadeKind) || shopEconomy.quantity('grenade:' + selectedGrenadeKind) <= 0) selected.grenadeKind147 = 'none';
  if ((!isMine(selectedSpecialKind) && !isLauncher(selectedSpecialKind)) || shopEconomy.quantity('special:' + selectedSpecialKind) <= 0) selected.specialKind147 = 'none';
  return selected;
}
function allowedSlot(n) {
  return (
    (n === 8 && selectedSpecialAmmo > 0) ||
    n === 7 ||
    n === 1 ||
    n === 2 ||
    n === 4 ||
    n === 3 ||
    (n === 6 && Object.hasOwn(grenadeTypes, selectedGrenadeKind) && ownedEquipmentState.grenades > 0)
  );
}
function ownsFinish(k, i) {
  return i === 0 || (ownedEquipmentState.finishes[k] || []).includes(i);
}
function activeFinish(k) {
  let i = ownedEquipmentState.selected[k] || 0;
  return ownsFinish(k, i) && skins[i] ? i : 0;
}
function finishPrice(i) {
  return 20 + i * 5;
}
ownedSkin = function (i) {
  return ownsFinish(inspected || equipped, i);
};
weaponColor = function () {
  return skins[activeFinish(equipped)].c;
};
function normalizeEquipmentCatalog() {
  if (!ownedEquipmentState.primary.includes(equipped)) equipped = 'vx10';
  if (!ownedEquipmentState.primary.includes(inspected)) inspected = equipped;
  if (!ownedEquipmentState.sidearms.includes(ownedEquipmentState.side)) ownedEquipmentState.side = 'px05';
  const skinOutfit = typeof characterOutfit === 'function' ? characterOutfit() : 0;
  outfit = previewOutfit = skinOutfit;
  equippedSkin = activeFinish(equipped);
  inspectedSkin = activeFinish(inspected);
  $('class').value = equipped;
  saveLoadout();
}
outfits[0].name = 'Player';
for (let k of Object.keys(primaryCatalog)) classNames[k] = primaryName(k);
normalizeEquipmentCatalog();
