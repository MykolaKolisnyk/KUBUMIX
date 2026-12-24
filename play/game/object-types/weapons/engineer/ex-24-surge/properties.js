// EX24: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("ex24", {
  "catalog": [
    "EX-24 SURGE",
    0
  ],
  "stats": {
    "hp": 100,
    "armor": 0,
    "speed": 5.65,
    "gun": "EX24",
    "cap": 8,
    "dmg": 61,
    "rate": 0.64
  },
  "damage": 63,
  "range": 24,
  "spreadBase": 0.043,
  "recoilBase": 0.019,
  "reloadBase": 2.8,
  "reloadVisual": {"clip": "pump", "magazineOffset": [-0.08, -0.79, -0.15], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": true, "skipTopContact": false},
  "rendering": {"meshSpec": [0.91, 0.88, 0.74, -1.51, 0.27, 0.24, "pump"], "grips": {"model": [-0.34, 0.82]}},
  ...createFirearmBehavior("ex24", "primary")
});
