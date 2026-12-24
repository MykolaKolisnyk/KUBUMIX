// Інженер: власні характеристики, доступне спорядження, зовнішність.
'use strict';
const engineerClass = {
  combat: {"name": "Engineer", "weapons": ["ex08", "ex11", "ex16", "ex24", "ex32", "ex44", "ex60"], "armor": 40},
  kit: {
    grenades: 2, special: 2, blocks: 20,
    knife: Object.freeze(["bx06", "bx01", "bx09", "bx02", "bx03", "bx04", "bx05", "bx07", "bx08", "bx10", "bx11"]),
    grenade: Object.freeze(["gx04", "gx01", "gx02", "gx03"]),
    specials: ["qx02", "qx01", "qx03", "lx80"]
  },
  look: {"label": ["ENGINEER, TOOL BELT & VISOR", "ІНЖЕНЕР, ІНСТРУМЕНТИ ТА ОКУЛЯРИ"], "accent": [0.82, 0.57, 0.18], "helmet": [0.35, 0.3, 0.19]},
  backPouchForExtraSkins: false,
  customMedicSkins: [],
  movement: characterMovement,
  ...engineerAbility
};
