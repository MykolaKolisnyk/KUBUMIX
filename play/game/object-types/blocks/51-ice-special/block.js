// Крижаний — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 51,
      en: "ICE",
      uk: "КРИЖАНИЙ",
      tile: 0,
      hex: "#70b5d8",
      parent: 8,
      rgb: [0.4392156862745098, 0.7098039215686275, 0.8470588235294118]
    },
    // Міцність, дозволені дії, коефіцієнти шкоди та участь у фізиці конструкцій.
    physics: {
      hp: 85,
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
