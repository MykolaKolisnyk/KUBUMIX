// Реєстрація незалежних матеріалів; ідентифікатори відповідають картам і мережевому протоколу.
'use strict';
const blockDefinitions = [];
function registerBlock(definition) {
  const id = definition.material.id;
  if (!Number.isInteger(id) || id < 0 || blockDefinitions[id])
    throw Error('Invalid or duplicate block: ' + id);
  blockDefinitions[id] = definition;
}
