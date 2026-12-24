// Світлий пісковик — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 32,
      en: "PALE SANDSTONE",
      uk: "СВІТЛИЙ ПІСКОВИК",
      tile: 9,
      hex: "#d9c9a0",
      parent: 15,
      rgb: [0.85098, 0.78824, 0.62745]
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
    }
  };
  if (typeof registerBlock === 'function') registerBlock(definition);
  if (typeof module !== 'undefined' && module.exports) module.exports = definition;
})();
