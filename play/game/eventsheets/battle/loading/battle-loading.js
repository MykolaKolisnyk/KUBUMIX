// Підготовка карти, ресурсів, вхід у бій і скасування.

'use strict';

const startBaseAssetLoading = start,
  onlineBase = startOnline;
function hideBattlePanels() {
  $('menu').hidden = true;
  $('hud').hidden = true;
  $('board').hidden = true;
  $('modal').hidden = true;
  teamUI.hidden = true;
}
function revealBattleLoading(online) {
  window.gameLoading?.endMatch();
  document.body.classList.add('matchTransition');
  boot.dataset.phase = 'loading';
  boot.classList.add('matchTransition', 'mapLoad');
  resourceLoadingInProgress = true;
  onlineBattleLoading = online;
  deployButton.hidden = true;
  state = 'loading';
  keys = {};
  mouse = [false, false];

  showLoadingScreen();
  hideBattlePanels();
  release();
}
function endBattleCover(immediate = false) {
  // Не дозволяємо відкладеному статусу оновити заставку після виходу.
  window.loadingStages.end();
  resourceLoadingInProgress = false;
  onlineBattleLoading = null;
  document.body.classList.remove('matchTransition');

  if (immediate) {
    clearTimeout(bootFadeTimer);
    bootFadeTimer = undefined;
    boot.hidden = true;
    boot.classList.remove('bootFading');
  } else baseHideLoadingScreen();
  boot.classList.remove('matchTransition');
}
function renderBattleDestination() {
  if (!player) return;
  resize();
  if (state === 'teamselect') {
    drawDeploymentBackground(performance.now());
  } else {
    runWebGPUGameFrame(() => {
      drawWorld([player.x, player.y + eyeHeight(player), player.z], player.yaw, player.pitch, 1);
      if (!player.dead) drawWeapon();
    });
  }
}
// Підготовка ресурсів і запуск бою.
async function loadBattle(run, online, autoDeploy = false, retryOnline = null) {
  if (!online && (!studioRangeSession || modeIndex !== TRAINING_MODE_ID)) return false;
  const id = ++loadingRequestId;
  const current = () => id === loadingRequestId;
  const attemptMap = mapIndex, attemptMode = modeIndex;
  let stage = 'PREPARE';
  window.lastBattleLoadError = null;
  try {
    unlockAudio();
    revealBattleLoading(online);
    const battleAudio = audio ? loadFoley().catch(() => {}) : Promise.resolve();
    window.loadingStages.begin('battle');
    setLoadingProgress(0);
    await waitForPaint();
    if (!current()) return;
    // Карта, бойові модулі та анімації готуються одночасно під одним екраном.
    stage = 'BATTLE_RESOURCES';
    await window.loadingStages.track([
      ['battle', progress => window.gameModules.load('battle', progress)],
      ['animations', progress => window.ensureBattleAnimationAssets(progress, attemptMode)],
      ...(!online ? [['map', () => loadStudioRangeMap()]] : [])
    ], 0, 25, setLoadingProgress, () => current() && resourceLoadingInProgress && !window.startupError);
    if (!current()) return;
    setLoadingProgress(25);
    if (!online) {
      await waitForPaint();
      if (!current()) return;
    }
    stage = 'WORLD';
    window.loadingStages.setStage('map');
    const originalLock = lock;
    lock = () => {};
    terrainBakeState.loadingBudget = id;
    try {
      try {
        if (!online) { mapIndex = attemptMap; modeIndex = attemptMode; }
        await run();
      } finally {
        lock = originalLock;
      }
      if (!current()) return false;
      state = 'loading';
      hideBattlePanels();
      const total = Math.max(1, Math.ceil(N / 8) ** 2);
      let stalledBatches = 0;
      while (terrainBakeState.pending.size) {
        if (!current()) return;
        setLoadingProgress(
          25 + Math.floor(38 * clamp(1 - terrainBakeState.pending.size / total, 0, 1))
        );
        // Звільняємо цикл навіть у прихованих вкладках, щоб працювали скасування й мережеві події.
        await new Promise((resolve) => {
          let done = false, frame = null;
          const finish = () => {
            if (done) return;
            done = true;
            clearTimeout(timer);
            if (frame !== null) cancelAnimationFrame(frame);
            resolve();
          };
          const timer = setTimeout(finish, document.hidden ? 0 : 90);
          if (!document.hidden) frame = requestAnimationFrame(finish);
        });
        if (!current()) return;
        const before = terrainBakeState.pending.size;
        rebuild();
        stalledBatches = terrainBakeState.pending.size < before ? 0 : stalledBatches + 1;
        if (stalledBatches >= 8) throw Error('Map geometry preparation stalled');
      }
    } finally {
      if (terrainBakeState.loadingBudget === id) terrainBakeState.loadingBudget = false;
    }

    setLoadingProgress(65);
    await waitForPaint();
    if (!current()) return;
    stage = 'EQUIPMENT';
    if (audio) {
      window.loadingStages.setStage('sound');
      await optionalStartupTask(() => battleAudio, 6000);
      warmPlayerFoley();
    }
    if (!current()) return;
    setLoadingProgress(82);
    await waitForPaint();
    if (!current()) return;
    stage = 'RENDER';
    window.loadingStages.setStage('deploy');
    if (!current()) return;
    if (online && !netActive) {
      menu();
      return;
    }
    await waitForPaint();
    if (!current()) return;
    stage = 'DEPLOY';
    if (!online && studioRangeSession) {
      deployStudioRange();
      finishBattle(false);
      return true;
    }
    if (typeof openTeam === 'function' && (!online || player.awaitingDeployment)) {
      openTeam();
      renderBattleDestination();
      setLoadingProgress(90);
      await readyDeploymentImages();
      if (!current()) return;
      setLoadingProgress(94);
      await warmDeploymentImages(current);
      if (!current()) return;
      window.loadingStages.setStage('final');
      setLoadingProgress(100);
      await waitForPaint();
      if (!current()) return false;
      endBattleCover();
      return true;
    }
    finishBattle(false);
    return true;
  } catch (e) {
    if (!current()) return;
    console.error('Battle loading:', stage, e);
    window.lastBattleLoadError = { stage, message: String(e?.message || e), stack: String(e?.stack || '') };
    const uk = gameLanguage === 'uk',
      retryMap = attemptMap,
      retryMode = attemptMode,
      range = studioRangeSession;
    resourceLoadingInProgress = false;
    onlineBattleLoading = null;
    try {
      endBattleCover(true);
      menu();
    } catch (cleanup) {
      console.error(cleanup);
      state = 'menu';
      $('menu').hidden = false;
      boot.hidden = true;
    }
    const retry = range
      ? () => startStudioRange(range.kind, range.k, range.look, range.onReturn, range.onEnter)
      : retryOnline;
    const disconnected = navigator.onLine === false,
      interrupted = e?.code === 'MAP_NETWORK';
    if (disconnected || interrupted) {
      showGameError(
        disconnected
          ? uk ? 'Немає інтернет-з’єднання' : 'No internet connection'
          : uk ? 'Завантаження перервано' : 'Download interrupted',
        disconnected
          ? uk ? 'Перевірте підключення до інтернету та спробуйте ще раз.' : 'Check your internet connection and try again.'
          : uk ? 'Не вдалося завантажити ресурси карти. Перевірте з’єднання та спробуйте ще раз.' : 'Could not download map resources. Check your connection and try again.',
        retry
      );
      return;
    }
    showGameError(
      range
        ? uk
          ? 'Помилка завантаження полігона'
          : 'Training range loading error'
        : uk
          ? 'Помилка завантаження'
          : 'Loading error',
      (range
        ? uk
          ? 'Не вдалося підготувати полігон. Код етапу: '
          : 'Could not prepare the range. Stage: '
        : uk
          ? 'Не вдалося запустити бій. Код етапу: '
          : 'Could not start the battle. Stage: ') + stage,
      retry
    );
  } finally {
    if (current()) prepBusy = false;
  }
}
function finishBattle(capture) {
  deployButton.hidden = true;
  teamUI.hidden = true;
  state = 'play';
  if (!netActive) {
    beginLocalSpawnDrop(player);
    for (const b of bots) if (!b.dead) beginLocalSpawnDrop(b);
  }
  unlockAudio();
  recoverAudio(true);
  if (!netActive && !studioRangeSession) {
    grantShield(player);
    for (const b of bots) if (!b.dead) grantShield(b);
  }
  $('hud').hidden = false;
  keys = {};
  mouse = [false, false];
  last = performance.now();
  perf.stamp = 0;
  perf.frames = 0;
  perf.samples = 0;
  perf.fps = 0;
  resetAdaptiveResolution();
  renderBattleDestination();
  if (resourceLoadingInProgress) {
    window.loadingStages.setStage('final');
    setLoadingProgress(100);
  }
  endBattleCover();
  if (capture) lock();
}
deployButton.onclick = () => finishBattle(true);
// Обидва режими проходять спільну перевірку, а вже потім екран ресурсів.
start = function () {
  if (!window.accountService?.signedIn) { location.reload(); return; }
  if (!studioRangeSession || modeIndex !== TRAINING_MODE_ID) return false;
  return startRangePreflight(startBaseAssetLoading);
};
startOnline = function (m) {
  const retry = window.makeServerRetry?.(m.room) || (() => connectList());
  return startBattlePreflight(() => onlineBase(m), {
    online: true, map: m.room?.map, mode: m.room?.mode, retry
  });
};
const menuBattleCover = menu;
menu = function () {
  // Скасована перевірка не має права пізніше запустити матч.
  cancelBattlePreflight();
  if (resourceLoadingInProgress) {
    ++loadingRequestId;
    resourceLoadingInProgress = false;
    onlineBattleLoading = null;
    baseHideLoadingScreen();
  }
  onlineBattleLoading = null;
  prepBusy = false;
  document.body.classList.remove('matchTransition');
  boot.classList.remove('matchTransition');
  const result = menuBattleCover();
  window.gameMaintenance?.sync();
  return result;
};

