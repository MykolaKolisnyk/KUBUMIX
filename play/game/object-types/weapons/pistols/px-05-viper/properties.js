// PX05: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("px05", {
  "side": {
    "name": "PX-05 VIPER",
    "cap": 17,
    "reserve": 68,
    "dmg": 24,
    "range": 36,
    "rate": 0.24,
    "price": 0
  },
  "damage": 24,
  "range": 36,
  "spreadBase": 0.02,
  "recoilBase": 0.009,
  "reloadBase": 1.25,
  "reloadVisual": {"clip": "pistol", "magazineOffset": [-0.08, -0.66, -0.15], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": false, "skipTopContact": false},
  ...createFirearmBehavior("px05", "pistol")
});
