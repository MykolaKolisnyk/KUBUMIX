// Головний Event Sheet гри: стан бою, оновлення, введення та рендеринг.
'use strict';

const gameFrameLimiter = createFrameLimiter();
const gameScheduler = createFrameScheduler(runGameFrame,
  'engine/core/runtime/background-clock.js?v=' + GAME_BUILD_VERSION);
function scheduleGameFrame() { gameScheduler.schedule(); }
document.addEventListener('visibilitychange', () => {
  if (!gameScheduler.started) return;
  gameScheduler.cancel();
  if (document.hidden) {
    keys = {};
    mouse = [false, false];
    aim = false;
    mouseSmoothingState = [0, 0, -Infinity];
  }
  last = performance.now();
  gameFrameLimiter.reset(last);
  perf.stamp = 0;
  perf.frames = 0;
  scheduleGameFrame();
});

function runGameFrame(now) {
  // Зберігаємо чутливість миші; у пропущених через ліміт кадрах не обчислюємо графіку, звук чи HUD.
  try {
    flushMouseSmoothing(now);
  } catch (error) {
    console.error(error);
  }
  if (!document.hidden && !gameFrameLimiter.allows(now, cfg.fpsLimit || 0)) {
    scheduleGameFrame();
    return;
  }
  // Нейтральне керування офіційним сервером через фоновий годинник.
  if (document.hidden && typeof window.runBackgroundNetwork === 'function') {
    try {
      window.runBackgroundNetwork(now);
    } catch (error) {
      console.error(error);
    }
  }
  frame(now);
}
function frame(now) {
  if (typeof gameHostPaused !== "undefined" && gameHostPaused && state === "play" && typeof pause === "function") pause();
  try {
    let dt = clamp((now - last) / 1000, 0, document.hidden && !netActive ? 1.05 : 0.25);
    last = now;
    let active = state === 'play' || state === 'chat';
    if (active && !document.hidden) {
      resize();
      if (!perf.stamp) perf.stamp = now;
      perf.frames++;
      if (now - perf.stamp >= 1000) {
        perf.fps = Math.round((perf.frames * 1000) / (now - perf.stamp));
        perf.frames = 0;
        perf.stamp = now;
        perf.samples++;
        if (perf.auto && perf.samples >= 2)
          updateAdaptiveResolution(now);
        let el = $('fpsCombatFeedback');
        if (el && !el.hidden)
          el.textContent =
            typeof fpsDisplayText === 'function'
              ? fpsDisplayText()
              : perf.fps +
                ' FPS, ' +
                (gameRendererLabel()) +
                ', ' +
                Math.round((canvas.width / Math.max(1, innerWidth)) * 100) +
                '%';
      }
    } else {
      perf.stamp = 0;
      perf.frames = 0;
    }
    if (state === 'play' || state === 'chat') {
      // Онлайн-рух дробиться на безпечні фізичні кроки у network/match/prediction.
      if (netActive) update(dt);
      else {
        let sim = Math.min(dt, document.hidden ? 1.05 : 0.12),
          steps = Math.max(1, Math.ceil(sim / 0.0334));
        for (let i = 0; i < steps; i++) {
          if (state !== 'play' && state !== 'chat') break;
          update(sim / steps);
        }
      }
    } else if (state === 'teamselect' && battleRedeploy) {
      // Онлайн-рух дробиться на безпечні фізичні кроки у network/match/prediction.
      if (netActive) update(dt);
      else stepBattleRedeploy(dt);
    }
    if (!document.hidden && state === 'play' && typeof tryAutomaticPickup === 'function') tryAutomaticPickup();
    if (state === 'play' || state === 'chat' || (state === 'teamselect' && battleRedeploy)) {
      if (typeof updateBodies === 'function') updateBodies(dt);
    }
    if (
      typeof netActive !== 'undefined' &&
      netActive &&
      !active &&
      !(state === 'teamselect' && battleRedeploy)
    ) {
      idleOnline(dt);
      if (state === 'spectate' && typeof updateBodies === 'function') updateBodies(dt);
    }
    if (state === 'spectate' && !netActive) {
      update(Math.min(dt, 0.05));
      if (state === 'spectate') updateBodies(dt);
    }
    window.tickSprintPeripheralBlur?.(dt);
    if (document.hidden) {
      scheduleGameFrame();
      return;
    }
    if (player && state !== 'menu' && state !== 'teamselect') paintAimPresentation();
    runWebGPUGameFrame(() => {
    if (state === 'menu') {
    } else if (state === 'spectate' && player) {
      resize();
      const v = deploymentSpectatorView(now);
      drawWorld(v.eye, v.yaw, v.pitch, v.zoom || 1, v.roll || 0);
      if (spectatorCombatModels) drawWeapon(spectatorCombatModels);
    } else if (state === 'teamselect' && player) {
      refreshDeploymentBackground(now);
    } else if (
      state !== 'loading' &&
      player &&
      (active || window.isBattleSettingsOpen?.() || perf.lastState !== state || dirty)
    ) {
      if (!active && window.isBattleSettingsOpen?.()) resize();
      if (player.dead && typeof fallenView === 'function') {
        const v = fallenView();
        drawWorld(v.eye, v.yaw, v.pitch, v.zoom || 1, v.roll || 0);
      } else {
        drawWorld([player.x, player.y + eyeHeight(player), player.z],
          player.yaw, player.pitch, aimPresentationZoom(), 0);
      }
      if (state !== 'end' && state !== 'teamselect') {
        if (player.dead && spectatorCombatModels) drawWeapon(spectatorCombatModels);
        else drawWeapon();
      }
    }
    });
    if (typeof paintSmoke === 'function' && state !== 'teamselect') paintSmoke();
    perf.lastState = state;
    scheduleGameFrame();
  } catch (e) {
    console.error(e);
    try {
      release();
      if (typeof hideLoadingScreen === 'function') hideLoadingScreen();
    } catch {}
    window.showSystemErrorDialog('Match startup error',
      'The game encountered an unexpected error. Restart the game.',
      [['Restart game', retryGraphics, true]]);
  }
}

