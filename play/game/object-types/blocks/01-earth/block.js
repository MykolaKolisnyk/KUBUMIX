// Ґрунт — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 1,
      en: "EARTH",
      uk: "ҐРУНТ",
      tile: 11,
      hex: "#938b62",
      parent: 1,
      rgb: [0.57647, 0.5451, 0.38431]
    },
    // Міцність, дозволені дії, коефіцієнти шкоди та участь у фізиці конструкцій.
    physics: {
      hp: 65,
      diggable: true,
      knife: 1,
      shovel: 1.2,
      bullet: 1.2,
      explosion: 1.15,
      structural: true,
      buildable: true
    },
    // Відповідність старим картам, які зберігали базовий ID.
    legacy(map, tree) {
      const winter = [1, 15, 28, 37].includes(map);
      return winter ? 19 : [2, 5, 9, 18, 24, 26].includes(map) ? 18 : [3, 14, 19, 20, 27].includes(map) ? 20 : 1;
    }
  };
  if (typeof registerBlock === 'function') registerBlock(definition);
  if (typeof module !== 'undefined' && module.exports) module.exports = definition;
})();
