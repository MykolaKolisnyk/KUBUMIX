// PX03: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("px03", {
  "side": {
    "name": "PX-03 ZIP",
    "cap": 20,
    "reserve": 80,
    "dmg": 19,
    "range": 30,
    "rate": 0.16,
    "price": 0
  },
  "damage": 19,
  "range": 30,
  "spreadBase": 0.018,
  "recoilBase": 0.009,
  "reloadBase": 1.8,
  "reloadVisual": {"clip": "pistol", "magazineOffset": [-0.08, -0.66, -0.15], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": false, "skipTopContact": false},
  ...createFirearmBehavior("px03", "pistol")
});
