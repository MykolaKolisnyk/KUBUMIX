// PX12: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("px12", {
  "side": {
    "name": "PX-12 STRYZH",
    "cap": 12,
    "reserve": 48,
    "dmg": 29,
    "range": 40,
    "rate": 0.25,
    "price": 0
  },
  "damage": 29,
  "range": 40,
  "spreadBase": 0.02,
  "recoilBase": 0.009,
  "reloadBase": 2,
  "reloadVisual": {"clip": "pistol", "magazineOffset": [-0.08, -0.66, -0.15], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": false, "skipTopContact": false},
  ...createFirearmBehavior("px12", "pistol")
});
