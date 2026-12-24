// Підтримка: власні характеристики, доступне спорядження, зовнішність.
'use strict';
const supportClass = {
  combat: {"name": "Support", "weapons": ["hx25", "hx36", "hx44", "hx52", "hx64", "hx80"], "armor": 75},
  kit: {
    grenades: 3, special: 1, blocks: 20,
    knife: Object.freeze(["bx06", "bx01", "bx05", "bx07", "bx02", "bx03", "bx04", "bx08", "bx09", "bx10", "bx11"]),
    grenade: Object.freeze(["gx01", "gx04", "gx03", "gx02"]),
    specials: ["lx10", "qx01", "lx60", "lx80"]
  },
  look: {"label": ["SUPPORT, HEAVY ARMOR & AMMO", "ПІДТРИМКА, ВАЖКА БРОНЯ ТА НАБОЇ"], "accent": [0.32, 0.37, 0.4], "helmet": [0.12, 0.17, 0.21]},
  backPouchForExtraSkins: true,
  customMedicSkins: [],
  movement: characterMovement,
  ...supportAbility
};
