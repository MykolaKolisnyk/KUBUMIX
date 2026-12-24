// Темний ґрунт — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 39,
      en: "RICH SOIL",
      uk: "ТЕМНИЙ ҐРУНТ",
      tile: 10,
      hex: "#5b4838",
      parent: 16,
      rgb: [0.35686, 0.28235, 0.21961]
    },
    // Міцність, дозволені дії, коефіцієнти шкоди та участь у фізиці конструкцій.
    physics: {
      hp: 68,
      diggable: true,
      knife: 1,
      shovel: 1.2,
      bullet: 1.15,
      explosion: 1.15,
      structural: true,
      buildable: true
    }
  };
  if (typeof registerBlock === 'function') registerBlock(definition);
  if (typeof module !== 'undefined' && module.exports) module.exports = definition;
})();
