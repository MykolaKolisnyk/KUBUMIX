// PX17: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("px17", {
  "side": {
    "name": "PX-17 HRIM",
    "cap": 12,
    "reserve": 48,
    "dmg": 25,
    "range": 36,
    "rate": 0.21,
    "price": 0
  },
  "damage": 25,
  "range": 36,
  "spreadBase": 0.022,
  "recoilBase": 0.008,
  "reloadBase": 2,
  "reloadVisual": {"clip": "pistol", "magazineOffset": [-0.08, -0.66, -0.15], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": false, "skipTopContact": false},
  ...createFirearmBehavior("px17", "pistol")
});
