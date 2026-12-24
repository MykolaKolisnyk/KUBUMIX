// HX25: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("hx25", {
  "catalog": [
    "HX-25 TEMPEST",
    0
  ],
  "stats": {
    "hp": 100,
    "armor": 0,
    "speed": 4.85,
    "gun": "HX25",
    "cap": 75,
    "dmg": 26,
    "rate": 0.105
  },
  "damage": 28,
  "range": 54,
  "spreadBase": 0.027,
  "recoilBase": 0.011,
  "reloadBase": 3.6,
  "reloadVisual": {"clip": "heavy", "magazineOffset": [-0.13, -0.55, -0.19], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": false, "skipTopContact": false},
  "rendering": {"meshSpec": [1.53, 0.79, 0.61, -1.53, 0.42, 0.39, "box"], "grips": {"model": [-0.34, 1]}},
  ...createFirearmBehavior("hx25", "primary")
});
