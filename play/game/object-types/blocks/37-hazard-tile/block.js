// Попереджувальна плитка — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 37,
      en: "HAZARD TILE",
      uk: "ПОПЕРЕДЖУВАЛЬНА ПЛИТКА",
      tile: 15,
      hex: "#c7a23d",
      parent: 14,
      rgb: [0.78039, 0.63529, 0.23922]
    },
    // Міцність, дозволені дії, коефіцієнти шкоди та участь у фізиці конструкцій.
    physics: {
      hp: 190,
      diggable: true,
      knife: 0.5,
      shovel: 0.48,
      bullet: 0.52,
      explosion: 0.65,
      structural: true,
      buildable: true
    }
  };
  if (typeof registerBlock === 'function') registerBlock(definition);
  if (typeof module !== 'undefined' && module.exports) module.exports = definition;
})();
