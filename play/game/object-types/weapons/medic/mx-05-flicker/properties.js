// MX05: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("mx05", {
  "catalog": [
    "MX-05 FLICKER",
    0
  ],
  "stats": {
    "hp": 100,
    "armor": 0,
    "speed": 6.2,
    "gun": "MX05",
    "cap": 30,
    "dmg": 23,
    "rate": 0.095
  },
  "damage": 23,
  "range": 38,
  "spreadBase": 0.028,
  "recoilBase": 0.006,
  "reloadBase": 1.85,
  "reloadVisual": {"clip": "rifle", "magazineOffset": [-0.08, -0.79, -0.15], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": false, "skipTopContact": false},
  "rendering": {"meshSpec": [0.91, 0.39, 0.31, -1.16, 0.29, 0.23, "short"], "grips": {"model": [-0.34, 0.54]}},
  ...createFirearmBehavior("mx05", "primary")
});
