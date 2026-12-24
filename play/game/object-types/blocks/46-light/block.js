// Світловий — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 46,
      en: "LIGHT",
      uk: "СВІТЛОВИЙ",
      tile: 0,
      hex: "#25b9da",
      parent: 8,
      rgb: [0.1450980392156863, 0.7254901960784313, 0.8549019607843137]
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
