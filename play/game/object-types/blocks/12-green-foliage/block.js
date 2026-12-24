// Зелене листя — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 12,
      en: "GREEN FOLIAGE",
      uk: "ЗЕЛЕНЕ ЛИСТЯ",
      tile: 5,
      hex: "#409129",
      parent: 12,
      rgb: [0.25098, 0.56863, 0.16078]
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
    },
    // Відповідність старим картам, які зберігали базовий ID.
    legacy(map, tree) {
      const winter = [1, 15, 28, 37].includes(map);
      return winter ? 22 : map === 5 ? 21 : 12;
    }
  };
  if (typeof registerBlock === 'function') registerBlock(definition);
  if (typeof module !== 'undefined' && module.exports) module.exports = definition;
})();
