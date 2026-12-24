// Оливковий метал — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 42,
      en: "OLIVE METAL",
      uk: "ОЛИВКОВИЙ МЕТАЛ",
      tile: 4,
      hex: "#6d7652",
      parent: 6,
      rgb: [0.42745, 0.46275, 0.32157]
    },
    // Міцність, дозволені дії, коефіцієнти шкоди та участь у фізиці конструкцій.
    physics: {
      hp: 145,
      diggable: true,
      knife: 0.6,
      shovel: 0.58,
      bullet: 0.68,
      explosion: 0.8,
      structural: true,
      buildable: true
    }
  };
  if (typeof registerBlock === 'function') registerBlock(definition);
  if (typeof module !== 'undefined' && module.exports) module.exports = definition;
})();
