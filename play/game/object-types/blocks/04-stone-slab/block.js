// Кам’яна плита — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 4,
      en: "STONE SLAB",
      uk: "КАМ’ЯНА ПЛИТА",
      tile: 2,
      hex: "#777d83",
      parent: 4,
      rgb: [0.46667, 0.4902, 0.51373]
    },
    // Міцність, дозволені дії, коефіцієнти шкоди та участь у фізиці конструкцій.
    physics: {
      hp: 112,
      diggable: true,
      knife: 0.85,
      shovel: 0.85,
      bullet: 1,
      explosion: 1,
      structural: true,
      buildable: true
    },
    // Відповідність старим картам, які зберігали базовий ID.
    legacy(map, tree) {
      return map === 2 ? 27 : [1, 5, 14, 15, 28].includes(map) ? 26 : 4;
    }
  };
  if (typeof registerBlock === 'function') registerBlock(definition);
  if (typeof module !== 'undefined' && module.exports) module.exports = definition;
})();
