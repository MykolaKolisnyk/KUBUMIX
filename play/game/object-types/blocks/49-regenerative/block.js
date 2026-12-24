// Регенеративний — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 49,
      en: "REGENERATIVE",
      uk: "РЕГЕНЕРАТИВНИЙ",
      tile: 4,
      hex: "#329575",
      parent: 8,
      rgb: [0.19607843137254902, 0.5843137254901961, 0.4588235294117647]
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
