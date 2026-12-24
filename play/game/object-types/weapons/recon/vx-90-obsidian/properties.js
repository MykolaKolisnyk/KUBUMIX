// VX90: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("vx90", {
  "catalog": [
    "VX-90 OBSIDIAN",
    280
  ],
  "stats": {
    "hp": 100,
    "armor": 0,
    "speed": 4.9,
    "gun": "VX90",
    "cap": 5,
    "dmg": 300,
    "rate": 1.35
  },
  "damage": 100,
  "range": 140,
  "spreadBase": 0.005,
  "recoilBase": 0.02,
  "reloadBase": 3.4,
  "reloadVisual": {"clip": "heavy", "magazineOffset": [-0.13, -0.55, -0.19], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": false, "skipTopContact": false},
  "rendering": {"meshSpec": [1.52, 0.88, 1.02, -1.69, 0.39, 0.34, "scope"], "grips": {"model": [-0.34, 1.03], "combat": [-0.55, 0.95]}},
  "sniperOptic": ["OBSIDIAN",1.06,0.105,0.141,0.168,3,[0.34,0.38,0.42],"ladder"],
  ...createFirearmBehavior("vx90", "primary"),
  ...vx90Behavior
});
