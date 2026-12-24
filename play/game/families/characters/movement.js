// Спільна поведінка солдатів: ходьба, біг, стрибок, присідання і ритм анімації.
// Темп руху враховує параметри активної зброї; клас не додає власних множників.
// Фізичні примітиви й колізії — у рушії.
'use strict';
const characterMovement = Object.freeze({
  primarySpeedScale: 0.92,
  paceMultiplier: 0.95 * 0.88,
  aimMultiplier: 0.65,
  crouchPenalty: 0.48,
  sprintCrouchLimit: 0.05,
  sprintMultiplier: 1.25,
  sprintDuration: 8,
  staminaRecoveryDuration: 6,
  staminaRecoveryDelay: 0.8,
  jumpRequestCrouchLimit: 0.15,
  jumpTakeoffCrouchLimit: 0.05,
  jumpImpulse: 8.2,
  legacyJumpImpulse: 6.6,
  controls(actor, keys, idle, heavy, mine) {
    return movementControls(actor, keys, idle, heavy, mine);
  },
  stance(value, want, dt, blocked) {
    return updateCrouchStance(value, want, dt, blocked);
  },
  intent(actor, baseSpeed, input, aiming, dt, stamina, grounded) {
    return moveIntent(actor, baseSpeed, input, aiming, dt, stamina, grounded, this);
  },
  jump(actor, input) {
    return !!input.jump && !actor.jumpHeld107 && actor.crouchAmount < this.jumpRequestCrouchLimit;
  },
  simulate(actor, vx, vz, dt, jump, solid, smooth = true, legacy = false, surface = null, edgeJump = true, swimHeld = false, swimFast = false) {
    return simulatePlayerMovement(actor, vx, vz, dt, jump, solid, smooth, legacy, surface, edgeJump, this, swimHeld, swimFast);
  },
  heldSpeed(slot, primarySpeed, side, special) {
    return heldMovementSpeed(slot, primarySpeed * this.primarySpeedScale, side, special, this);
  },
  cadence(speed, run, crouch) {
    return gaitCadence(speed, run, crouch);
  }
});
