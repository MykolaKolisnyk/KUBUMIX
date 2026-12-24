// PX04: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("px04", {
  "side": {
    "name": "PX-04 CROWN",
    "cap": 5,
    "reserve": 30,
    "dmg": 49,
    "range": 48,
    "rate": 0.52,
    "price": 0
  },
  "damage": 49,
  "range": 48,
  "spreadBase": 0.018,
  "recoilBase": 0.009,
  "reloadBase": 2.7,
  "reloadVisual": {"clip": "pistol", "magazineOffset": [-0.08, -0.66, -0.15], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": false, "skipTopContact": false},
  ...createFirearmBehavior("px04", "pistol")
});
