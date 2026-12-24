// Назви спорядження, освітлення, туман та ефект засліплення від гранати.

'use strict';

const grenadeName = () =>
  grenadeTypes[selectedGrenadeKind]?.[gameLanguage === 'uk' ? 'uk' : 'name'] ||
  (gameLanguage === 'uk' ? 'НЕ ВИБРАНО' : 'NONE');
const specialName = () => specialLabel(selectedSpecialKind, gameLanguage === 'uk');
function specialMesh() {
  throw Error('Special models not initialized');
}
const flashEl = uiElement('div', 'ui-tacticalHud-flashEl-div');
flashEl.id = 'flashScreenOverlay';
document.body.append(flashEl);
let flashUntil = 0;
function showFlashEffect(g, solid) {
  flashBurst(g);
  flashSound(g);
  let now = performance.now();
  for (const b of [player, ...bots]) {
    if (!b || b.dead || !blastVisible(g, b, solid)) continue;
    if (b === player) {
      flashUntil = Math.max(flashUntil, now + 1900);
      applyConcussion(g);
    } else {
      b.flashLeft151 = Math.max(b.flashLeft151 || 0, 1.9);
      b.target = null;
      b.sightClear = false;
      b.sightTarget = null;
      b.burstLeft = 0;
    }
  }
}
const eventTacticalHud = netEvent;
netEvent = function (e) {
  if (handleSpecialActionEvent(e)) return;
  if (
    e.type === 'special165' &&
    e.source === myId &&
    isMinePlacementActive() &&
    e.kind === minePlacementAction.kind &&
    e.spawn === minePlacementAction.life
  )
    minePlacementAction.authoritative = true;
  if (e.type === 'flashDetonation136') {
    if (flashSound(e)) flashBurst(e);
    return;
  }
  if (e.type === 'flash147') {
    if (flashSound(e)) flashBurst(e);
    if (e.target === myId) {
      flashUntil = performance.now() + 1900;
      applyConcussion(e);
    }
    return;
  }
  return eventTacticalHud(e);
};
