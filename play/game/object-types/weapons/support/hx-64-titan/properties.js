// HX64: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("hx64", {
  "catalog": [
    "HX-64 TITAN",
    0
  ],
  "stats": {
    "hp": 100,
    "armor": 0,
    "speed": 4.85,
    "gun": "HX64",
    "cap": 64,
    "dmg": 27,
    "rate": 0.11
  },
  "damage": 32,
  "range": 58,
  "spreadBase": 0.026,
  "recoilBase": 0.012,
  "reloadBase": 3.45,
  "reloadVisual": {"clip": "heavy", "magazineOffset": [-0.13, -0.55, -0.19], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": false, "skipTopContact": false},
  "rendering": {"meshSpec": [1.4, 0.84, 0.79, -1.62, 0.43, 0.42, "box"]},
  ...createFirearmBehavior("hx64", "primary")
});
