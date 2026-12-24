// MX13: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("mx13", {
  "catalog": [
    "MX-13 SHADE",
    115
  ],
  "stats": {
    "hp": 95,
    "armor": 30,
    "speed": 6.35,
    "gun": "MX13",
    "cap": 40,
    "dmg": 17,
    "rate": 0.07
  },
  "damage": 19,
  "range": 32,
  "spreadBase": 0.033,
  "recoilBase": 0.009,
  "reloadBase": 1.7,
  "reloadVisual": {"clip": "rifle", "magazineOffset": [-0.08, -0.79, -0.15], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": false, "skipTopContact": false},
  "rendering": {"meshSpec": [0.87, 0.43, 0.25, -0.96, 0.28, 0.23, "short"], "grips": {"model": [-0.34, 0.58], "expanded": [-0.31, 0.57]}},
  ...createFirearmBehavior("mx13", "primary")
});
