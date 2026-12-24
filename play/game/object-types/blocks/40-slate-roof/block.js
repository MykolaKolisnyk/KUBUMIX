// Сланцевий дах — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 40,
      en: "SLATE ROOF",
      uk: "СЛАНЦЕВИЙ ДАХ",
      tile: 13,
      hex: "#424f59",
      parent: 3,
      rgb: [0.25882, 0.3098, 0.34902]
    },
    // Міцність, дозволені дії, коефіцієнти шкоди та участь у фізиці конструкцій.
    physics: {
      hp: 115,
      diggable: true,
      knife: 0.78,
      shovel: 0.77,
      bullet: 1,
      explosion: 1,
      structural: true,
      buildable: true
    }
  };
  if (typeof registerBlock === 'function') registerBlock(definition);
  if (typeof module !== 'undefined' && module.exports) module.exports = definition;
})();
