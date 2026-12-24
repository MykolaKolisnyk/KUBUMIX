// KX07: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("kx07", {
  "catalog": [
    "KX-07 RIME",
    105
  ],
  "stats": {
    "hp": 100,
    "armor": 0,
    "speed": 5.7,
    "gun": "KX07",
    "cap": 30,
    "dmg": 31,
    "rate": 0.15
  },
  "damage": 34,
  "range": 62,
  "spreadBase": 0.018,
  "recoilBase": 0.012,
  "reloadBase": 2.3,
  "reloadVisual": {"clip": "rifle", "magazineOffset": [-0.08, -0.79, -0.15], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": false, "skipTopContact": false},
  "rendering": {"meshSpec": [1.12, 0.65, 0.48, -1.43, 0.33, 0.27, "wood"], "grips": {"model": [-0.34, 0.79], "combat": [-0.32, 0.76]}},
  ...createFirearmBehavior("kx07", "primary")
});
