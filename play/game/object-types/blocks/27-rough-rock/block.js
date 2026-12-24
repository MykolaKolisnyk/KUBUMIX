// Грубий камінь — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 27,
      en: "ROUGH ROCK",
      uk: "ГРУБИЙ КАМІНЬ",
      tile: 27,
      hex: "#777d81",
      parent: 4,
      rgb: [0.46667, 0.4902, 0.50588]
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
    }
  };
  if (typeof registerBlock === 'function') registerBlock(definition);
  if (typeof module !== 'undefined' && module.exports) module.exports = definition;
})();
