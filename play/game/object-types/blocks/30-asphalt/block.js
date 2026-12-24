// Асфальт — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 30,
      en: "ASPHALT",
      uk: "АСФАЛЬТ",
      tile: 11,
      hex: "#424951",
      parent: 1,
      rgb: [0.25882, 0.28627, 0.31765]
    },
    // Міцність, дозволені дії, коефіцієнти шкоди та участь у фізиці конструкцій.
    physics: {
      hp: 115,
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
