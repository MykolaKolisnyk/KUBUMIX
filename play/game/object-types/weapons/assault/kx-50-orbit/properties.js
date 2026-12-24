// KX50: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("kx50", {
  "catalog": [
    "KX-50 ORBIT",
    0
  ],
  "stats": {
    "hp": 100,
    "armor": 0,
    "speed": 5.9,
    "gun": "KX50",
    "cap": 28,
    "dmg": 30,
    "rate": 0.12
  },
  "damage": 31,
  "range": 52,
  "spreadBase": 0.018,
  "recoilBase": 0.01,
  "reloadBase": 2.15,
  "reloadVisual": {"clip": "rifle", "magazineOffset": [-0.08, -0.79, -0.15], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": false, "skipTopContact": false},
  "rendering": {"meshSpec": [1.23, 0.69, 0.48, -1.42, 0.34, 0.29, "optic"]},
  ...createFirearmBehavior("kx50", "primary")
});
