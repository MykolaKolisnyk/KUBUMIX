// Золотий — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 52,
      en: "GILDED",
      uk: "ЗОЛОТИЙ",
      tile: 4,
      hex: "#b78428",
      parent: 8,
      rgb: [0.7176470588235294, 0.5176470588235295, 0.1568627450980392]
    },
    // Міцність, дозволені дії, коефіцієнти шкоди та участь у фізиці конструкцій.
    physics: {
      hp: 90,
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
