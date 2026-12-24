// Гравій — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 38,
      en: "GRAVEL",
      uk: "ГРАВІЙ",
      tile: 27,
      hex: "#9d988a",
      parent: 1,
      rgb: [0.61569, 0.59608, 0.54118]
    },
    // Міцність, дозволені дії, коефіцієнти шкоди та участь у фізиці конструкцій.
    physics: {
      hp: 65,
      diggable: true,
      knife: 1,
      shovel: 1.2,
      bullet: 1.2,
      explosion: 1.15,
      structural: true,
      buildable: true
    }
  };
  if (typeof registerBlock === 'function') registerBlock(definition);
  if (typeof module !== 'undefined' && module.exports) module.exports = definition;
})();
