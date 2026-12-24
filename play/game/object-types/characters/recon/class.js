// Снайпер: власні характеристики, доступне спорядження, зовнішність.
'use strict';
const reconClass = {
  combat: {"name": "Recon", "weapons": ["vx19", "vx10", "vx24", "vx90", "vx42", "vx55", "vx62", "vx91"], "armor": 25},
  kit: {
    grenades: 2, special: 1, blocks: 20,
    knife: Object.freeze(["bx06", "bx01", "bx04", "bx08", "bx02", "bx03", "bx05", "bx07", "bx09", "bx10", "bx11"]),
    grenade: Object.freeze(["gx02", "gx03", "gx01", "gx04"]),
    specials: ["qx03", "qx01"]
  },
  look: {"label": ["SNIPER, HOOD & OPTICS", "СНАЙПЕР, КАПЮШОН ТА ОПТИКА"], "accent": [0.36, 0.48, 0.35], "helmet": [0.19, 0.26, 0.2]},
  backPouchForExtraSkins: false,
  customMedicSkins: [],
  movement: characterMovement,
  ...reconAbility
};
