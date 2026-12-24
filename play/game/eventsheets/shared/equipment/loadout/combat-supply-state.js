// Вибране спецспорядження, боєприпаси та облік витрачених припасів.

'use strict';

// Вибране спеціальне спорядження і боєприпаси.

let selectedGrenadeKind = 'none',
  selectedSpecialKind = 'none',
  selectedSpecialAmmo = 0;

// Облік і використання бойових припасів, відокремлених від основної зброї.

let lifeGrenadesUsed = 0,
  lifeSpecialUses = 0,
  lifeMultiGrenadeUses = 0,
  supplyBusy = false,
  lifeSupplyEpoch = 0;
// Незалежні витрати LX-10, LX-60, LX-80 та кожної міни.
let specialUsageByKind = Object.create(null);
function resetCombatSupplies() {
  lifeSupplyEpoch++;
  lifeGrenadesUsed = 0;
  lifeSpecialUses = 0;
  lifeMultiGrenadeUses = 0;
  specialUsageByKind = Object.create(null);
  syncCombatSupplies();
}
function specialUsage(kind = selectedSpecialKind) {
  return specialKindUsage(specialUsageByKind, kind);
}
function syncCombatSupplies() {
  const left = Math.max(0, 2 - lifeGrenadesUsed);
  ownedEquipmentState.grenades = Math.min(left, shopEconomy.quantity('grenade:' + selectedGrenadeKind));
  selectedSpecialAmmo = Math.min(
    specialKindRemaining(selectedSpecialKind, specialUsageByKind),
    shopEconomy.quantity('special:' + selectedSpecialKind)
  );
}
function recordCombatSupply(kind) {
  if (kind) {
    specialUsageByKind[kind] = specialKindUsage(specialUsageByKind, kind) + 1;
  } else lifeGrenadesUsed++;
  syncCombatSupplies();
}
