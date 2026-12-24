// Осіннє листя — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 21,
      en: "AUTUMN FOLIAGE",
      uk: "ОСІННЄ ЛИСТЯ",
      tile: 5,
      hex: "#b07a2b",
      parent: 12,
      rgb: [0.6902, 0.47843, 0.16863]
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
    }
  };
  if (typeof registerBlock === 'function') registerBlock(definition);
  if (typeof module !== 'undefined' && module.exports) module.exports = definition;
})();
