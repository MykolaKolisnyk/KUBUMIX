// Контейнер — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 13,
      en: "CONTAINER",
      uk: "КОНТЕЙНЕР",
      tile: 4,
      hex: "#ac5444",
      parent: 13,
      rgb: [0.67451, 0.32941, 0.26667]
    },
    // Міцність, дозволені дії, коефіцієнти шкоди та участь у фізиці конструкцій.
    physics: {
      hp: 155,
      diggable: true,
      knife: 0.55,
      shovel: 0.58,
      bullet: 0.62,
      explosion: 0.76,
      structural: true,
      buildable: true
    }
  };
  if (typeof registerBlock === 'function') registerBlock(definition);
  if (typeof module !== 'undefined' && module.exports) module.exports = definition;
})();
