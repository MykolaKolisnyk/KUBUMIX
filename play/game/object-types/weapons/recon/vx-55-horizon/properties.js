// VX55: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("vx55", {
  "catalog": [
    "VX-55 HORIZON",
    0
  ],
  "stats": {
    "hp": 100,
    "armor": 0,
    "speed": 5.1,
    "gun": "VX55",
    "cap": 7,
    "dmg": 64,
    "rate": 0.92
  },
  "damage": 67,
  "range": 110,
  "spreadBase": 0.006,
  "recoilBase": 0.017,
  "reloadBase": 3.15,
  "reloadVisual": {"clip": "long", "magazineOffset": [-0.08, -0.79, -0.15], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": false, "skipTopContact": false},
  "rendering": {"meshSpec": [1.48, 0.91, 1.18, -1.73, 0.32, 0.29, "scope"]},
  "sniperOptic": ["HORIZON",1.11,0.084,0.112,0.145,3,[0.27,0.3,0.32],"tree"],
  ...createFirearmBehavior("vx55", "primary")
});
