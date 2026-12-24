// MX21: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("mx21", {
  "catalog": [
    "MX-21 TRACE",
    120
  ],
  "stats": {
    "hp": 100,
    "armor": 0,
    "speed": 6.1,
    "gun": "MX21",
    "cap": 25,
    "dmg": 18,
    "rate": 0.065
  },
  "damage": 20,
  "range": 38,
  "spreadBase": 0.032,
  "recoilBase": 0.006,
  "reloadBase": 1.8,
  "reloadVisual": {"clip": "rifle", "magazineOffset": [-0.21, -0.62, -0.15], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": false, "skipTopContact": false},
  "rendering": {"meshSpec": [0.91, 0.37, 0.25, -1.02, 0.34, 0.26, "vector"], "grips": {"model": [-0.34, 0.56], "combat": [-0.23, 0.45]}},
  ...createFirearmBehavior("mx21", "primary")
});
