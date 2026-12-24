// Амортизаційний — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 50,
      en: "CUSHION",
      uk: "АМОРТИЗАЦІЙНИЙ",
      tile: 11,
      hex: "#b57c35",
      parent: 8,
      rgb: [0.7098039215686275, 0.48627450980392156, 0.20784313725490197]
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
