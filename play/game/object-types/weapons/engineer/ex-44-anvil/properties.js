// EX44: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("ex44", {
  "catalog": [
    "EX-44 ANVIL",
    0
  ],
  "stats": {
    "hp": 100,
    "armor": 0,
    "speed": 5.65,
    "gun": "EX44",
    "cap": 7,
    "dmg": 64,
    "rate": 0.67
  },
  "damage": 62,
  "range": 24,
  "spreadBase": 0.043,
  "recoilBase": 0.019,
  "reloadBase": 2.85,
  "reloadVisual": {"clip": "pump", "magazineOffset": [-0.08, -0.79, -0.15], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": true, "skipTopContact": false},
  "rendering": {"meshSpec": [1.05, 0.77, 0.62, -1.37, 0.34, 0.31, "pump"]},
  ...createFirearmBehavior("ex44", "primary")
});
