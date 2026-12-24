// VX62: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("vx62", {
  "catalog": [
    "VX-62 SPIRE",
    0
  ],
  "stats": {
    "hp": 100,
    "armor": 0,
    "speed": 5.1,
    "gun": "VX62",
    "cap": 6,
    "dmg": 68,
    "rate": 0.88
  },
  "damage": 68,
  "range": 110,
  "spreadBase": 0.018,
  "recoilBase": 0.009,
  "reloadBase": 2.9,
  "reloadVisual": {"clip": "long", "magazineOffset": [-0.08, -0.79, -0.15], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": false, "skipTopContact": false},
  "rendering": {"meshSpec": [1.08, 1.14, 1.2, -1.68, 0.22, 0.22, "scope"]},
  "sniperOptic": ["SPIRE",1.04,0.081,0.122,0.107,2,[0.23,0.27,0.3],"bracket"],
  ...createFirearmBehavior("vx62", "primary")
});
