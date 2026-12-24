// BX02: властивості Object Type та підключення Behaviors.
'use strict';
(function () {
  const definition = {
    melee: [1.35, 0.28, 46, 23],
    ...(typeof createMeleeBehavior === "function" ? createMeleeBehavior("bx02") : require("../../../../families/weapons/weapon-behaviors.js").createMeleeBehavior("bx02"))
  };
  if (typeof registerWeapon === "function") registerWeapon("bx02", definition);
  if (typeof module !== "undefined" && module.exports) module.exports = definition;
})();
