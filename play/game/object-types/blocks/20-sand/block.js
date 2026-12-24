// Пісок — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 20,
      en: "SAND",
      uk: "ПІСОК",
      tile: 26,
      hex: "#c9b375",
      parent: 1,
      rgb: [0.78824, 0.70196, 0.45882]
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
