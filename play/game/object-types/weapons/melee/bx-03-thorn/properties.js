// BX03: властивості Object Type та підключення Behaviors.
'use strict';
(function () {
  const definition = {
    melee: [1.55, 0.32, 53, 24],
    ...(typeof createMeleeBehavior === "function" ? createMeleeBehavior("bx03") : require("../../../../families/weapons/weapon-behaviors.js").createMeleeBehavior("bx03"))
  };
  if (typeof registerWeapon === "function") registerWeapon("bx03", definition);
  if (typeof module !== "undefined" && module.exports) module.exports = definition;
})();
