// Світлий бетон — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 35,
      en: "LIGHT CONCRETE",
      uk: "СВІТЛИЙ БЕТОН",
      tile: 2,
      hex: "#b8b9b1",
      parent: 7,
      rgb: [0.72157, 0.72549, 0.69412]
    },
    // Міцність, дозволені дії, коефіцієнти шкоди та участь у фізиці конструкцій.
    physics: {
      hp: 140,
      diggable: true,
      knife: 0.76,
      shovel: 0.75,
      bullet: 0.82,
      explosion: 0.9,
      structural: true,
      buildable: true
    }
  };
  if (typeof registerBlock === 'function') registerBlock(definition);
  if (typeof module !== 'undefined' && module.exports) module.exports = definition;
})();
