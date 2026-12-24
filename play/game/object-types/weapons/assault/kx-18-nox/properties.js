// KX18: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("kx18", {
  "catalog": [
    "KX-18 NOX",
    145
  ],
  "stats": {
    "hp": 100,
    "armor": 0,
    "speed": 6,
    "gun": "KX18",
    "cap": 30,
    "dmg": 24,
    "rate": 0.095
  },
  "damage": 29,
  "range": 55,
  "spreadBase": 0.018,
  "recoilBase": 0.009,
  "reloadBase": 2.4,
  "reloadVisual": {"clip": "rifle", "magazineOffset": [-0.21, -0.62, -0.15], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": false, "skipTopContact": false},
  "rendering": {"meshSpec": [1.48, 0.45, 0.43, -1.4, 0.39, 0.3, "bull"], "grips": {"model": [0.12, 0.93], "combat": [0.03, 0.65]}},
  ...createFirearmBehavior("kx18", "primary")
});
