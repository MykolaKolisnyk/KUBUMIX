// VX19: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("vx19", {
  "catalog": [
    "VX-19 OSPREY",
    0
  ],
  "stats": {
    "hp": 100,
    "armor": 0,
    "speed": 5.4,
    "gun": "VX19",
    "cap": 10,
    "dmg": 45,
    "rate": 0.42
  },
  "damage": 55,
  "range": 85,
  "spreadBase": 0.01,
  "recoilBase": 0.014,
  "reloadBase": 2.55,
  "reloadVisual": {"clip": "long", "magazineOffset": [-0.08, -0.79, -0.15], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": false, "skipTopContact": false},
  "rendering": {"meshSpec": [1.12, 1, 0.96, -1.6, 0.25, 0.23, "wood"], "grips": {"model": [-0.34, 0.86]}},
  "sniperOptic": ["OSPREY",1.19,0.062,0.082,0.112,1,[0.22,0.27,0.3],"three"],
  ...createFirearmBehavior("vx19", "primary")
});
