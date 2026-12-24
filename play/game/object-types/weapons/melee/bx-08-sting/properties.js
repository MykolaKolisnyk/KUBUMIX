// BX08: властивості Object Type та підключення Behaviors.
'use strict';
(function () {
  const definition = {
    melee: [1.3, 0.25, 44, 19],
    ...(typeof createMeleeBehavior === "function" ? createMeleeBehavior("bx08") : require("../../../../families/weapons/weapon-behaviors.js").createMeleeBehavior("bx08"))
  };
  if (typeof registerWeapon === "function") registerWeapon("bx08", definition);
  if (typeof module !== "undefined" && module.exports) module.exports = definition;
})();
