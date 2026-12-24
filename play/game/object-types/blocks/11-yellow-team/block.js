// Жовта команда — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 11,
      en: "YELLOW TEAM",
      uk: "ЖОВТА КОМАНДА",
      tile: 12,
      hex: "#d4a630",
      parent: 11,
      rgb: [0.83, 0.65, 0.19]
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
      buildable: true
    }
  };
  if (typeof registerBlock === 'function') registerBlock(definition);
  if (typeof module !== 'undefined' && module.exports) module.exports = definition;
})();
