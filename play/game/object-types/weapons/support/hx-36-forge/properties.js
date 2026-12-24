// HX36: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("hx36", {
  "catalog": [
    "HX-36 FORGE",
    190
  ],
  "stats": {
    "hp": 125,
    "armor": 75,
    "speed": 4.7,
    "gun": "HX36",
    "cap": 60,
    "dmg": 25,
    "rate": 0.1
  },
  "damage": 29,
  "range": 48,
  "spreadBase": 0.027,
  "recoilBase": 0.01,
  "reloadBase": 3.25,
  "reloadVisual": {"clip": "heavy", "magazineOffset": [-0.13, -0.55, -0.19], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": false, "skipTopContact": false},
  "rendering": {"meshSpec": [1.42, 0.81, 0.49, -1.49, 0.39, 0.34, "box"], "grips": {"model": [-0.34, 0.92], "joint": [-0.49, 0.82], "soldier": [-0.3, 0.9]}},
  ...createFirearmBehavior("hx36", "primary")
});
