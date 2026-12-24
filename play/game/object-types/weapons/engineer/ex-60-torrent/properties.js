// EX60: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("ex60", {
  "catalog": [
    "EX-60 TORRENT",
    0
  ],
  "stats": {
    "hp": 100,
    "armor": 0,
    "speed": 5.3,
    "gun": "EX60",
    "cap": 9,
    "dmg": 48,
    "rate": 0.5
  },
  "damage": 48,
  "range": 26,
  "spreadBase": 0.018,
  "recoilBase": 0.009,
  "reloadBase": 2.5,
  "reloadVisual": {"clip": "rifle", "magazineOffset": [-0.08, -0.79, -0.15], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": false, "skipTopContact": false},
  "rendering": {"meshSpec": [0.95, 0.77, 0.4, -1.48, 0.39, 0.36, "box"]},
  ...createFirearmBehavior("ex60", "primary")
});
