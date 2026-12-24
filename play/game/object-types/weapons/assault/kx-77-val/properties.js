// KX77: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("kx77", {
  "catalog": [
    "KX-77 VAL",
    0
  ],
  "stats": {
    "hp": 100,
    "armor": 0,
    "speed": 5.7,
    "gun": "KX77",
    "cap": 20,
    "dmg": 30,
    "rate": 0.1
  },
  "damage": 30,
  "range": 48,
  "spreadBase": 0.018,
  "recoilBase": 0.009,
  "reloadBase": 2.1,
  "reloadVisual": {"clip": "rifle", "magazineOffset": [-0.08, -0.79, -0.15], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": false, "skipTopContact": false},
  "rendering": {"meshSpec": [1.05, 0.54, 0.58, -1.35, 0.29, 0.27, "optic"]},
  ...createFirearmBehavior("kx77", "primary")
});
