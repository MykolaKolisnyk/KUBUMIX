// EX11: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("ex11", {
  "catalog": [
    "EX-11 CINDER",
    90
  ],
  "stats": {
    "hp": 100,
    "armor": 40,
    "speed": 5.8,
    "gun": "EX11",
    "cap": 30,
    "dmg": 25,
    "rate": 0.115
  },
  "damage": 27,
  "range": 42,
  "spreadBase": 0.029,
  "recoilBase": 0.009,
  "reloadBase": 1.7,
  "reloadVisual": {"clip": "rifle", "magazineOffset": [-0.08, -0.79, -0.15], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": false, "skipTopContact": false},
  "rendering": {"meshSpec": [1.06, 0.53, 0.32, -1.22, 0.31, 0.27, "wood"], "grips": {"model": [-0.34, 0.73], "joint": [-0.33, 0.8], "soldier": [-0.3, 0.76]}},
  ...createFirearmBehavior("ex11", "primary")
});
