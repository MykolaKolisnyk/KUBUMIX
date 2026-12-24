// Темний камінь — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 34,
      en: "DARK STONE",
      uk: "ТЕМНИЙ КАМІНЬ",
      tile: 22,
      hex: "#45474b",
      parent: 4,
      rgb: [0.27059, 0.27843, 0.29412]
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
