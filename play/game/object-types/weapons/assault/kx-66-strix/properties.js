// KX66: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("kx66", {
  "catalog": [
    "KX-66 STRIX",
    0
  ],
  "stats": {
    "hp": 100,
    "armor": 0,
    "speed": 5.7,
    "gun": "KX66",
    "cap": 24,
    "dmg": 38,
    "rate": 0.14
  },
  "damage": 38,
  "range": 58,
  "spreadBase": 0.018,
  "recoilBase": 0.009,
  "reloadBase": 2.3,
  "reloadVisual": {"clip": "rifle", "magazineOffset": [-0.08, -0.79, -0.15], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": false, "skipTopContact": false},
  "rendering": {"meshSpec": [1.18, 0.88, 0.32, -1.35, 0.35, 0.32, "wood"]},
  ...createFirearmBehavior("kx66", "primary")
});
