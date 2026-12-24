// Дерев’яні дошки — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 29,
      en: "TIMBER PLANKS",
      uk: "ДЕРЕВ’ЯНІ ДОШКИ",
      tile: 19,
      hex: "#a67b4f",
      parent: 5,
      rgb: [0.65098, 0.48235, 0.3098]
    },
    // Міцність, дозволені дії, коефіцієнти шкоди та участь у фізиці конструкцій.
    physics: {
      hp: 65,
      diggable: true,
      knife: 1,
      shovel: 1,
      bullet: 1.15,
      explosion: 1.18,
      structural: true,
      buildable: true
    }
  };
  if (typeof registerBlock === 'function') registerBlock(definition);
  if (typeof module !== 'undefined' && module.exports) module.exports = definition;
})();
