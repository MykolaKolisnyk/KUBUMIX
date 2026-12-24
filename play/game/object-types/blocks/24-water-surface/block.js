// Водна поверхня — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 24,
      en: "WATER SURFACE",
      uk: "ВОДНА ПОВЕРХНЯ",
      tile: 15,
      hex: "#3990cb",
      parent: 6,
      rgb: [0.22353, 0.56471, 0.79608],
      // Резервний відтінок, якщо бібліотека GLB не завантажилась.
      terrainTint: [0.2, 0.48, 0.58]
    },
    // Міцність, дозволені дії, коефіцієнти шкоди та участь у фізиці конструкцій.
    physics: {
      hp: Infinity,
      diggable: false,
      knife: 0.6,
      shovel: 0.58,
      bullet: 0.68,
      explosion: 0.8,
      structural: false,
      buildable: true
    }
  };
  if (typeof registerBlock === 'function') registerBlock(definition);
  if (typeof module !== 'undefined' && module.exports) module.exports = definition;
})();
