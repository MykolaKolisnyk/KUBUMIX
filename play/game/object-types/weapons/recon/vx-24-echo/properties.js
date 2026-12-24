// VX24: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("vx24", {
  "catalog": [
    "VX-24 ECHO",
    150
  ],
  "stats": {
    "hp": 95,
    "armor": 35,
    "speed": 5.8,
    "gun": "VX24",
    "cap": 18,
    "dmg": 43,
    "rate": 0.27
  },
  "damage": 48,
  "range": 58,
  "spreadBase": 0.009,
  "recoilBase": 0.012,
  "reloadBase": 2.5,
  "reloadVisual": {"clip": "long", "magazineOffset": [-0.08, -0.79, -0.15], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": false, "skipTopContact": false},
  "rendering": {"meshSpec": [1.26, 0.87, 0.61, -1.47, 0.29, 0.26, "scope"], "grips": {"model": [-0.34, 0.91], "expanded": [-0.34, 0.94]}},
  "sniperOptic": ["ECHO",1.08,0.071,0.105,0.097,2,[0.25,0.29,0.32],"ring"],
  ...createFirearmBehavior("vx24", "primary")
});
