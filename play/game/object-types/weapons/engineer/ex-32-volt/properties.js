// EX32: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("ex32", {
  "catalog": [
    "EX-32 VOLT",
    0
  ],
  "stats": {
    "hp": 100,
    "armor": 0,
    "speed": 5.3,
    "gun": "EX32",
    "cap": 10,
    "dmg": 54,
    "rate": 0.36
  },
  "damage": 43,
  "range": 25,
  "spreadBase": 0.04,
  "recoilBase": 0.017,
  "reloadBase": 2.5,
  "reloadVisual": {"clip": "rifle", "magazineOffset": [-0.08, -0.79, -0.15], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": false, "skipTopContact": false},
  "rendering": {"meshSpec": [1.2, 0.79, 0.45, -1.39, 0.34, 0.31, "box"], "grips": {"model": [-0.34, 0.9]}},
  ...createFirearmBehavior("ex32", "primary")
});
