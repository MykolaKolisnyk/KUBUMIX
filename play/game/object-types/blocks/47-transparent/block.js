// Прозорий — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 47,
      en: "TRANSPARENT",
      uk: "ПРОЗОРИЙ",
      tile: 0,
      hex: "#8fd3ed",
      parent: 8,
      rgb: [0.5607843137254902, 0.8274509803921568, 0.9294117647058824]
    },
    // Міцність, дозволені дії, коефіцієнти шкоди та участь у фізиці конструкцій.
    physics: {
      hp: 65,
      diggable: true,
      knife: 1,
      shovel: 1,
      bullet: 1,
      explosion: 1,
      structural: true,
      buildable: false
    }
  };
  if (typeof registerBlock === 'function') registerBlock(definition);
  if (typeof module !== 'undefined' && module.exports) module.exports = definition;
})();
