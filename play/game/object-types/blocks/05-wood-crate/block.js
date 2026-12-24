// Дерев’яний ящик — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 5,
      en: "WOOD CRATE",
      uk: "ДЕРЕВ’ЯНИЙ ЯЩИК",
      tile: 3,
      hex: "#9d693b",
      parent: 5,
      rgb: [0.61569, 0.41176, 0.23137]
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
    },
    // Відповідність старим картам, які зберігали базовий ID.
    legacy(map, tree) {
      return tree ? 28 : 5;
    }
  };
  if (typeof registerBlock === 'function') registerBlock(definition);
  if (typeof module !== 'undefined' && module.exports) module.exports = definition;
})();
