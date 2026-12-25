// Узгодження локального гравця зі знімком сервера та крок прогнозування.

'use strict';

const handleNetBeforeReconciliation = handleNet;
handleNet = function (m) {
  // Час знімка на вході в обробник, а не після обробки подій і HUD.
  const receivedAt = m.type === 'state' ? performance.now() : null;
  if (m.type === 'joined') {
    supportsStamina = m.staminaRules104 === 1;
    supportsAirStamina = m.airStamina107 === 1;
    supportsProtectionVariants = m.protectionVariants === 1;
    supportsManualRespawn = m.manualRespawn === 1;
    supportsUpdatedPhysics = m.physics153 === 2;
    supportsEdgeJump = m.edgeJump581 === 1;
    supportsWaterSwim = m.waterSwim === 1;
    supportsExtendedGrenades = m.grenadePhysics154 === 1;
    resetNetworkPrediction();
  }
  if (m.type === 'pong112') {
    if (Number.isFinite(m.sent)) {
      const r = performance.now() - m.sent;
      if (r >= 0 && r < 10000) movementPrediction.RTT = movementPrediction.RTT === null ? r : movementPrediction.RTT * 0.8 + r * 0.2;
    }
    return;
  }
  if (m.type === 'joined' && m.player) m = { ...m, player: getPreciseNetworkPose(m.player, m.own) };
  let authoritativeSelfSnapshot = null;
  if (m.type === 'state' && Array.isArray(m.players)) {
    // Одного пошуку достатньо для точного pose, ACK та корекції руху.
    // Не перебудовуємо масив усіх учасників, якщо точна позиція вже збігається.
    const index = m.players.findIndex(p => p.id === myId);
    if (index !== -1) {
      const exact = getPreciseNetworkPose(m.players[index], m.own);
      authoritativeSelfSnapshot = exact;
      if (exact !== m.players[index]) {
        const players = m.players.slice();
        players[index] = exact;
        m = { ...m, players };
      }
    }
  }
  const p = player,
    keep =
      m.type === 'state' && netActive && p && !p.dead && !p.awaitingDeployment && isOnlineInputFocused(),
    old = keep
      ? {
          x: p.x,
          y: p.y,
          z: p.z,
          vy: p.vy,
          crouchAmount: p.crouchAmount,
          spawn: p.spawn,
          zombie: p.zombie,
          actorMotionState: p.actorMotionState,
          jumpHeld107: p.jumpHeld107,
          fallStartHeight: p.fallStartHeight,
          spawnFallActive: p.spawnFallActive,
          stamina: p.stamina,
          staminaRecoveryRemaining: p.staminaRecoveryRemaining,
          sprintLocked: p.sprintLocked,
          sprint104: p.sprint104
        }
      : null;
  if (receivedAt !== null && netActive && player && m.round === serverRound) {
    if (authoritativeSelfSnapshot && authoritativeSelfSnapshot.spawn === player.spawn) sampleNetworkAcknowledgement(authoritativeSelfSnapshot, m.round, receivedAt);
  }
  const res = handleNetBeforeReconciliation(m);
  if (m.type !== 'state' || !netActive || !player) return res;
  if (!player.dead && !player.awaitingDeployment) repairRoundedNetworkPose(player, isPredictedPositionSolid);
  const now = receivedAt,
    gap = now - movementPrediction.packetAt,
    wasStale = !!movementPrediction.snap && !isNetworkSnapshotFresh(now);
  if (movementPrediction.packetAt && gap >= 1000) {
    movementPrediction.interval = 50;
    movementPrediction.jitter = 0;
  }
  if (movementPrediction.packetAt && gap < 1000) {
    movementPrediction.interval = movementPrediction.interval * 0.9 + gap * 0.1;
    movementPrediction.jitter = movementPrediction.jitter * 0.9 + Math.abs(gap - movementPrediction.interval) * 0.1;
  }
  sampleNetworkTiming(now, movementPrediction.packetAt ? gap : 0);
  movementPrediction.packetAt = now;
  movementPrediction.serverTick = Number.isFinite(m.tickRate) ? m.tickRate : null;
  movementPrediction.serverLoad = Number.isFinite(m.serverLoad) ? m.serverLoad : null;
  movementPrediction.serverTickMs = Number.isFinite(m.serverTickMs) ? m.serverTickMs : null;
  movementPrediction.serverSnapshotHz = Number.isFinite(m.snapshotHz) ? m.snapshotHz : null;
  movementPrediction.serverDroppedMs = Number.isFinite(m.droppedTickMs) ? m.droppedTickMs : null;
  const s = authoritativeSelfSnapshot?.id === myId ? authoritativeSelfSnapshot : m.players.find((x) => x.id === myId);
  if (!s) return res;
  const recovered = movementPrediction.stalled || wasStale;
  movementPrediction.snap = { x: s.x, y: s.y, z: s.z, spawn: s.spawn };
  movementPrediction.at = now;
  movementPrediction.stalled = false;
  if (recovered) {
    let smoothed = false;
    mouse = [false, false];
    reloadRequested = false;
    aim = false;
    clearMovementOffset();
    sentPose.clear();
    restoreNetworkMotion(player, m.own);
    // Після короткої втрати пакетів невелику похибку прибираємо поступово.
    // Смерть, нове життя або велика різниця залишають авторитетну позицію сервера.
    if (old && player === p && !s.dead && !s.awaitingDeployment && old.spawn === s.spawn &&
        !!old.zombie === !!s.zombie && Math.abs(old.y - player.y) < 0.35 &&
        Math.hypot(player.x - old.x, player.z - old.z) <= 2 &&
        !isPredictedPositionSolid(old.x, player.y, old.z, 1.72 - 0.45 * (player.crouchAmount || 0))) {
      smoothed = true;
      movementPrediction.offset = { x: player.x - old.x, y: 0, z: player.z - old.z };
      player.x = old.x;
      player.z = old.z;
      if (player.actorMotionState) { player.actorMotionState.x = player.x; player.actorMotionState.z = player.z; }
    }
    jumpReleaseRequired = !!keys.Space;
    player.jumpHeld107 = jumpReleaseRequired;
    movementPrediction.recoveries++;
    recordNetworkCorrection(smoothed ? 'recovery-smooth' : 'recovery-rebase', !smoothed);
    return res;
  }
  if (
    !old ||
    player !== p ||
    s.dead ||
    s.awaitingDeployment ||
    old.spawn !== s.spawn ||
    !!old.zombie !== !!s.zombie ||
    !['play', 'chat'].includes(state)
  ) {
    clearMovementOffset();
    sentPose.clear();
    return res;
  }
  const support = reconcilePlacedBlockSupport(old, s, m.events, myId, isPredictedPositionSolid, get);
  if (support) {
    Object.assign(p, support);
    p.fallStartHeight = p.y;
    p.spawnFallActive = false;
    clearMovementOffset();
    sentPose.clear();
    if (p.actorMotionState) { p.actorMotionState.x = p.x; p.actorMotionState.z = p.z; }
    movementPrediction.corrections++;
    recordNetworkCorrection('placed-support', true);
    return res;
  }
  rememberMovement(old, now);
  const result = reconcileMovement(s, old, now, m.serverTime, m.own), error = result.error,
    hard = result.hard;
  if (result.usable && !hard) {
    // Вертикальна фізика локальна; наявне відновлення опори обробляє справжні розбіжності висоти. Не повертаємо стрибок до старої фази.
    if (Math.hypot(result.x, result.z) > 0.14 && Math.hypot(movementPrediction.offset.x, movementPrediction.offset.z) <= 0.14)
      recordNetworkCorrection('horizontal-smooth');
    movementPrediction.offset = { x: result.x, y: 0, z: result.z };
  }
  movementPrediction.lastError = error;
  // Зберігаємо порядок короткого замикання умов і точну причину узгодження.
  const rebaseReason = hard ? 'horizontal-divergence' :
    rebaseVerticalMovement(old, player, now, isPredictedPositionSolid, result.verticalError) ? 'vertical-divergence' :
    correctBlockedNetworkMovement(old, player, error, now, isPredictedPositionSolid) ? 'blocked-correction' :
    isPredictedPositionSolid(old.x, old.y, old.z, 1.72 - 0.45 * (old.crouchAmount || 0)) ? 'solid-collision' : null;
  if (rebaseReason) {
    recordNetworkCorrection(rebaseReason, true);
    clearMovementOffset();
    sentPose.clear();
    restoreNetworkMotion(p, m.own);
    p.fallStartHeight = p.y;
    movementPrediction.corrections++;
    return res;
  }
  const authStamina = p.stamina, authRest = p.staminaRecoveryRemaining,
    authLock = p.sprintLocked, authSprint = p.sprint104;
  Object.assign(p, old);
  if (supportsStamina && Number.isFinite(authStamina)) {
    const allowance = Math.min(0.12, Math.max(0.025,
      ((movementPrediction.RTT ?? 100) + movementPrediction.interval * 2 + movementPrediction.jitter * 2) / 6000));
    p.stamina = Math.max(0, Math.min(1, authStamina + allowance,
      Math.max(authStamina - allowance, getPlayerStamina(p))));
    // Не ігноруємо підтверджене сервером виснаження через локальне передбачення.
    if (authLock || authStamina <= 0) {
      p.stamina = authStamina;
      p.staminaRecoveryRemaining = authRest;
      p.sprintLocked = authLock;
      p.sprint104 = authSprint;
    } else if (p.sprintLocked && authStamina >= 0.2 && !localMotionControls().run) {
      p.sprintLocked = false;
    }
  } else {
    p.stamina = authStamina;
    p.staminaRecoveryRemaining = authRest;
    p.sprintLocked = authLock;
    p.sprint104 = authSprint;
  }
  if (p.actorMotionState) {
    p.actorMotionState.x = p.x;
    p.actorMotionState.z = p.z;
  }
  return res;
};
const updateOnlineBeforeReconciliation = updateOnline;
updateOnline = function (dt) {
  if (netActive && movementPrediction.snap && !isNetworkSnapshotFresh() && !movementPrediction.stalled) {
    movementPrediction.stalled = true;
    networkTiming.stalls++;
    networkTiming.lastReason = 'snapshot-stall';
    jumpReleaseRequired = !!keys.Space;
    clearMovementOffset();
    sentPose.clear();
    mouse = [false, false];
    reloadRequested = false;
    aim = false;
    if (player && !player.dead && !player.awaitingDeployment) sendIdle();
  }
  if (
    player &&
    !player.dead &&
    !player.awaitingDeployment &&
    !netEnded &&
    isOnlineInputFocused() &&
    isNetworkSnapshotFresh()
  ) {
    const idle = !isMovementInputFocused();
    const inp = { ...localMotionControls(idle), slot, alt: !idle && aimAllowed() };
    if (pendingLocalJump && !idle) inp.jump = true;
    pendingLocalJump = false;
    const x = player.x,
      y = player.y,
      z = player.z;
    predictNetworkMovement(player, dt, inp);
    applyMovementOffset(player, dt, player.x - x, player.z - z);
    rememberMovement(player);
    sampleFoot(player, x, y, z, dt, !!(inp.f || inp.s));
  }
  updateOnlineBeforeReconciliation(dt);
};
