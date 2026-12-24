// Квадратна бруківка — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 26,
      en: "SQUARE PAVING",
      uk: "КВАДРАТНА БРУКІВКА",
      tile: 22,
      hex: "#8d9194",
      parent: 4,
      rgb: [0.55294, 0.56863, 0.58039]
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
