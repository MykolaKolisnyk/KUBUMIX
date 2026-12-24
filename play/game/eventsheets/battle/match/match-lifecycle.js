// Стан, запуск, пауза, завершення матчу та керування курсором.

'use strict';
// Зберігаємо порядок ініціалізації останніх моделей.
Object.assign(classes, buildWeaponCatalog(["kx77","kx66","vx62","mx47","ex60","hx80"], 'stats'));

// Спільний стан матчу та початкові значення.

let localTeam = 0;
// Відлік онлайн-розминки та початкова затримка небезпеки після старту матчу.
const MATCH_COUNTDOWN_SECONDS = 15;
const MODE_START_DELAY_SECONDS = 10;
// Секунди підготовки після завершення хвилі виживання.
function survivalIntermission(waveNumber) {
  return Math.min(60, 20 + Math.max(0, Math.floor(Number(waveNumber) || 1) - 1) * 5);
}
let battleLocal = null,
  battleClock = { owner: -1, elapsed: 0 };
let state = 'menu',
  player = null,
  bots = [],
  scores = [0, 0, 0, 0],
  time = 480,
  wave = 0,
  waveWait = 0,
  kills = 0,
  deaths = 0,
  builds = 0,
  damageFlash = 0,
  feed = [],
  particles = [],
  tracers = [],
  cool = 0,
  reload = 0,
  recoil = 0,
  slot = 1,
  blocksLeft = 20,
  mag = [0, 12],
  reserve = [0, 72],
  classDef = classes.kx12,
  keys = {},
  mouse = [false, false],
  last = performance.now(),
  matchElapsed = 0,
  aim = false,
  medCooldown = 0;
let audio;

// Початок локального матчу.

// Починає локальний матч: створює карту, розподіляє гравців за командами, видає стартове спорядження та
// переводить UI у бойовий режим.
function start() {
  if (!window.studioRangeSession || modeIndex !== TRAINING_MODE_ID) return false;
  if (!window.accountService?.signedIn) { location.reload(); return; }
  unlockAudio();
  resetBattleVisuals();
  genMap();
  rebuild();
  classDef = getPrimaryWeaponStats($('class').value);
  player = null;
  bots = [];
  localTeam = [3, TRAINING_MODE_ID, 5].includes(modeIndex) ? 0 : clamp(localTeam, 0, modes[modeIndex].teams - 1);
  let { x, y, z } = localSpawnPosition(localTeam);
  player = {
    x,
    y,
    z,
    vy: 0,
    team: localTeam,
    yaw: spawnYaw(localTeam),
    pitch: 0,
    crouchAmount: 0,
    jumpHeld107: false,
    actorMotionState: null,
    hp: classDef.hp,
    armor: ownedEquipmentState.vest ? classDef.armor : 0,
    dead: 0
  };
  bots = [];
  scores = [0, 0, 0, 0];
  time = 0;
  wave = 0;
  waveWait = MODE_START_DELAY_SECONDS;
  kills = deaths = builds = 0;
  matchElapsed = 0;
  particles = [];
  tracers = [];
  feed = [];
  cool = reload = recoil = damageFlash = medCooldown = 0;
  slot = 1;
  const kit = getClassEquipmentKit(equipped);
  blocksLeft = kit.blocks;
  resetCombatSupplies();
  mag = [getLocalMagazineCapacity(0), getLocalMagazineCapacity(1)];
  reserve = [getLocalMagazineCapacity(0) * 4, sideAmmo(ownedEquipmentState.side).reserve];
  state = 'play';
  $('menu').hidden = true;
  $('modal').hidden = true;
  $('hud').hidden = false;
  keys = {};
  mouse = [false, false];
  updateHUD();
  lock();
}

// Вхід і вихід із бою, пауза, відновлення та захоплення курсора.

// Захоплення і звільнення курсора.

function lock() {
  if (window.gameTouchInput?.enabled() || window.isBattleSettingsOpen?.() || document.pointerLockElement === canvas) return;
  try {
    canvas.focus({ preventScroll: true });
    let p = canvas.requestPointerLock();
    // Відмова браузера не показує повідомлення: наступний клік повторить захоплення.
    if (p && p.catch) p.catch(() => {});
  } catch {}
}
function release() {
  if (document.pointerLockElement === canvas) document.exitPointerLock();
}

// Вихід з бою, завершення, пауза та відновлення.

function menu() {
  // Закриваємо резерв у фоні, не затримуючи вихід до меню.
  if (typeof leaveOnline === 'function') leaveOnline();
  if (typeof resetBattleVisuals === 'function') resetBattleVisuals();
  clearBattleNotices();
  state = 'menu';
  if (typeof releaseBattleTerrain === 'function') releaseBattleTerrain();
  release();
  $('hud').hidden = true;
  $('board').hidden = true;
  $('menu').hidden = false;
  closeModal();
  keys = {};
  mouse = [false, false];
  $('profile').textContent = "LEVEL " + progression.info(xp).level + ', ' + xp + ' XP';
}
// Єдиний шлях явного виходу; menu() лишається нейтральним для помилок і банів.
function leaveMatchToMenu() {
  const exitedMatch = ['teamselect','spectate','play','chat','pause','end'].includes(state) &&
    !(typeof studioRangeSession !== 'undefined' && studioRangeSession);
  menu();
  if (exitedMatch && state === 'menu') window.dispatchEvent(new Event('kubumix:battle-exit'));
}
function finish(win) {
  if (state !== 'play') return;
  if (win !== null) sound(win ? 'win' : 'lose');
  state = 'end';
  release();
  mouse = [false, false];
  keys = {};
  modal(
    win === null ? 'DRAW' : win ? 'VICTORY' : 'DEFEAT',
    `<p class="ui-game-finish-p">${modeIndex === 3 ? 'Wave reached: ' + wave : 'Your team score: ' + scores[player.team]}</p><p class="ui-game-finish-p">KILLS: <b class="ui-game-finish-b">${kills}</b>, DEATHS: <b class="ui-game-finish-b">${deaths}</b>, BLOCKS: <b class="ui-game-finish-b">${builds}</b></p><p class="ui-game-finish-p">TOTAL XP: <b class="ui-game-finish-b">${xp} XP</b></p>`,
    [
      ["MAIN MENU", leaveMatchToMenu]
    ],
    'MATCH RESULTS'
  );
}
function pause() {
  if (state !== 'play') return;
  if (typeof netActive !== 'undefined' && netActive) sendIdle();
  state = 'pause';
  release();
  keys = {};
  mouse = [false, false];
  $('board').hidden = true;
  modal(
    'PAUSE',
    "<p class=\"ui-game-pause-p\">RESUME TO RETURN TO THE MATCH. ONLINE MATCHES CONTINUE WHILE PAUSED.</p>",
    [
      ["RESUME", resume, true],
      ["SETTINGS", () => settings(true)],
      ["MAIN MENU", leaveMatchToMenu]
    ]
  );
}
function resume() {
  unlockAudio();
  state = 'play';
  closeModal();
  lock();
}
