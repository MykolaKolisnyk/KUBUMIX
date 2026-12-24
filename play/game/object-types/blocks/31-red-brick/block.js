// Червона цегла — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 31,
      en: "RED BRICK",
      uk: "ЧЕРВОНА ЦЕГЛА",
      tile: 1,
      hex: "#a45f4b",
      parent: 2,
      rgb: [0.64314, 0.37255, 0.29412]
    },
    // Міцність, дозволені дії, коефіцієнти шкоди та участь у фізиці конструкцій.
    physics: {
      hp: 88,
      diggable: true,
      knife: 1,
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
