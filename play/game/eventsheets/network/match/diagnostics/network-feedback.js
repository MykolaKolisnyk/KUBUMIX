// Пінг, індикатори FPS і мережі, діагностика та обробники бойового представлення.

'use strict';

let pingAt = 0,
  onlineIndicatorEnabled = cfg.showOnlineIndicator === true;
let networkStatusHud = null;
function fpsDisplayText() {
  return (
    (perf.fps || '—') +
    ' FPS' + (typeof frameTiming !== 'undefined' && frameTiming.p95 !== null ? ', P95 ' + Math.round(frameTiming.p95) + ' ms' : '') + ', ' +
    (gameRendererLabel()) +
    ', ' +
    Math.round((canvas.width / Math.max(1, innerWidth)) * 100) +
    '%'
  );
}
// Локальний знімок лише для читання під час діагностики; значення нікуди не надсилаються.
window.networkDiagnostics = () => {
  const n = networkTiming, p = movementPrediction;
  const f = typeof frameTiming === 'undefined' ? null : frameTiming;
  return {
    active: !!netActive,
    fps: perf.fps || null, frameP95Ms: f?.p95 ?? null, frameMaxMs: f?.maximum ?? null,
    crowd: window.crowdPerformanceStatus?.() ?? null,
    audio: window.combatAudioDiagnostics320?.() ?? null,
    renderCpuMs: typeof perfPerformance === 'undefined' ? null : perfPerformance.renderMs,
    rttMs: p.RTT, jitterMs: p.jitter, snapshotAgeMs: p.packetAt ? Math.max(0, performance.now() - p.packetAt) : null,
    receivedHz: n.receivedHz, maxPacketGapMs: n.maxGap, hostTargetTickHz: p.serverTick,
    hostTargetSnapshotHz: p.serverSnapshotHz, hostTickMs: p.serverTickMs, hostDroppedMs: p.serverDroppedMs,
    queueBytes: window.networkQueueBytes?.() ?? null, snapshots: window.networkSnapshotStats?.() ?? null,
    repeatedAckSnapshots: n.repeatedAck290,
    snapshotWorkMs: {
      decodeValidation: summarizeNetworkWork(networkWorkMetrics.decode, networkWorkMetrics.snapshotCount),
      application: summarizeNetworkWork(networkWorkMetrics.apply, networkWorkMetrics.snapshotCount)
    },
    inputSendGapMs: summarizeNetworkWork(networkWorkMetrics.input, networkWorkMetrics.inputCount),
    inputAckDelayMs: summarizeNetworkWork(networkWorkMetrics.ack, networkWorkMetrics.ackCount),
    inputAck: networkWorkMetrics.lastAck ? {
      seq: networkWorkMetrics.lastAck.seq,
      ageMs: Math.max(0, performance.now() - networkWorkMetrics.lastAck.at)
    } : null,
    inputTraffic: { sent: networkWorkMetrics.inputSent, skippedRepeated: networkWorkMetrics.inputSkipped,
      maxQueueBytes: networkWorkMetrics.queuePeak },
    corrections: { soft: n.soft, hard: n.hard, stalls: n.stalls, recoveries: p.recoveries, lastReason: n.lastReason, error: p.lastError }
  };
};
function syncOnlineIndicator() {
  const el = $('fpsCombatFeedback'),
    visible = !!player && netActive && onlineIndicatorEnabled;
  const legacy = $('netHud');
  if (legacy) legacy.hidden = !visible;
  if (!visible) {
    networkStatusHud?.remove();
    networkStatusHud = null;
    return;
  }
  if (!networkStatusHud) {
    networkStatusHud = document.createElement('div');
    networkStatusHud.id = 'networkQualityIndicator';
    ($('battlePerformancePanel') || $('hud')).append(networkStatusHud);
  }
  networkStatusHud.classList.toggle('networkQualityStandalone', !el || el.hidden);
  const uk = gameLanguage === 'uk',
    ping = movementPrediction.RTT == null ? '—' : Math.round(movementPrediction.RTT),
    age = movementPrediction.packetAt ? performance.now() - movementPrediction.packetAt : 0;
  const text =
    movementPrediction.stalled || age > 800
      ? uk
        ? 'ЗАТРИМКА З’ЄДНАННЯ'
        : localize('CONNECTION STALLED')
      : `${uk ? 'Пінг' : localize("PING")} ${ping} ms, ${uk ? 'Джитер' : localize("JITTER")} ${Math.round(movementPrediction.jitter)} ms`;
  const rate = networkTiming.receivedHz;
  const display = text + (rate === null ? '' : ', RX ' + Math.round(rate) + ' Hz') + ', C ' + networkTiming.hard;
  if (networkStatusHud.textContent !== display) networkStatusHud.textContent = display;
  networkStatusHud.classList.toggle('networkQualityWarning', movementPrediction.stalled || age > 800 || (movementPrediction.RTT || 0) > 180);
  networkStatusHud.title = [
    movementPrediction.serverTick == null ? '' : `Server target ${movementPrediction.serverTick} Hz`,
    movementPrediction.serverTickMs == null ? '' : `Tick CPU ${movementPrediction.serverTickMs} ms`,
    movementPrediction.serverDroppedMs == null ? '' : `Dropped time ${movementPrediction.serverDroppedMs} ms`,
    networkTiming.maxGap == null ? '' : `Max RX gap ${Math.round(networkTiming.maxGap)} ms`,
    `Corrections ${networkTiming.soft}/${networkTiming.hard}; stalls ${networkTiming.stalls}; ${networkTiming.lastReason || '—'}`,
    `Client ${GAME_VERSION}`,
    netServer?.serverRelease
      ? `Host ${netServer.serverRelease}`
      : uk
        ? 'Версія хоста невідома'
        : 'Host build unknown',
    networkLoadoutWarning
  ]
    .filter(Boolean)
    .join(', ');
}
function setOnlineIndicator(v) {
  onlineIndicatorEnabled = !!v;
  // Зберігаємо параметр у синхронізованому профілі разом з іншими налаштуваннями.
  cfg.showOnlineIndicator = onlineIndicatorEnabled;
  accountStore.setItem('settings', JSON.stringify(cfg));
  syncOnlineIndicator();
}
function setFPSIndicator(v) {
  const check = $('fpsToggle');
  if (check) {
    check.checked = !!v;
    check.dispatchEvent(new Event('change', { bubbles: true }));
  }
  syncOnlineIndicator();
}
function sampleOnlinePing() {
  const t = performance.now();
  if (netActive && t - pingAt > 1500) {
    pingAt = t;
    send({ type: 'ping112', sent: t });
  }
}
const updateHudBeforeNetworkStatus = updateHUD;
let lastNetworkHudUpdate = 0;
updateHUD = function () {
  updateHudBeforeNetworkStatus();
  if (!player || !netActive) syncOnlineIndicator();
  if (!player) return;
  let t = performance.now();
  if (t - lastNetworkHudUpdate < 90) return;
  lastNetworkHudUpdate = t;
  syncOnlineIndicator();
  $('hud').classList.toggle('hudLowHealth', !player.dead && player.hp <= 30);
};

const netEventBeforeNetworkStatus = netEvent;
netEvent = function (e) {
  let r = netEventBeforeNetworkStatus(e);
  if (e.type === 'kill') {
    if (e.target === myId) resetStreak();
    else if (e.source === myId && e.killerTeam !== e.victimTeam && !e.warmup && !onlineWarmup()) registerKill(!!e.head);
  }
  return r;
};
const menuBeforeNetworkStatus = menu;
menu = function () {
  resetNetworkPrediction();
  networkStatusHud?.remove();
  networkStatusHud = null;
  return menuBeforeNetworkStatus();
};

const rigPaletteBeforeAccessibility = rigPalette;
rigPalette = function (n, team, z) {
  let p = rigPaletteBeforeAccessibility(n, team, z);
  if (!z) {
    p.cloth = rigMix(p.cloth, [0.22, 0.25, 0.27], 0.12);
    p.vest = rigMix(p.vest, [0.16, 0.19, 0.21], 0.14);
    p.dark = rigMix(p.dark, [0.075, 0.09, 0.105], 0.25);
  }
  return p;
};
