// Контекст спорядження для рендера персонажа й завершення бойового вводу.
'use strict';

let actorEquipment = null;
const actorCombatModels = soldier;
soldier = function (b) {
  actorEquipment = b;
  try {
    return actorCombatModels(b);
  } finally {
    actorEquipment = null;
  }
};

// Геометрію прев'ю спорядження встановлює model-assets.js.
function equipModel(t) {
  return [];
}
document.addEventListener(
  'mouseup',
  (e) => {
    if (state === 'play' && netActive && player && !player.dead && e.button === 0) {
      mouse[0] = false;
      let m = inputPacket(false);
      m.fire = false;
      send(m);
    }
  },
  true
);
