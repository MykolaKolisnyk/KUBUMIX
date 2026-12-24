// Синя кераміка — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 43,
      en: "BLUE CERAMIC TILE",
      uk: "СИНЯ КЕРАМІКА",
      tile: 0,
      hex: "#5388ac",
      parent: 15,
      rgb: [0.32549, 0.53333, 0.67451]
    },
    // Міцність, дозволені дії, коефіцієнти шкоди та участь у фізиці конструкцій.
    physics: {
      hp: 96,
      diggable: true,
      knife: 0.95,
      shovel: 1,
      bullet: 1,
      explosion: 1,
      structural: true,
      buildable: true
    }
  };
  if (typeof registerBlock === 'function') registerBlock(definition);
  if (typeof module !== 'undefined' && module.exports) module.exports = definition;
})();
