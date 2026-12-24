// KX24: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("kx24", {
  "catalog": [
    "KX-24 TALON",
    135
  ],
  "stats": {
    "hp": 100,
    "armor": 45,
    "speed": 5.7,
    "gun": "KX24",
    "cap": 30,
    "dmg": 30,
    "rate": 0.145
  },
  "damage": 32,
  "range": 55,
  "spreadBase": 0.018,
  "recoilBase": 0.009,
  "reloadBase": 2.15,
  "reloadVisual": {"clip": "rifle", "magazineOffset": [-0.08, -0.79, -0.15], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": false, "skipTopContact": false},
  "rendering": {"meshSpec": [1.18, 0.77, 0.43, -1.43, 0.33, 0.29, "optic"], "grips": {"model": [-0.34, 0.87], "expanded": [-0.35, 0.84]}},
  ...createFirearmBehavior("kx24", "primary")
});
