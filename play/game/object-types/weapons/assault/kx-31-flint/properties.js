// KX31: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("kx31", {
  "catalog": [
    "KX-31 FLINT",
    0
  ],
  "stats": {
    "hp": 100,
    "armor": 0,
    "speed": 5.9,
    "gun": "KX31",
    "cap": 30,
    "dmg": 29,
    "rate": 0.105
  },
  "damage": 30,
  "range": 55,
  "spreadBase": 0.017,
  "recoilBase": 0.008,
  "reloadBase": 2.05,
  "reloadVisual": {"clip": "rifle", "magazineOffset": [-0.08, -0.79, -0.15], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": false, "skipTopContact": false},
  "rendering": {"meshSpec": [1.16, 0.75, 0.4, -1.48, 0.32, 0.28, "optic"], "grips": {"model": [-0.34, 0.86]}},
  ...createFirearmBehavior("kx31", "primary")
});
