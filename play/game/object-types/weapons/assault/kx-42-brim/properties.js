// KX42: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("kx42", {
  "catalog": [
    "KX-42 BRIM",
    0
  ],
  "stats": {
    "hp": 100,
    "armor": 0,
    "speed": 5.6,
    "gun": "KX42",
    "cap": 25,
    "dmg": 33,
    "rate": 0.14
  },
  "damage": 33,
  "range": 60,
  "spreadBase": 0.019,
  "recoilBase": 0.011,
  "reloadBase": 2.3,
  "reloadVisual": {"clip": "rifle", "magazineOffset": [-0.08, -0.79, -0.15], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": false, "skipTopContact": false},
  "rendering": {"meshSpec": [1.31, 0.8, 0.53, -1.6, 0.36, 0.31, "optic"], "grips": {"model": [-0.34, 0.96]}},
  ...createFirearmBehavior("kx42", "primary")
});
