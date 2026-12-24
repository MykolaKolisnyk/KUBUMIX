// VX10: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("vx10", {
  "catalog": [
    "VX-10 SLATE",
    0
  ],
  "stats": {
    "hp": 100,
    "armor": 0,
    "speed": 5.9,
    "gun": "VX10",
    "cap": 20,
    "dmg": 39,
    "rate": 0.29
  },
  "damage": 43,
  "range": 65,
  "spreadBase": 0.008,
  "recoilBase": 0.013,
  "reloadBase": 1.95,
  "reloadVisual": {"clip": "long", "magazineOffset": [-0.08, -0.79, -0.15], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": false, "skipTopContact": false},
  "rendering": {"meshSpec": [1.3, 0.79, 0.72, -1.52, 0.25, 0.23, "wood"], "grips": {"model": [-0.34, 0.88], "joint": [-0.45, 0.9], "soldier": [-0.3, 0.94]}},
  "sniperOptic": ["SLATE",0.94,0.064,0.088,0.088,1,[0.22,0.27,0.3],"duplex"],
  ...createFirearmBehavior("vx10", "primary")
});
