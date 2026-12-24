// Обробники миші та клавіатури, делегування бойових дій.

'use strict';

let mouseSmoothingState = [0, 0, -Infinity];
const SCOREBOARD_MOVEMENT_KEYS = new Set(['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight','ControlLeft','ControlRight','Space']);
let scoreboardRelockDeadline = 0, scoreboardRelockTimer = null;
const scoreboardMouseDelta = [0,0];
let scoreboardPointerPosition = null;
function isScoreboardMovementActive() {
  return state === 'play' && !document.hidden && !!player && !player.dead &&
    !$('board').hidden && !window.isBattleSettingsOpen?.();
}
// Одна умова активного руху і для клієнтської фізики, і для мережевих пакетів.
// Перехід до захопленого курсора асинхронний: не скидаємо ввід під час TAB.
function isMovementInputFocused() {
  return state === 'play' && !document.hidden && !window.isBattleSettingsOpen?.() &&
    (document.pointerLockElement === canvas || window.gameTouchInput?.active() || isScoreboardMovementActive() ||
      (scoreboardRelockDeadline > performance.now() && !!player && !player.dead));
}
function isCombatInputFocused() {
  return isMovementInputFocused() && $('board').hidden &&
    (document.pointerLockElement === canvas || window.gameTouchInput?.active()) && !scoreboardRelockDeadline;
}
// Налаштування сенсорного керування не впливають на клавіатуру та мишу.
function inputAimToggle() {
  return window.gameTouchInput?.enabled() ? cfg.touchAimToggle === true : cfg.aimToggle;
}
function inputCrouchToggle() {
  return window.gameTouchInput?.enabled() ? cfg.touchCrouchToggle === true : cfg.crouchToggle;
}
function resetScoreboardPointer() {
  scoreboardPointerPosition = null;
  scoreboardMouseDelta[0] = scoreboardMouseDelta[1] = 0;
}
function cancelScoreboardRelock() {
  clearTimeout(scoreboardRelockTimer);
  scoreboardRelockTimer = null;
  scoreboardRelockDeadline = 0;
}
function closeMovementScoreboard() {
  $('board').hidden = true;
  window.closeScoreboardActions?.();
  resetScoreboardPointer();
  cancelScoreboardRelock();
  if (state !== 'play' || document.hidden || window.isBattleSettingsOpen?.()) return;
  if (window.gameTouchInput?.enabled()) return;
  scoreboardRelockDeadline = performance.now() + 1000;
  scoreboardRelockTimer = setTimeout(() => {
    cancelScoreboardRelock();
    // Лише справжня відмова браузера від захоплення: зупинка, не застряглі клавіші.
    if (state === 'play' && $('board').hidden && document.pointerLockElement !== canvas) {
      if (typeof pressedKeyboardBindings !== 'undefined') pressedKeyboardBindings.clear();
      aim = false;
      if (typeof resetOnlineInput === 'function') resetOnlineInput();
      clearInput();
    }
  }, 1000);
  lock();
}
function smoothMouseInput(x, y, now) {
  const a = cfg.mouseSmoothing || 0;
  const dx = x + mouseSmoothingState[0],
    dy = y + mouseSmoothingState[1];
  mouseSmoothingState = [dx * a, dy * a, now];
  return [dx * (1 - a), dy * (1 - a)];
}
function flushMouseSmoothing(now) {
  if (!isCombatInputFocused() || !player || player.dead || window.gameTouchInput?.enabled()) {
    mouseSmoothingState = [0, 0, -Infinity];
    return;
  }
  if (!mouseSmoothingState[0] && !mouseSmoothingState[1]) return;
  const a = cfg.mouseSmoothing || 0,
    dt = Math.max(1, now - mouseSmoothingState[2]),
    retain = Math.pow(a, dt / 16.67),
    dx = mouseSmoothingState[0] * (1 - retain),
    dy = mouseSmoothingState[1] * (1 - retain);
  mouseSmoothingState = [mouseSmoothingState[0] - dx, mouseSmoothingState[1] - dy, now];
  player.yaw += dx;
  player.pitch = clamp(player.pitch - dy, -1.42, 1.42);
  if (Math.abs(mouseSmoothingState[0]) + Math.abs(mouseSmoothingState[1]) < 1e-7) {
    player.yaw += mouseSmoothingState[0];
    player.pitch = clamp(player.pitch - mouseSmoothingState[1], -1.42, 1.42);
    mouseSmoothingState = [0, 0, now];
  }
}
document.addEventListener('pointerlockchange', () => {
  mouseSmoothingState = [0, 0, -Infinity];
  scoreboardPointerPosition = null;
  if (document.pointerLockElement === canvas) {
    // Браузер може завершити попередній асинхронний запит уже після відкриття форми.
    if (window.isBattleSettingsOpen?.()) {
      cancelScoreboardRelock();
      release();
      return;
    }
    // Запізніле захоплення при вже відкритій таблиці не має переривати рух.
    if (isScoreboardMovementActive()) { release(); return; }
    if (scoreboardRelockDeadline > performance.now() && state === 'play' && !document.hidden &&
        !window.isBattleSettingsOpen?.()) {
      cancelScoreboardRelock();
      mouse = [false,false];
      if (netActive && player) send(inputPacket(false));
      return;
    }
    cancelScoreboardRelock();
    keys = {};
    mouse = [false, false];
    if (typeof pressedKeyboardBindings !== 'undefined') pressedKeyboardBindings.clear();
    if (netActive && player) {
      if (typeof resetOnlineInput === 'function') resetOnlineInput();
      sendIdle();
    }
    return;
  }
  // Швидкий TAB може закритися ще до завершення exitPointerLock.
  // Після фактичного звільнення пробуємо захопити курсор, не перериваючи рух.
  if (scoreboardRelockDeadline > performance.now() && isMovementInputFocused() && $('board').hidden) lock();
});
canvas.addEventListener('click', () => {
  if ($('board').hidden && state === 'play' && !window.isBattleSettingsOpen?.() && document.pointerLockElement !== canvas) lock();
});
document.addEventListener('mousemove', (e) => {
  if (isScoreboardMovementActive()) {
    // Вільний курсор: clientX/Y не залежать від одиниць movementX та його
    // стрибків після зміни pointer lock. Перша подія встановлює базову позицію.
    if (document.pointerLockElement === canvas) return;
    const x = Number(e.clientX), y = Number(e.clientY);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    if (scoreboardPointerPosition) {
      scoreboardMouseDelta[0] += x - scoreboardPointerPosition[0];
      scoreboardMouseDelta[1] += y - scoreboardPointerPosition[1];
    }
    scoreboardPointerPosition = [x,y];
    return;
  }
  if (isCombatInputFocused() && player && !player.dead) {
    const touch = e.gameTouchInput === true;
    const sensitivity = touch ? (cfg.touchSensitivity ?? 1) : cfg.sensitivity,
      aimSensitivity = touch ? (cfg.touchAimSensitivity ?? 1) : (cfg.aimSensitivity ?? 1),
      invertX = touch ? cfg.touchInvertX : cfg.invertX,
      invertY = touch ? cfg.touchInvertY : cfg.invertY;
    const sensitivityScale = 0.0022 * sensitivity * aimMouseScale() * (mouse[1] ? aimSensitivity : 1);
    const x = e.movementX * sensitivityScale * (invertX ? -1 : 1),
      y = e.movementY * sensitivityScale * (invertY ? -1 : 1);
    const [dx, dy] = touch ? [x, y] : smoothMouseInput(x, y, performance.now());
    player.yaw += dx;
    player.pitch = clamp(player.pitch - dy, -1.42, 1.42);
  }
});
document.addEventListener('mousedown', (e) => {
  if (isCombatInputFocused()) {
    if (e.button === 0) {
      if (mouse[0]) return;

      mouse[0] = true;
      isDryFireHeld = false;
      if (netActive && slot <= 2 && mag[slot - 1] <= 0 && !reload && !player?.dead && !player?.awaitingDeployment)
        playDryFireFeedback();
      if (slot === 3 && player && !player.dead && !player.awaitingDeployment && !player.zombie && !throwAction) {
        const supply = typeof selectedSupply === 'function' && selectedSupply();
        const count = supply ? shopEconomy.quantity('block:' + supply) : blocksLeft;
        if (count <= 0) sound('blockDepleted', .8);
        else if (!netActive) place();
      }
    }
    if (e.button === 2) pressAim();
  }
});
document.addEventListener('mouseup', (e) => {
  if (e.button === 0) mouse[0] = false;
  if (e.button === 2 && !inputAimToggle()) mouse[1] = false;
});
document.addEventListener(
  'wheel',
  (e) => {
    if (state === 'play' && !window.isBattleSettingsOpen?.() &&
        !window.gameUiScroll?.uiArea(e.target)) {
      e.preventDefault();
      {
      }
    }
  },
  { passive: false }
);
document.addEventListener('keydown', (e) => {
  if (state !== 'play' || window.isBattleSettingsOpen?.()) return;
  let code = e.code;
  const boardOpen = !$('board').hidden;
  if (boardOpen && !SCOREBOARD_MOVEMENT_KEYS.has(code)) return;
  if (!isCombatInputFocused() && !SCOREBOARD_MOVEMENT_KEYS.has(code) && code !== 'Escape' && code !== 'Tab') return;
  if (!isMovementInputFocused() && code !== 'Escape' && code !== 'Tab') return;
  const previousMovementControls = e.repeat || typeof getMovementControlsBeforeChange !== 'function' ? null : getMovementControlsBeforeChange(code);
  if (inputCrouchToggle() && ['ControlLeft', 'ControlRight'].includes(code)) {
    if (!e.repeat) keys[code] = !keys[code];
  } else keys[code] = true;
  if (['Space', 'Tab', 'ControlLeft', 'ControlRight'].includes(code) || e.ctrlKey) e.preventDefault();
  if (e.repeat) return;
  if (code === 'Space') sendJumpInputChange(true);
  else if (previousMovementControls) sendMovementInputChange(code, previousMovementControls);
  if (/^Digit[1-4]$/.test(code)) equip([0, 3, knifeChoice === 'bx06' ? 7 : 4, 1, 2][+code.slice(-1)]);
  if (code === 'KeyX') {
    e.preventDefault();
    beginPickup();
  }
  if (code === 'KeyQ') equip(8);
  if (code === 'KeyR') beginReload();
  if (code === 'Tab') {
    // Зберігаємо лише рух і фізичне зіставлення клавіш для коректного keyup.
    for (const key of Object.keys(keys)) if (!SCOREBOARD_MOVEMENT_KEYS.has(key)) delete keys[key];
    mouse = [false,false]; aim = false; reloadRequested = false;
    mousePressed.clear();
    cancelScoreboardRelock();
    resetScoreboardPointer();
    mouseSmoothingState = [0,0,-Infinity];
    $('board').hidden = false;
    if (netActive && player) send(inputPacket(false));
    board(); release();
  }
  if (code === 'Escape') pause();
});
document.addEventListener('keyup', (e) => {
  let code = e.code;
  const previousMovementControls = typeof getMovementControlsBeforeChange === 'function' ? getMovementControlsBeforeChange(code) : null;
  const jumpReleased = code === 'Space' && !!keys.Space;
  if (!inputCrouchToggle() || !['ControlLeft', 'ControlRight'].includes(code)) keys[code] = false;
  if (jumpReleased) sendJumpInputChange(false);
  else if (previousMovementControls) sendMovementInputChange(code, previousMovementControls);
  if (code === 'Tab' && !$('board').hidden) {
    closeMovementScoreboard();
  }
});
function suspendBattleInput() {

  cancelScoreboardRelock(); resetScoreboardPointer();
  if (state !== 'play') return;
  if (!netActive) { pause(); return; }
  keys = {};
  mouse = [false, false];
  aim = false;
  reloadRequested = false;
  mouseSmoothingState = [0, 0, -Infinity];
  if (typeof pressedKeyboardBindings !== 'undefined') pressedKeyboardBindings.clear();
  $('board').hidden = true;
  if (typeof resetOnlineInput === 'function') resetOnlineInput();
  sendIdle();
  // Браузер потребує нового кліку користувача для повторного захоплення курсора.
  release();
}
window.addEventListener('blur', suspendBattleInput);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) suspendBattleInput();
});

// Таблиця не передає натискання до бою та не відкриває інші бойові меню.
window.addEventListener('keydown',e=>{
  if ($('board').hidden || ['F1','F2'].includes(e.code)) return;
  if (SCOREBOARD_MOVEMENT_KEYS.has(e.code) && isScoreboardMovementActive()) {
    e.preventDefault();
    return;
  }
  e.preventDefault(); e.stopImmediatePropagation();
  if(e.code==='Escape') closeMovementScoreboard();
},true);
