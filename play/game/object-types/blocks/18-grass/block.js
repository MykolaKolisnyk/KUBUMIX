// Трава — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 18,
      en: "GRASS",
      uk: "ТРАВА",
      tile: 7,
      hex: "#6ba83d",
      parent: 1,
      rgb: [0.41961, 0.65882, 0.23922]
    },
    // Міцність, дозволені дії, коефіцієнти шкоди та участь у фізиці конструкцій.
    physics: {
      hp: 65,
      diggable: true,
      knife: 1,
      shovel: 1.2,
      bullet: 1.2,
      explosion: 1.15,
      structural: true,
      buildable: true
    }
  };
  if (typeof registerBlock === 'function') registerBlock(definition);
  if (typeof module !== 'undefined' && module.exports) module.exports = definition;
})();
