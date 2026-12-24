// BX01: властивості Object Type та підключення Behaviors.
'use strict';
(function () {
  const definition = {
    melee: [1.4, 0.3, 48, 22],
    ...(typeof createMeleeBehavior === "function" ? createMeleeBehavior("bx01") : require("../../../../families/weapons/weapon-behaviors.js").createMeleeBehavior("bx01"))
  };
  if (typeof registerWeapon === "function") registerWeapon("bx01", definition);
  if (typeof module !== "undefined" && module.exports) module.exports = definition;
})();
