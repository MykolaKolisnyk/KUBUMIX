// MX30: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("mx30", {
  "catalog": [
    "MX-30 PRISM",
    0
  ],
  "stats": {
    "hp": 100,
    "armor": 0,
    "speed": 6.15,
    "gun": "MX30",
    "cap": 50,
    "dmg": 20,
    "rate": 0.082
  },
  "damage": 20,
  "range": 38,
  "spreadBase": 0.031,
  "recoilBase": 0.006,
  "reloadBase": 2.15,
  "reloadVisual": {"clip": "top", "magazineOffset": [-0.1, 0.36, -0.22], "magazineAngle": -0.2, "magazineContactX": 0.4, "pump": false, "skipTopContact": false},
  "rendering": {"meshSpec": [1.32, 0.21, 0.18, -1.33, 0.39, 0.34, "bull"], "grips": {"model": [0.12, 0.72]}},
  ...createFirearmBehavior("mx30", "primary")
});
