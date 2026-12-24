// Медик: власні характеристики, доступне спорядження, зовнішність.
'use strict';
const medicClass = {
  combat: {"name": "Medic", "weapons": ["mx05", "mx09", "mx13", "mx21", "mx30", "mx38", "mx47"], "armor": 25},
  kit: {
    grenades: 2, special: 1, blocks: 20,
    knife: Object.freeze(["bx06", "bx01", "bx02", "bx04", "bx03", "bx05", "bx07", "bx08", "bx09", "bx10", "bx11"]),
    grenade: Object.freeze(["gx02", "gx03", "gx01", "gx04"]),
    specials: ["qx03", "qx01"]
  },
  look: {"label": ["MEDIC, FIRST-AID BAG", "МЕДИК, АПТЕЧКА"], "accent": [0.91, 0.9, 0.82], "helmet": [0.72, 0.75, 0.72]},
  backPouchForExtraSkins: true,
  customMedicSkins: [13, 18, 21, 24, 29, 34],
  movement: characterMovement,
  ...medicAbility
};
