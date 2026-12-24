// Бетон — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 7,
      en: "CONCRETE",
      uk: "БЕТОН",
      tile: 2,
      hex: "#454b50",
      parent: 7,
      rgb: [0.27059, 0.29412, 0.31373]
    },
    // Міцність, дозволені дії, коефіцієнти шкоди та участь у фізиці конструкцій.
    physics: {
      hp: 140,
      diggable: true,
      knife: 0.76,
      shovel: 0.75,
      bullet: 0.82,
      explosion: 0.9,
      structural: true,
      buildable: true
    }
  };
  if (typeof registerBlock === 'function') registerBlock(definition);
  if (typeof module !== 'undefined' && module.exports) module.exports = definition;
})();
