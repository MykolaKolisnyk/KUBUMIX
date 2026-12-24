// Біла цегла — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 41,
      en: "WHITE BRICK",
      uk: "БІЛА ЦЕГЛА",
      tile: 1,
      hex: "#c7c9c4",
      parent: 2,
      rgb: [0.78039, 0.78824, 0.76863]
    },
    // Міцність, дозволені дії, коефіцієнти шкоди та участь у фізиці конструкцій.
    physics: {
      hp: 88,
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
