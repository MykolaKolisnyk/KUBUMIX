// BX07: властивості Object Type та підключення Behaviors.
'use strict';
(function () {
  const definition = {
    melee: [1.65, 0.43, 66, 35],
    ...(typeof createMeleeBehavior === "function" ? createMeleeBehavior("bx07") : require("../../../../families/weapons/weapon-behaviors.js").createMeleeBehavior("bx07"))
  };
  if (typeof registerWeapon === "function") registerWeapon("bx07", definition);
  if (typeof module !== "undefined" && module.exports) module.exports = definition;
})();
