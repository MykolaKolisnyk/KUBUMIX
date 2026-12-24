// MX38: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("mx38", {
  "catalog": [
    "MX-38 DASH",
    0
  ],
  "stats": {
    "hp": 100,
    "armor": 0,
    "speed": 6.2,
    "gun": "MX38",
    "cap": 32,
    "dmg": 22,
    "rate": 0.09
  },
  "damage": 22,
  "range": 36,
  "spreadBase": 0.03,
  "recoilBase": 0.006,
  "reloadBase": 1.9,
  "reloadVisual": {"clip": "rifle", "magazineOffset": [-0.08, -0.79, -0.15], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": false, "skipTopContact": false},
  "rendering": {"meshSpec": [0.88, 0.36, 0.27, -1.08, 0.3, 0.26, "short"]},
  ...createFirearmBehavior("mx38", "primary")
});
