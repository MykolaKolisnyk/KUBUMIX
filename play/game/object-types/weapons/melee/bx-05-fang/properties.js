// BX05: властивості Object Type та підключення Behaviors.
'use strict';
(function () {
  const definition = {
    melee: [1.65, 0.37, 59, 28],
    ...(typeof createMeleeBehavior === "function" ? createMeleeBehavior("bx05") : require("../../../../families/weapons/weapon-behaviors.js").createMeleeBehavior("bx05"))
  };
  if (typeof registerWeapon === "function") registerWeapon("bx05", definition);
  if (typeof module !== "undefined" && module.exports) module.exports = definition;
})();
