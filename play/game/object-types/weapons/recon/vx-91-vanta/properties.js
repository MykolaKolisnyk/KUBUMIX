// VX91: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("vx91", {
  "catalog": [
    "VX-91 VANTA",
    0
  ],
  "stats": {
    "hp": 100,
    "armor": 0,
    "speed": 5.1,
    "gun": "VX91",
    "cap": 5,
    "dmg": 110,
    "rate": 1.35
  },
  "damage": 110,
  "range": 115,
  "spreadBase": 0.005,
  "recoilBase": 0.009,
  "reloadBase": 3,
  "reloadVisual": {"clip": "long", "magazineOffset": [-0.08, -0.79, -0.15], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": false, "skipTopContact": false},
  "rendering": {"meshSpec": [1.39, 0.86, 1.14, -1.67, 0.32, 0.3, "scope"], "grips": {"model": [-0.34, 0.98]}},
  "sniperOptic": ["VANTA",1.14,0.084,0.106,0.141,3,[0.14,0.17,0.2],"diamond"],
  ...createFirearmBehavior("vx91", "primary"),
  ...vx91Behavior
});
