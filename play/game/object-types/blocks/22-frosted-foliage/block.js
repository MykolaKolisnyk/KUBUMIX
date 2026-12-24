// Засніжене листя — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 22,
      en: "FROSTED FOLIAGE",
      uk: "ЗАСНІЖЕНЕ ЛИСТЯ",
      tile: 21,
      hex: "#c7d8d8",
      parent: 12,
      rgb: [0.78039, 0.84706, 0.84706]
    },
    // Міцність, дозволені дії, коефіцієнти шкоди та участь у фізиці конструкцій.
    physics: {
      hp: 32,
      diggable: true,
      knife: 1.25,
      shovel: 1,
      bullet: 1.7,
      explosion: 1.45,
      structural: true,
      buildable: true
    }
  };
  if (typeof registerBlock === 'function') registerBlock(definition);
  if (typeof module !== 'undefined' && module.exports) module.exports = definition;
})();
