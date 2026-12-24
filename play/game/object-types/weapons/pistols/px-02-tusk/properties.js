// PX02: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("px02", {
  "side": {
    "name": "PX-02 TUSK",
    "cap": 8,
    "reserve": 40,
    "dmg": 37,
    "range": 42,
    "rate": 0.35,
    "price": 0
  },
  "damage": 37,
  "range": 42,
  "spreadBase": 0.018,
  "recoilBase": 0.009,
  "reloadBase": 1.65,
  "reloadVisual": {"clip": "pistol", "magazineOffset": [-0.08, -0.66, -0.15], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": false, "skipTopContact": false},
  ...createFirearmBehavior("px02", "pistol")
});
