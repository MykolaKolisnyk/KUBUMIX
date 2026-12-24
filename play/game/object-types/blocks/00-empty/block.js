// Порожньо — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 0,
      en: "EMPTY",
      uk: "ПОРОЖНЬО",
      tile: 0,
      hex: "#22252a",
      parent: 0,
      rgb: [0.13333, 0.1451, 0.16471]
    },
    // Міцність, дозволені дії, коефіцієнти шкоди та участь у фізиці конструкцій.
    physics: {
      hp: 0,
      diggable: false,
      knife: 0,
      shovel: 0,
      bullet: 1,
      explosion: 1,
      structural: false,
      buildable: false
    }
  };
  if (typeof registerBlock === 'function') registerBlock(definition);
  if (typeof module !== 'undefined' && module.exports) module.exports = definition;
})();
