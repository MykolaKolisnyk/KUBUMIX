// Земля — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 16,
      en: "SUBSOIL",
      uk: "ЗЕМЛЯ",
      tile: 10,
      hex: "#99663d",
      parent: 16,
      rgb: [0.6, 0.4, 0.23922]
    },
    // Міцність, дозволені дії, коефіцієнти шкоди та участь у фізиці конструкцій.
    physics: {
      hp: 68,
      diggable: true,
      knife: 1,
      shovel: 1.2,
      bullet: 1.15,
      explosion: 1.15,
      structural: true,
      buildable: true
    }
  };
  if (typeof registerBlock === 'function') registerBlock(definition);
  if (typeof module !== 'undefined' && module.exports) module.exports = definition;
})();
