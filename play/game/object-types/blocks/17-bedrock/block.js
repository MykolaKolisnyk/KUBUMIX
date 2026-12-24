// Корінна порода — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 17,
      en: "BEDROCK",
      uk: "КОРІННА ПОРОДА",
      tile: 2,
      hex: "#575c63",
      parent: 17,
      rgb: [0.34118, 0.36078, 0.38824]
    },
    // Міцність, дозволені дії, коефіцієнти шкоди та участь у фізиці конструкцій.
    physics: {
      hp: Infinity,
      diggable: false,
      knife: 1,
      shovel: 1,
      bullet: 1,
      explosion: 1,
      structural: false,
      buildable: false
    }
  };
  if (typeof registerBlock === 'function') registerBlock(definition);
  if (typeof module !== 'undefined' && module.exports) module.exports = definition;
})();
