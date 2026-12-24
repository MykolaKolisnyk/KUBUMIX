// Сталь — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 14,
      en: "STEEL",
      uk: "СТАЛЬ",
      tile: 4,
      hex: "#3f718d",
      parent: 14,
      rgb: [0.24706, 0.44314, 0.55294]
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
    },
    // Відповідність старим картам, які зберігали базовий ID.
    legacy(map, tree) {
      return map === 9 ? 37 : 14;
    }
  };
  if (typeof registerBlock === 'function') registerBlock(definition);
  if (typeof module !== 'undefined' && module.exports) module.exports = definition;
})();
