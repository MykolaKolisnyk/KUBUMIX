// BX09: властивості Object Type та підключення Behaviors.
'use strict';
(function () {
  const definition = {
    melee: [1.5, 0.34, 52, 26],
    ...(typeof createMeleeBehavior === "function" ? createMeleeBehavior("bx09") : require("../../../../families/weapons/weapon-behaviors.js").createMeleeBehavior("bx09"))
  };
  if (typeof registerWeapon === "function") registerWeapon("bx09", definition);
  if (typeof module !== "undefined" && module.exports) module.exports = definition;
})();
