// VX42: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("vx42", {
  "catalog": [
    "VX-42 FROST",
    0
  ],
  "stats": {
    "hp": 100,
    "armor": 0,
    "speed": 5.1,
    "gun": "VX42",
    "cap": 5,
    "dmg": 70,
    "rate": 1.2
  },
  "damage": 72,
  "range": 115,
  "spreadBase": 0.006,
  "recoilBase": 0.018,
  "reloadBase": 3,
  "reloadVisual": {"clip": "long", "magazineOffset": [-0.08, -0.79, -0.15], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": false, "skipTopContact": false},
  "rendering": {"meshSpec": [1.39, 0.86, 1.14, -1.67, 0.32, 0.3, "scope"], "grips": {"model": [-0.34, 0.98]}},
  "sniperOptic": ["FROST",1.1,0.075,0.103,0.132,2,[0.33,0.36,0.38],"fine"],
  ...createFirearmBehavior("vx42", "primary")
});
