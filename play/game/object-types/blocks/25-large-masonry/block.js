// Велика цегла — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 25,
      en: "LARGE MASONRY",
      uk: "ВЕЛИКА ЦЕГЛА",
      tile: 9,
      hex: "#b6a07e",
      parent: 2,
      rgb: [0.71373, 0.62745, 0.49412]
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
