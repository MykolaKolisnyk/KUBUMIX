// Кора дерева — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 28,
      en: "TREE BARK",
      uk: "КОРА ДЕРЕВА",
      tile: 6,
      hex: "#81582e",
      parent: 5,
      rgb: [0.50588, 0.3451, 0.18039]
    },
    // Міцність, дозволені дії, коефіцієнти шкоди та участь у фізиці конструкцій.
    physics: {
      hp: 90,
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
