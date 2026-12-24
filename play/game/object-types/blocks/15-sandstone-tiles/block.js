// Пісковик — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 15,
      en: "SANDSTONE TILES",
      uk: "ПІСКОВИК",
      tile: 0,
      hex: "#c4ab75",
      parent: 15,
      rgb: [0.76863, 0.67059, 0.45882]
    },
    // Міцність, дозволені дії, коефіцієнти шкоди та участь у фізиці конструкцій.
    physics: {
      hp: 96,
      diggable: true,
      knife: 0.95,
      shovel: 1,
      bullet: 1,
      explosion: 1,
      structural: true,
      buildable: true
    },
    // Відповідність старим картам, які зберігали базовий ID.
    legacy(map, tree) {
      return [3, 27].includes(map) ? 32 : 15;
    }
  };
  if (typeof registerBlock === 'function') registerBlock(definition);
  if (typeof module !== 'undefined' && module.exports) module.exports = definition;
})();
