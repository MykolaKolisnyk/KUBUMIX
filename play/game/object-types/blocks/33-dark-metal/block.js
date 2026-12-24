// Темний метал — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 33,
      en: "DARK METAL",
      uk: "ТЕМНИЙ МЕТАЛ",
      tile: 4,
      hex: "#343f48",
      parent: 6,
      rgb: [0.20392, 0.24706, 0.28235]
    },
    // Міцність, дозволені дії, коефіцієнти шкоди та участь у фізиці конструкцій.
    physics: {
      hp: 145,
      diggable: true,
      knife: 0.6,
      shovel: 0.58,
      bullet: 0.68,
      explosion: 0.8,
      structural: true,
      buildable: true
    }
  };
  if (typeof registerBlock === 'function') registerBlock(definition);
  if (typeof module !== 'undefined' && module.exports) module.exports = definition;
})();
