// PX06: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("px06", {
  "side": {
    "name": "PX-06 BOLT",
    "cap": 8,
    "reserve": 40,
    "dmg": 33,
    "range": 38,
    "rate": 0.34,
    "price": 65
  },
  "damage": 33,
  "range": 38,
  "spreadBase": 0.024,
  "recoilBase": 0.012,
  "reloadBase": 1.65,
  "reloadVisual": {"clip": "pistol", "magazineOffset": [-0.08, -0.66, -0.15], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": false, "skipTopContact": false},
  ...createFirearmBehavior("px06", "pistol")
});
