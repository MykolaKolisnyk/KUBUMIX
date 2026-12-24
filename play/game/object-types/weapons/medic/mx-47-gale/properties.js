// MX47: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("mx47", {
  "catalog": [
    "MX-47 GALE",
    0
  ],
  "stats": {
    "hp": 100,
    "armor": 0,
    "speed": 6.2,
    "gun": "MX47",
    "cap": 40,
    "dmg": 21,
    "rate": 0.085
  },
  "damage": 21,
  "range": 36,
  "spreadBase": 0.018,
  "recoilBase": 0.009,
  "reloadBase": 1.7,
  "reloadVisual": {"clip": "rifle", "magazineOffset": [-0.08, -0.79, -0.15], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": false, "skipTopContact": false},
  "rendering": {"meshSpec": [0.8, 0.24, 0.22, -0.95, 0.4, 0.34, "bull"]},
  ...createFirearmBehavior("mx47", "primary")
});
