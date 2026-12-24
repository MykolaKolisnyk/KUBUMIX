// KX12: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("kx12", {
  "catalog": [
    "KX-12 EMBER",
    80
  ],
  "stats": {
    "hp": 100,
    "armor": 50,
    "speed": 5.9,
    "gun": "KX12",
    "cap": 30,
    "dmg": 28,
    "rate": 0.112
  },
  "damage": 28,
  "range": 48,
  "spreadBase": 0.018,
  "recoilBase": 0.009,
  "reloadBase": 1.85,
  "reloadVisual": {"clip": "rifle", "magazineOffset": [-0.08, -0.79, -0.15], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": false, "skipTopContact": false},
  "rendering": {"meshSpec": [1.1, 0.68, 0.38, -1.39, 0.32, 0.27, "optic"], "grips": {"model": [-0.34, 0.82], "joint": [-0.29, 0.72], "soldier": [-0.3, 0.72]}},
  ...createFirearmBehavior("kx12", "primary")
});
