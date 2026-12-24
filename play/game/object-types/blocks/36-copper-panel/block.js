// Мідна панель — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 36,
      en: "COPPER PANEL",
      uk: "МІДНА ПАНЕЛЬ",
      tile: 4,
      hex: "#a36a43",
      parent: 6,
      rgb: [0.63922, 0.41569, 0.26275]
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
