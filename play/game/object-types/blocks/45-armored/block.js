// Броньований — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 45,
      en: "ARMORED",
      uk: "БРОНЬОВАНИЙ",
      tile: 4,
      hex: "#465563",
      parent: 6,
      rgb: [0.27450980392156865, 0.3333333333333333, 0.38823529411764707]
    },
    // Міцність, дозволені дії, коефіцієнти шкоди та участь у фізиці конструкцій.
    physics: {
      hp: 270,
      diggable: true,
      knife: 0.6,
      shovel: 0.58,
      bullet: 0.68,
      explosion: 0.35,
      structural: true,
      buildable: false
    }
  };
  if (typeof registerBlock === 'function') registerBlock(definition);
  if (typeof module !== 'undefined' && module.exports) module.exports = definition;
})();
