// Бойові ефекти придбаних покращень зброї: місткість, темп, віддача, дальність та шкода.

'use strict';

function upgradeLevel(weapon, stat) {
  let n = 0;
  while (n < 5 && shopEconomy.available('upgrade:' + weapon + ':' + stat + ':' + (n + 1), 'all')) n++;
  return n;
}
let carriedLootUpgrades = [null, null];
function lootUpgrades(i) {
  return Object.fromEntries(
    Object.keys(upgradeSpecs).map((stat) => [stat, activeUpgrade(stat, i + 1)])
  );
}
function activeUpgrade(stat, weaponSlot = slot) {
  if (netActive || weaponSlot > 2) return 0;
  if (carriedLootUpgrades[weaponSlot - 1]) return carriedLootUpgrades[weaponSlot - 1][stat] || 0;
  const key = weaponSlot === 2 ? 'side:' + ownedEquipmentState.side : 'primary:' + equipped;
  return upgradeLevel(key, stat);
}
function upgradeEffect(stat, weaponSlot = slot) {
  return activeUpgrade(stat, weaponSlot) * upgradeSpecs[stat][2];
}
function getLocalMagazineCapacity(i) {
  const base = i === 0 ? classDef.cap : sideAmmo(ownedEquipmentState.side).cap,
    n = activeUpgrade('capacity', i + 1);
  return base + (n ? Math.max(n, Math.round(base * n * 0.03)) : 0);
}
function getLocalWeaponStats(i) {
  const c = i === 0 ? classDef : sideStats();
  return {
    ...c,
    cap: getLocalMagazineCapacity(i),
    dmg: c.dmg * (1 + upgradeEffect('damage', i + 1)),
    rate: c.rate / (1 + upgradeEffect('rate', i + 1)),
    range: c.range * (1 + upgradeEffect('range', i + 1))
  };
}
function localReload(type, empty) {
  return reloadDurationSeconds(type, empty) / (1 + upgradeEffect('reload'));
}
function calculateLocalWeaponSpread(gun, p, now, moving, aiming, running) {
  return calculateWeaponSpread(gun, p, now, moving, aiming, running, Math.random, 1 - upgradeEffect('accuracy'));
}
function applyLocalWeaponRecoil(gun, p, now) {
  applyWeaponRecoil(gun, p, now);
}
function calculateLocalWeaponDamage(gun, zone, target, distance) {
  return Math.round(
    firearmDamage(gun, zone, target, distance / (1 + upgradeEffect('range'))) *
      (1 + upgradeEffect('damage'))
  );
}

