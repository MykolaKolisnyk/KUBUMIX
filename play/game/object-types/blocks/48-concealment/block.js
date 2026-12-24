// Маскувальний — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 48,
      en: "CONCEALMENT",
      uk: "МАСКУВАЛЬНИЙ",
      tile: 0,
      hex: "#657d4b",
      parent: 8,
      rgb: [0.396078431372549, 0.49019607843137253, 0.29411764705882354]
    },
    // Міцність, дозволені дії, коефіцієнти шкоди та участь у фізиці конструкцій.
    physics: {
      hp: 90,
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
