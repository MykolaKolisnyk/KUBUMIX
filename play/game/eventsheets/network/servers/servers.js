// Створення, приєднання та стан мережевих кімнат.

'use strict';
(() => {
  // Спільний стан кімнати. Модулі отримують доступ через іменовані властивості, без дублювання стану.
  const serverContext = Object.defineProperties({}, {
    TTL: { get: () => TTL },
    RELAY_CONNECT_TIMEOUT: { get: () => RELAY_CONNECT_TIMEOUT },
    RELAY_DIRECTORY_TIMEOUT: { get: () => RELAY_DIRECTORY_TIMEOUT },
    directoryPhase: { get: () => directoryPhase, set: (value) => { directoryPhase = value; } },
    directoryDeadlineTimer: { get: () => directoryDeadlineTimer, set: (value) => { directoryDeadlineTimer = value; } },
    missedDirectoryResponses: { get: () => missedDirectoryResponses, set: (value) => { missedDirectoryResponses = value; } },
    directoryRevision: { get: () => directoryRevision, set: (value) => { directoryRevision = value; } },
    isServerRetryActive: { get: () => isServerRetryActive, set: (value) => { isServerRetryActive = value; } },
    setDirectory: { get: () => setDirectory },
    awaitDirectory: { get: () => awaitDirectory },
    serverRefreshPhase: { get: () => serverRefreshPhase, set: (value) => { serverRefreshPhase = value; } },
    serverRefreshTimer: { get: () => serverRefreshTimer, set: (value) => { serverRefreshTimer = value; } },
    clearServerRefresh: { get: () => clearServerRefresh, set: (value) => { clearServerRefresh = value; } },
    finishRefresh: { get: () => finishRefresh },
    refreshServerDirectory: { get: () => refreshServerDirectory },
    directoryRequestTrigger: { get: () => directoryRequestTrigger, set: (value) => { directoryRequestTrigger = value; } },
    requestDirectoryNow: { get: () => requestDirectoryNow },
    paintPending: { get: () => paintPending, set: (value) => { paintPending = value; } },
    inputTimer: { get: () => inputTimer, set: (value) => { inputTimer = value; } },
    shuttingDown: { get: () => shuttingDown, set: (value) => { shuttingDown = value; } },
    relayConnectionState: { get: () => relayConnectionState, set: (value) => { relayConnectionState = value; } },
    relayRetryCount: { get: () => relayRetryCount, set: (value) => { relayRetryCount = value; } },
    relayRetryTimer: { get: () => relayRetryTimer, set: (value) => { relayRetryTimer = value; } },
    directoryInterrupted: { get: () => directoryInterrupted, set: (value) => { directoryInterrupted = value; } },
    isServerReady: { get: () => isServerReady },
    peer: { get: () => peer, set: (value) => { peer = value; } },
    link: { get: () => link, set: (value) => { link = value; } },
    epoch: { get: () => epoch, set: (value) => { epoch = value; } },
    joining: { get: () => joining, set: (value) => { joining = value; } },
    lastScan: { get: () => lastScan, set: (value) => { lastScan = value; } },
    relayDirectoryPendingUntil: { get: () => relayDirectoryPendingUntil, set: (value) => { relayDirectoryPendingUntil = value; } },
    lastStateAt: { get: () => lastStateAt, set: (value) => { lastStateAt = value; } },
    watchdog: { get: () => watchdog, set: (value) => { watchdog = value; } },
    pendingPeerWaits: { get: () => pendingPeerWaits },
    joinFailureReason: { get: () => joinFailureReason, set: (value) => { joinFailureReason = value; } },
    load: { get: () => load },
    relayClientIdentifier: { get: () => relayClientIdentifier, set: (value) => { relayClientIdentifier = value; } },
    newPeer: { get: () => newPeer },
    waitPeer: { get: () => waitPeer },
    retryConnection: { get: () => retryConnection },
    receivedSnapshotSequence: { get: () => receivedSnapshotSequence, set: (value) => { receivedSnapshotSequence = value; } },
    receivedSnapshotCount: { get: () => receivedSnapshotCount, set: (value) => { receivedSnapshotCount = value; } },
    skippedSnapshotCount: { get: () => skippedSnapshotCount, set: (value) => { skippedSnapshotCount = value; } },
    staleSnapshotCount: { get: () => staleSnapshotCount, set: (value) => { staleSnapshotCount = value; } },
    invalidSnapshotCount: { get: () => invalidSnapshotCount, set: (value) => { invalidSnapshotCount = value; } },
    snapshotFailureCount: { get: () => snapshotFailureCount, set: (value) => { snapshotFailureCount = value; } },
    joinPreparationState: { get: () => joinPreparationState, set: (value) => { joinPreparationState = value; } },
    emit: { get: () => emit },
    isRelayClosing: { get: () => isRelayClosing, set: (value) => { isRelayClosing = value; } },
    shutdown: { get: () => shutdown },
    getConnectionStatus: { get: () => getConnectionStatus },
    queuePaint: { get: () => queuePaint },
    upsert: { get: () => upsert },
    scan: { get: () => scan },
    serverDirectoryCountdownText: { get: () => serverDirectoryCountdownText },
    updateServerDirectoryCountdown: { get: () => updateServerDirectoryCountdown },
    sendClientInput: { get: () => sendClientInput },
    lastBackgroundInputTime: { get: () => lastBackgroundInputTime, set: (value) => { lastBackgroundInputTime = value; } },
    remoteJoin: { get: () => remoteJoin },
    serverRetryToken: { get: () => serverRetryToken, set: (value) => { serverRetryToken = value; } },
    makeServerRetry: { get: () => makeServerRetry },
    retryServer: { get: () => retryServer },
    inputPacketFields: { get: () => inputPacketFields },
    lastSentInput: { get: () => lastSentInput, set: (value) => { lastSentInput = value; } },
    lastInputConnection: { get: () => lastInputConnection, set: (value) => { lastInputConnection = value; } },
    lastInputAt: { get: () => lastInputAt, set: (value) => { lastInputAt = value; } },
    repeatInput: { get: () => repeatInput },
    shouldSkipRepeatedInput: { get: () => shouldSkipRepeatedInput },
    serverRenderCacheKey: { get: () => serverRenderCacheKey, set: (value) => { serverRenderCacheKey = value; } },
    oldSync: { get: () => oldSync },
    translateServerText: { get: () => translateServerText }
  });
  const serverDirectoryModule = createServerDirectory(serverContext);
  const serverConnectionModule = createServerConnection(serverContext);
  const serverPacketModule = createServerPacketHandler(serverContext);
  const serverJoinModule = createServerJoin(serverContext);
  const serverListModule = createServerListView(serverContext);
  const setDirectory = serverDirectoryModule.setDirectory;
  const awaitDirectory = serverDirectoryModule.awaitDirectory;
  const finishRefresh = serverDirectoryModule.finishRefresh;
  const refreshServerDirectory = serverDirectoryModule.refreshServerDirectory;
  const requestDirectoryNow = serverDirectoryModule.requestDirectoryNow;
  const queuePaint = serverDirectoryModule.queuePaint;
  const upsert = serverDirectoryModule.upsert;
  const scan = serverDirectoryModule.scan;
  const serverDirectoryCountdownText = serverDirectoryModule.serverDirectoryCountdownText;
  const updateServerDirectoryCountdown = serverDirectoryModule.updateServerDirectoryCountdown;
  const newPeer = serverConnectionModule.newPeer;
  const waitPeer = serverConnectionModule.waitPeer;
  const retryConnection = serverConnectionModule.retryConnection;
  const shutdown = serverConnectionModule.shutdown;
  const getConnectionStatus = serverConnectionModule.getConnectionStatus;
  const emit = serverPacketModule.emit;
  const sendClientInput = serverPacketModule.sendClientInput;
  // Ігровий фоновий годинник викликає функцію через явний інтерфейс модуля.
  window.runBackgroundNetwork = serverPacketModule.runBackgroundNetwork;
  const repeatInput = serverPacketModule.repeatInput;
  const shouldSkipRepeatedInput = serverPacketModule.shouldSkipRepeatedInput;
  const remoteJoin = serverJoinModule.remoteJoin;
  const makeServerRetry = serverJoinModule.makeServerRetry;
  const retryServer = serverJoinModule.retryServer;

  const TTL = 120000, RELAY_CONNECT_TIMEOUT = 65000, RELAY_DIRECTORY_TIMEOUT = 40000;
  let directoryPhase = 'idle',
    directoryDeadlineTimer = null,
    missedDirectoryResponses = 0,
    directoryRevision = 0,
    isServerRetryActive = false;

  let serverRefreshPhase = 'idle',
    serverRefreshTimer = null,
    clearServerRefresh = null;

  window.refreshBattleRules = refreshServerDirectory;
  let directoryRequestTrigger = null;
  
  window.resumeServerDirectory223 = () => {
    if (!onlineSelected || joining || netActive) return;
    if (peer?.open && !directoryInterrupted) {
      if (directoryPhase !== 'ready') awaitDirectory();
      requestDirectoryNow();
    } else connectList();
  };
  window.suspendServerDirectory223 = () => {
    if (joining || netActive) return;
    clearTimeout(directoryRequestTrigger);
    clearTimeout(relayRetryTimer);
    relayRetryTimer = null;
    relayDirectoryPendingUntil = 0;
    if (peer?.relay136 && peer.open) {
      try { peer.unlist(); } catch {}
    }
    finishRefresh('done');
  };
  let paintPending = false,
    inputTimer = null,
    shuttingDown = false,
    relayConnectionState = 'idle',
    relayRetryCount = 0,
    relayRetryTimer = null,
    directoryInterrupted = false;
  const isServerReady = () => !!peer?.open;
  let peer = null, link = null, epoch = 0, joining = false,
    lastScan = -Infinity, relayDirectoryPendingUntil = 0, lastStateAt = 0, watchdog = null;
  window.networkQueueBytes = () => link?.dataChannel?.bufferedAmount ?? null;
  const pendingPeerWaits = new Map();
  let joinFailureReason = null;
  // Зовнішні WebRTC/старі relay більше не є резервним транспортом.
  const load = () => Promise.resolve();
  let relayClientIdentifier = null;

  let receivedSnapshotSequence = 0,
    receivedSnapshotCount = 0,
    skippedSnapshotCount = 0,
    staleSnapshotCount = 0,
    invalidSnapshotCount = 0,
    snapshotFailureCount = 0;
  window.networkSnapshotStats = () => ({
    received: receivedSnapshotCount,
    skipped: skippedSnapshotCount,
    stale: staleSnapshotCount,
    invalid: invalidSnapshotCount,
    applyFailures: snapshotFailureCount
  });
  let joinPreparationState = null;
  
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && netActive) lastStateAt = performance.now();
  });
  let isRelayClosing = Promise.resolve();
  
  closeSocket = shutdown;

  connectList = serverDirectoryModule.connectList;

  window.serverDirectoryCountdownText = serverDirectoryCountdownText;
  window.updateServerDirectoryCountdown = updateServerDirectoryCountdown;
  listServers = serverDirectoryModule.listServers;
  window.refreshVisibleServerDirectory = listServers;
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) listServers();
  });
  // Відновлюємо застарілий сокет одразу після фактичного переходу офлайн/онлайн. Активні матчі й входи зберігають наявну обробку з'єднання.
  window.addEventListener?.('offline', () => {
    if (!netActive && !joining && onlineSelected) {
      // Скасовуємо старий запит і сокет, щоб відповідь після offline не повернула ready.
      shutdown();
      directoryInterrupted = true;
      relayConnectionState = 'retrying';
      clearTimeout(relayRetryTimer);
      relayRetryTimer = null;
      setDirectory('error');
      finishRefresh('error');
    }
    queuePaint();
  });
  window.addEventListener?.('online', () => {
    if (!serverDirectoryVisible() || joining || netActive) return;
    queuePaint();
    if (directoryInterrupted) {
      connectList(true);
      return;
    }
    if (peer?.open) {
      if (!relayDirectoryPendingUntil || performance.now() >= relayDirectoryPendingUntil) scan();
      return;
    }
    if (relayConnectionState === 'connecting') return;
    clearTimeout(relayRetryTimer);
    relayRetryTimer = null;
    connectList();
  });
  
  // Спільний такт клієнта та фонова мережева робота керуються ігровим годинником замість сповільнених таймерів головного потоку.
  
  let lastBackgroundInputTime = -Infinity;
  

  let serverRetryToken = 0;
  
  window.makeServerRetry = makeServerRetry;
  
  requestJoin = serverJoinModule.requestJoin;
  const inputPacketFields = new Set([
    'type',
    'autoReload',
    'f',
    's',
    'yaw',
    'pitch',
    'slot',
    'run',
    'jump',
    'crouch',
    'fire',
    'alt',
    'reload',
    'inputIdle',
    'inputCommandSequence',
    'tap',
    'ability95',
    'inputBlocked',
    'round',
    'spawnSequence',
    'firePressSequence'
  ]);
  let lastSentInput = null,
    lastInputConnection = null,
    lastInputAt = 0;
  
  // При переповненні залишаємо періодичне актуальне керування замість
  // безстрокового відкидання пакетів: кут повороту впливає і на рух.
  // Зміни клавіш, слота, натискання пострілу, перезарядки й особливі дії проходять одразу.
  
  send = serverPacketModule.send;

  let serverRenderCacheKey = null;
  renderServers = serverListModule.renderServers;
  window.connectionStatus = getConnectionStatus;
  window.networkSettings = () => ({
    connected: !!peer?.open,
    relay: !!peer?.relay136,
    configured: !!relayURL(),
    phase: relayConnectionState,
    directory: directoryPhase,
    refresh: serverRefreshPhase,
    joining: joining || isServerRetryActive,
    retryAttempts: relayRetryCount,
    browserOffline: typeof navigator !== 'undefined' && navigator.onLine === false,
    relayPing: peer?.rtt == null ? null : Math.round(peer.rtt / 5) * 5,
    servers: servers.filter((r) => r.relayConfirmed && r.official && r.status !== 'finished').length
  });
  const oldSync = syncFooter;
  syncFooter = serverListModule.syncFooter;
  $('serverModeFilter').addEventListener('change', () => renderServers());
  $('refresh').onclick = refreshServerDirectory;

  const translateServerText = (en, uk) => gameText(en, uk);

  joinOnline = serverJoinModule.joinOnline;
  leaveOnline = serverJoinModule.leaveOnline;
  // Таймер каталогу запускається лише після прив’язки всіх мережевих функцій.
  setInterval(() => {
    if (serverDirectoryVisible()) {
      listServers();
      updateServerDirectoryCountdown();
    }
  }, 1000);
  window.addEventListener('pagehide', shutdown);
})();

document.addEventListener('keydown', (e) => {
  if (
    e.repeat ||
    !netActive ||
    !player ||
    player.dead ||
    player.awaitingDeployment ||
    netEnded ||
    !isCombatInputFocused()
  )
    return;
  if (e.code === 'KeyR' && reloadRequested) {
    const packet = inputPacket(false);
    send(packet);
    if (packet.reload) reloadRequested = false;
  }
});

