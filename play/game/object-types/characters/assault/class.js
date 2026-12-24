// Штурмовик: власні характеристики, доступне спорядження, зовнішність.
'use strict';
const assaultClass = {
  combat: {"name": "Assault", "weapons": ["kx07", "kx12", "kx18", "kx24", "kx31", "kx42", "kx50", "kx66", "kx77"], "armor": 50},
  kit: {
    grenades: 2, special: 1, blocks: 20,
    knife: Object.freeze(["bx06", "bx01", "bx03", "bx02", "bx04", "bx05", "bx07", "bx08", "bx09", "bx10", "bx11"]),
    grenade: Object.freeze(["gx01", "gx02", "gx03", "gx04"]),
    specials: ["qx01", "lx10", "lx60"]
  },
  look: {"label": ["RIFLEMAN, TACTICAL VEST", "ШТУРМОВИК, ТАКТИЧНИЙ ЖИЛЕТ"], "accent": [0.65, 0.57, 0.39], "helmet": [0.22, 0.27, 0.24]},
  backPouchForExtraSkins: true,
  customMedicSkins: [],
  movement: characterMovement,
  ...assaultAbility
};
