// Очищення ефектів між боями.

'use strict';

function resetBattleVisuals(keepRoster = false) {
  if (typeof resetCollectionMatch === 'function') resetCollectionMatch();
  if (typeof clearBattleAudio === 'function') clearBattleAudio();
  if (!keepRoster) bots = [];
  particles = [];
  tracers = [];
  feed = [];
  if (typeof resetCombatFeedView === 'function') resetCombatFeedView();
  bodies = [];
  seenActors.clear();
  ownBody = null;
  combatParticleEffects = [];
  droppedMags = [];
  reloadSeen = false;
  magOwner = null;
  magVisualPose = null;
  magSeenRemote.clear();
  if (!keepRoster) heldEquipmentVisualState.drops = [];
  grenadesVisual = [];
  minePlacementAction = null;
  combatFeedbackState.casings = [];
  combatCombatFeedback.marks = [];
  combatCombatFeedback.chips = [];
  if (typeof clearHold === 'function') clearHold();
  if (typeof clearFlight === 'function') clearFlight();
  if (typeof clearConcussion === 'function') clearConcussion();
  if (typeof barrelPuffs !== 'undefined') barrelPuffs.length = 0;
  if (typeof tracerActors !== 'undefined') tracerActors.clear();
  if (typeof blastClouds !== 'undefined') blastClouds.length = 0;
  if (typeof muzzleFlashes !== 'undefined') muzzleFlashes.length = 0;
  if (typeof clearDamage === 'function') clearDamage();
}
