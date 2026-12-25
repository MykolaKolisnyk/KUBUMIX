// Організовує початковий запуск: перевіряє ресурси та середовище, готує інтерфейс, після чого дозволяє
// перехід у меню.

'use strict';
// Встановлюємо фазу без проміжного приховування поточного екрана.
function setBootPhase(phase) {
  boot.dataset.phase = phase;
  boot.classList.remove('bootPhaseExit');
}
async function bootPhase(phase) {
  if (window.startupError) return false;
  if (boot.dataset.phase === phase) return true;
  setBootPhase(phase);
  return true;
}
// Критичні етапи завершуються до відкриття меню. Помилка, зареєстрована
// паралельним модулем під час очікування, зупиняє решту запуску.
async function startup() {
  resourceLoadingInProgress = true;
  try {
    if (!(await bootPhase('loading'))) return;
    window.startupStageName = 'ASSETS';
    await startupAssets();
    if (window.startupError) return;
    window.mainMenuAssetsReady = true;
    // Сайт перевірив прийняття документів під час реєстрації акаунта.
    $('menu').inert = false;
    $('menu').classList.remove('menuHiddenDuringStartup');
    await waitForPaint();
    if (window.startupError) return;
    window.startupStageName = 'MAINTENANCE';
    window.loadingStages.setStage('final');
    // Мережевий статус має обмежений бюджет і не блокує запуск без кінця.
    await optionalStartupTask(() => window.gameMaintenance?.refresh(), 2800);
    if (!window.startupError) setLoadingProgress(100);
  } finally {
    resourceLoadingInProgress = false;
  }
  if (window.startupError) return;
  window.startupStageName = 'MENU';
  hideLoadingScreen();
  // Фон і нижня панель лишаються в початковому стані протягом наявного
  // 270-мс fade-out. Прибираємо атрибут лише після приховування заставки.
  if (!boot.hidden) await waitForDelay(270);
  if (window.startupError) return;
  boot.removeAttribute('data-initial-load');
  window.gameMaintenance?.sync();
  if (window.startupError) return;
  window.startupStageName = '';
  window.dispatchEvent(new Event('kubumix:menu-ready'));
}

// Усі обов’язкові бібліотеки мають передати власну обіцянку готовності.
// Назва етапу потрапляє в консоль, а не в ігровий інтерфейс.
async function requireStartup(name, promise, report = null, status = null) {
  if (!promise || typeof promise.then !== 'function') throw Error(name + ': readiness missing');
  let timer, lastProgress = -1, lastChange = performance.now();
  const started = lastChange;
  const deadline = new Promise((_, reject) => {
    timer = setInterval(() => {
      const now = performance.now(), state = status?.();
      if (Number.isFinite(state?.progress) && state.progress > lastProgress) {
        lastProgress = state.progress;
        lastChange = now;
        report?.(lastProgress);
      }
      // Не приховуємо відсутній ресурс і не переходимо до гри без моделей.
      if (now - lastChange >= (status ? 90000 : 120000) || now - started >= 300000)
        reject(Error('Loading timed out' + (state ? ' (' + state.phase + ', ' + state.completed + '/' + state.total + ', last: ' + state.recent + ')' : '')));
    }, 250);
  });
  try { return await Promise.race([promise,deadline]); }
  catch (e) { throw Object.assign(Error(name + ': ' + (e?.message || e)), {code: e?.code}); }
  finally { clearInterval(timer); }
}
async function launchGame() {
  if (window.startupError) return;
  try {
    window.startupStageName = 'RENDERER';
    attachNativeGameFrame(await requireStartup('NATIVE_RENDERER', nativeRendererReady));
    window.startupStageName = 'MODELS';
    if (typeof netActive !== 'boolean' || typeof frame !== 'function' || typeof startLobbyLoop !== 'function')
      throw Error('Game modules failed to load');
    await window.loadingStages.track([
      ['weapons', report => requireStartup('MODEL_CATALOG', window.modelRuntimeReady, report, window.modelAssetStatus), 6],
      ['gear', () => requireStartup('CLASS_GEAR', window.classGearModelReady)],
      ['animations', () => requireStartup('POSE_LIBRARY', window.modelPoseReady)],
      ['menu', () => requireStartup('MENU_MODULES', window.gameModules.prepareMainMenuModules())],
      ['characters', () => requireStartup('MENU_CHARACTERS', window.ensureLobbyCharacterModels(window.accountService?.isGuest === true))]
    ], 65, 78, setLoadingProgress);
    if (window.startupError) return;
    window.startupStageName = 'RENDERER';
    await requireStartup('PREVIEW_RENDERER', gameWebGPUPreview());
    last = performance.now();
    startLobbyLoop();
    scheduleGameFrame();
    await startup();
  } catch (e) {
    window.reportStartupFailure((window.startupStageName || 'STARTUP') + ': ' + (e?.message || e), e?.code);
  }
}
launchGame();
