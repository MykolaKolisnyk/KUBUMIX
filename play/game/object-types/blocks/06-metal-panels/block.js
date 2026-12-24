// Металеві панелі — власний матеріал та параметри взаємодії.
'use strict';
(() => {
  const definition = {
    material: {
      id: 6,
      en: "METAL PANELS",
      uk: "МЕТАЛЕВІ ПАНЕЛІ",
      tile: 4,
      hex: "#4d758a",
      parent: 6,
      rgb: [0.30196, 0.45882, 0.54118]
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
    },
    // Відповідність старим картам, які зберігали базовий ID.
    legacy(map, tree) {
      const winter = [1, 15, 28, 37].includes(map);
      return map === 14 ? 24 : winter ? 23 : 6;
    }
  };
  if (typeof registerBlock === 'function') registerBlock(definition);
  if (typeof module !== 'undefined' && module.exports) module.exports = definition;
})();
