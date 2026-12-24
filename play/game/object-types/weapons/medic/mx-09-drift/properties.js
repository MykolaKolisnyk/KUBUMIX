// MX09: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("mx09", {
  "catalog": [
    "MX-09 DRIFT",
    65
  ],
  "stats": {
    "hp": 110,
    "armor": 25,
    "speed": 6.2,
    "gun": "MX09",
    "cap": 32,
    "dmg": 22,
    "rate": 0.085
  },
  "damage": 21,
  "range": 35,
  "spreadBase": 0.03,
  "recoilBase": 0.006,
  "reloadBase": 1.45,
  "reloadVisual": {"clip": "rifle", "magazineOffset": [-0.08, -0.79, -0.15], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": false, "skipTopContact": false},
  "rendering": {"meshSpec": [0.93, 0.36, 0.25, -1.05, 0.3, 0.26, "short"], "grips": {"model": [-0.34, 0.58], "joint": [-0.34, 0.7], "soldier": [-0.3, 0.62]}},
  ...createFirearmBehavior("mx09", "primary")
});
