// PX07: властивості Object Type та підключення Behaviors.
'use strict';
registerWeapon("px07", {
  "side": {
    "name": "PX-07 ROOK",
    "cap": 6,
    "reserve": 36,
    "dmg": 44,
    "range": 48,
    "rate": 0.48,
    "price": 110
  },
  "damage": 44,
  "range": 48,
  "spreadBase": 0.027,
  "recoilBase": 0.017,
  "reloadBase": 2.5,
  "reloadVisual": {"clip": "revolver", "magazineOffset": [-0.08, -0.79, -0.15], "magazineAngle": 0.23, "magazineContactX": 0.5, "pump": false, "skipTopContact": true},
  ...createFirearmBehavior("px07", "pistol")
});
