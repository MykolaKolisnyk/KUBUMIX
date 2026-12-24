// HX52: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("hx52", {
  "catalog": [
    "HX-52 GLACIER",
    0
  ],
  "stats": {
    "hp": 100,
    "armor": 0,
    "speed": 4.65,
    "gun": "HX52",
    "cap": 80,
    "dmg": 28,
    "rate": 0.125
  },
  "damage": 34,
  "range": 65,
  "spreadBase": 0.025,
  "recoilBase": 0.013,
  "reloadBase": 3.8,
  "reloadVisual": {"clip": "heavy", "magazineOffset": [-0.13, -0.55, -0.19], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": false, "skipTopContact": false},
  "rendering": {"meshSpec": [1.4, 1.03, 0.75, -1.59, 0.4, 0.35, "box"], "grips": {"model": [-0.34, 1]}},
  ...createFirearmBehavior("hx52", "primary")
});
