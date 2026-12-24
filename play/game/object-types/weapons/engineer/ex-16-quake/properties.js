// EX16: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("ex16", {
  "catalog": [
    "EX-16 QUAKE",
    100
  ],
  "stats": {
    "hp": 110,
    "armor": 45,
    "speed": 5.4,
    "gun": "EX16",
    "cap": 8,
    "dmg": 58,
    "rate": 0.56
  },
  "damage": 58,
  "range": 23,
  "spreadBase": 0.045,
  "recoilBase": 0.017,
  "reloadBase": 2.85,
  "reloadVisual": {"clip": "pump", "magazineOffset": [-0.08, -0.79, -0.15], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": true, "skipTopContact": false},
  "rendering": {"meshSpec": [0.99, 0.76, 0.42, -1.36, 0.3, 0.25, "pump"], "grips": {"model": [-0.34, 0.84], "expanded": [-0.35, 0.86]}},
  ...createFirearmBehavior("ex16", "primary")
});
