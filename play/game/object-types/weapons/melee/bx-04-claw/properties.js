// BX04: властивості Object Type та підключення Behaviors.
'use strict';
(function () {
  const definition = {
    melee: [1.2, 0.26, 42, 20],
    ...(typeof createMeleeBehavior === "function" ? createMeleeBehavior("bx04") : require("../../../../families/weapons/weapon-behaviors.js").createMeleeBehavior("bx04"))
  };
  if (typeof registerWeapon === "function") registerWeapon("bx04", definition);
  if (typeof module !== "undefined" && module.exports) module.exports = definition;
})();
