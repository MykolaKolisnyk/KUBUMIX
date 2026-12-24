// Покрівля — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 3,
      en: "ROOF PANELS",
      uk: "ПОКРІВЛЯ",
      tile: 13,
      hex: "#656f78",
      parent: 3,
      rgb: [0.39608, 0.43529, 0.47059]
    },
    // Міцність, дозволені дії, коефіцієнти шкоди та участь у фізиці конструкцій.
    physics: {
      hp: 115,
      diggable: true,
      knife: 0.78,
      shovel: 0.77,
      bullet: 1,
      explosion: 1,
      structural: true,
      buildable: true
    }
  };
  if (typeof registerBlock === 'function') registerBlock(definition);
  if (typeof module !== 'undefined' && module.exports) module.exports = definition;
})();
