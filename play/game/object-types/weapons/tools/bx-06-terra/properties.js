// BX06: властивості Object Type та підключення Behaviors.
'use strict';
(function () {
  const definition = {
    melee: [1.75, 0.4, 43, 64],
    ...(typeof bx06Behavior !== "undefined" ? bx06Behavior : require("./behavior.js"))
  };
  if (typeof registerWeapon === "function") registerWeapon("bx06", definition);
  if (typeof module !== "undefined" && module.exports) module.exports = definition;
})();
