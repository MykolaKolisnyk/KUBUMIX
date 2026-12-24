// Укріплений — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 44,
      en: "REINFORCED",
      uk: "УКРІПЛЕНИЙ",
      tile: 4,
      hex: "#82959d",
      parent: 8,
      rgb: [0.5098039215686274, 0.5843137254901961, 0.615686274509804]
    },
    // Міцність, дозволені дії, коефіцієнти шкоди та участь у фізиці конструкцій.
    physics: {
      hp: 180,
      diggable: true,
      knife: 1,
      shovel: 1,
      bullet: 1,
      explosion: 1,
      structural: true,
      buildable: false
    }
  };
  if (typeof registerBlock === 'function') registerBlock(definition);
  if (typeof module !== 'undefined' && module.exports) module.exports = definition;
})();
