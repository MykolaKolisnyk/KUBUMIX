// HX80: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("hx80", {
  "catalog": [
    "HX-80 COLOSSUS",
    0
  ],
  "stats": {
    "hp": 100,
    "armor": 0,
    "speed": 4.65,
    "gun": "HX80",
    "cap": 80,
    "dmg": 30,
    "rate": 0.13
  },
  "damage": 30,
  "range": 62,
  "spreadBase": 0.018,
  "recoilBase": 0.009,
  "reloadBase": 3.6,
  "reloadVisual": {"clip": "heavy", "magazineOffset": [-0.08, -0.79, -0.15], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": false, "skipTopContact": false},
  "rendering": {"meshSpec": [1.65, 0.9, 0.65, -1.65, 0.45, 0.46, "box"]},
  ...createFirearmBehavior("hx80", "primary")
});
