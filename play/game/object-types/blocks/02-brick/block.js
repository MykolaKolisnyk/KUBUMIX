// Цегла — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 2,
      en: "BRICK",
      uk: "ЦЕГЛА",
      tile: 1,
      hex: "#ad9472",
      parent: 2,
      rgb: [0.67843, 0.58039, 0.44706]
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
    },
    // Відповідність старим картам, які зберігали базовий ID.
    legacy(map, tree) {
      return [3, 6, 14].includes(map) ? 25 : 2;
    }
  };
  if (typeof registerBlock === 'function') registerBlock(definition);
  if (typeof module !== 'undefined' && module.exports) module.exports = definition;
})();
