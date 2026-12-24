// PX01: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("px01", {
  "side": {
    "name": "PX-01 MOTH",
    "cap": 12,
    "reserve": 48,
    "dmg": 28,
    "range": 40,
    "rate": 0.26,
    "price": 0
  },
  "damage": 28,
  "range": 40,
  "spreadBase": 0.018,
  "recoilBase": 0.009,
  "reloadBase": 1.25,
  "reloadVisual": {"clip": "pistol", "magazineOffset": [-0.08, -0.66, -0.15], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": false, "skipTopContact": false},
  ...createFirearmBehavior("px01", "pistol")
});
