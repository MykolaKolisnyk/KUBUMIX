// EX08: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("ex08", {
  "catalog": [
    "EX-08 SHARD",
    115
  ],
  "stats": {
    "hp": 100,
    "armor": 0,
    "speed": 5.6,
    "gun": "EX08",
    "cap": 6,
    "dmg": 72,
    "rate": 0.8
  },
  "damage": 70,
  "range": 24,
  "spreadBase": 0.047,
  "recoilBase": 0.02,
  "reloadBase": 3.2,
  "reloadVisual": {"clip": "pump", "magazineOffset": [-0.08, -0.79, -0.15], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": true, "skipTopContact": false},
  "rendering": {"meshSpec": [1.05, 0.81, 0.62, -1.45, 0.29, 0.26, "pump"], "grips": {"model": [-0.34, 0.91], "combat": [-0.46, 0.9]}},
  ...createFirearmBehavior("ex08", "primary")
});
