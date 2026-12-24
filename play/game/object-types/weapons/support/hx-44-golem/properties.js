// HX44: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("hx44", {
  "catalog": [
    "HX-44 GOLEM",
    180
  ],
  "stats": {
    "hp": 115,
    "armor": 60,
    "speed": 5,
    "gun": "HX44",
    "cap": 48,
    "dmg": 27,
    "rate": 0.125
  },
  "damage": 31,
  "range": 52,
  "spreadBase": 0.024,
  "recoilBase": 0.009,
  "reloadBase": 3.1,
  "reloadVisual": {"clip": "heavy", "magazineOffset": [-0.08, -0.79, -0.15], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": false, "skipTopContact": false},
  "rendering": {"meshSpec": [1.41, 0.79, 0.52, -1.53, 0.38, 0.34, "box"], "grips": {"model": [-0.34, 0.91], "expanded": [-0.37, 0.92]}},
  ...createFirearmBehavior("hx44", "primary")
});
