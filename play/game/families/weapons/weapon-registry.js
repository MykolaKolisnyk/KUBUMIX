// Реєстрація окремих об'єктів зброї. Тут немає правил пострілу.
'use strict';
const weaponDefinitions = Object.create(null);
const weaponReloadVisuals = Object.create(null);
function registerWeapon(id, definition) {
  if (Object.hasOwn(weaponDefinitions, id)) throw Error('Duplicate weapon: '+id);
  weaponDefinitions[id] = definition;
  if (definition.reloadVisual)
    weaponReloadVisuals[definition.stats ? id.toUpperCase() : id] = definition.reloadVisual;
}
function getWeaponDefinition(id) { return weaponDefinitions[String(id).toLowerCase()]; }
function buildWeaponCatalog(ids, key) { return Object.fromEntries(ids.map(id => [id, getWeaponDefinition(id)[key]])); }

// Власні візуальні правила зброї; стандартний рендер і мережевий годинник спільні.
function weaponReloadVisual(type) {
  return typeof type === 'string' ? getWeaponDefinition(type)?.reloadVisual : undefined;
}
function weaponPumpMotion(type) {
  return weaponReloadVisual(type)?.pump === true;
}
// Старі етапи ініціалізації хвату збережені, але значення тепер належать об'єкту зброї.
function weaponGripStage(stage) {
  return Object.fromEntries(Object.entries(weaponDefinitions)
    .filter(([, def]) => def.rendering?.grips?.[stage])
    .map(([id, def]) => [id.toUpperCase(), def.rendering.grips[stage]]));
}
function weaponMeshSpecs() {
  return Object.fromEntries(Object.entries(weaponDefinitions)
    .filter(([, def]) => def.rendering?.meshSpec)
    .map(([id, def]) => [id.toUpperCase(), def.rendering.meshSpec]));
}
