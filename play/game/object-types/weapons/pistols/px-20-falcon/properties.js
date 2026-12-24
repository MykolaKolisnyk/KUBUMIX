// PX20: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("px20", {
  "side": {
    "name": "PX-20 FALCON",
    "cap": 15,
    "reserve": 60,
    "dmg": 27,
    "range": 41,
    "rate": 0.24,
    "price": 0
  },
  "damage": 27,
  "range": 41,
  "spreadBase": 0.02,
  "recoilBase": 0.009,
  "reloadBase": 2,
  "reloadVisual": {"clip": "pistol", "magazineOffset": [-0.08, -0.66, -0.15], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": false, "skipTopContact": false},
  ...createFirearmBehavior("px20", "pistol")
});
