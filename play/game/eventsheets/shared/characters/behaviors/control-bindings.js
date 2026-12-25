// Прив’язки клавіш і кнопок миші, перевірка, збереження та перенаправлення вводу.

const controlGroups = [
  [
    "MOVEMENT",
    "РУХ",
    [
      ['key', 'KeyW', "FORWARD", "УПЕРЕД"],
      ['key', 'KeyS', "BACKWARD", "НАЗАД"],
      ['key', 'KeyA', "LEFT", "ЛІВОРУЧ"],
      ['key', 'KeyD', "RIGHT", "ПРАВОРУЧ"],
      ['key', 'Space', "JUMP", "СТРИБОК"],
      ['key', 'ShiftLeft', "SPRINT", "БІГ"],
      ['key', 'ControlLeft', "CROUCH", "ПРИСІДАННЯ"],
      ['fixed', '@LOOK', "LOOK AROUND", "ОГЛЯД"]
    ]
  ],
  [
    "COMBAT & EQUIPMENT",
    "ЗБРОЯ ТА СПОРЯДЖЕННЯ",
    [
      ['mouse', 'fire', "FIRE / USE", "ПОСТРІЛ / ДІЯ"],
      ['mouse', 'aim', "AIM", "ПРИЦІЛЮВАННЯ"],
      ['key', 'KeyR', "RELOAD", "ПЕРЕЗАРЯДЖАННЯ"],
      ['key', 'Digit3', "PRIMARY WEAPON", "ОСНОВНА ЗБРОЯ"],
      ['key', 'Digit2', "MELEE WEAPONS", "ХОЛОДНА ЗБРОЯ"],
      ['key', 'Digit4', "SECONDARY WEAPON", "ДОПОМІЖНА ЗБРОЯ"],
      ['key', 'KeyQ', "SPECIAL EQUIPMENT", "СПЕЦСПОРЯДЖЕННЯ"],
      ['key', 'KeyG', "GRENADES", "ГРАНАТИ"],
      ['key', 'Digit1', "BLOCKS", "БЛОКИ"],
      ['key', 'KeyE', "CLASS ABILITY / BASE LOADOUT", "ЗДІБНІСТЬ КЛАСУ / СПОРЯДЖЕННЯ НА БАЗІ"],
      ['key', 'KeyX', "PICK UP WEAPON", "ПІДБІР ЗБРОЇ"],
      ['key', 'KeyV', "SPRAY WHEEL", "КОЛЕСО СПРЕЇВ"],
      ['key', 'KeyB', "SUPPLY BLOCKS", "БЛОКИ ПОСТАЧАННЯ"]
    ]
  ],
  [
    "MATCH CONTROLS",
    "КЕРУВАННЯ БОЄМ",
    [
      ['key', 'KeyM', "CHANGE TEAM", "ЗМІНА КОМАНДИ"],
      ['key', 'Tab', "SCOREBOARD", "ТАБЛИЦЯ ГРАВЦІВ"],
      ['key', 'Enter', "ALL CHAT", "ЗАГАЛЬНИЙ ЧАТ"],
      ['key', 'KeyT', "TEAM CHAT", "КОМАНДНИЙ ЧАТ"],
      ['fixed', 'Escape / ~', "BATTLE MENU", "МЕНЮ БОЮ"],
      ['key', 'F9', "FULLSCREEN", "ПОВНИЙ ЕКРАН"]
    ]
  ],
  [
    "SPECTATING",
    "СПОСТЕРЕЖЕННЯ",
    [
      ['spectator', 'spectatorPrev', "PREVIOUS PLAYER", "ПОПЕРЕДНІЙ ГРАВЕЦЬ"],
      ['spectator', 'spectatorNext', "NEXT PLAYER", "НАСТУПНИЙ ГРАВЕЦЬ"],
      ['spectator', 'deathPrev', "PREVIOUS AFTER DEATH", "ПОПЕРЕДНІЙ ПІСЛЯ ЗАГИБЕЛІ"],
      ['spectator', 'deathNext', "NEXT AFTER DEATH", "НАСТУПНИЙ ПІСЛЯ ЗАГИБЕЛІ"],
      ['fixed', 'Space / Enter', "RESPAWN", "ВІДРОДЖЕННЯ"],
      ['fixed', 'Escape / Enter', "BACK TO DEPLOYMENT", "ДО СПОРЯДЖЕННЯ"],
      ['fixed', 'Space', "NEXT SPECTATOR", "НАСТУПНИЙ ПРИ СПОСТЕРЕЖЕННІ"]
    ]
  ]
];
const defaultKeys = Object.freeze(
  Object.fromEntries(
    controlGroups
      .flatMap((g) => g[2])
      .filter((a) => a[0] === 'key')
      .map((a) => [a[1], a[1]])
  )
);
const keyboardBindings = { ...defaultKeys },
  mouseButtonBindings = { fire: 0, aim: 2 };
const isValidBindingKey = (k) =>
  /^(Key[A-Z]|Digit[0-9]|Arrow(Up|Down|Left|Right)|Space|Tab|Shift(Left|Right)|Control(Left|Right)|Alt(Left|Right)|Enter|Insert|Home|End|PageUp|PageDown|Minus|Equal|BracketLeft|BracketRight|Semicolon|Quote|Comma|Period|Slash|Backslash|Numpad[0-9]|F[2346789])$/.test(
    k
  );
function loadKeys() {
  try {
    const stored =
        JSON.parse(accountStore.getItem('key_bindings') || 'null') ||
        JSON.parse(accountStore.getItem('movement_keys') || '{}'),
      used = new Set();
    for (const k in keyboardBindings) {
      const v = stored[k];
      if (isValidBindingKey(v) && !used.has(v)) {
        keyboardBindings[k] = v;
        used.add(v);
      } else keyboardBindings[k] = null;
    }
    for (const k in keyboardBindings)
      if (!keyboardBindings[k]) {
        const v = [
          k,
          ...'HJKLUIOPBCFNVYZ'.split('').map((x) => 'Key' + x),
          ...Object.keys(defaultKeys)
        ].find((v) => !used.has(v));
        keyboardBindings[k] = v;
        used.add(v);
      }
    // Кнопки миші належать до серверних налаштувань, а не тимчасового сховища.
    const m = JSON.parse(accountStore.getItem('settings') || '{}')?.mouseBindings;
    if (m && [0, 1, 2].includes(m.fire) && [0, 1, 2].includes(m.aim) && m.fire !== m.aim)
      Object.assign(mouseButtonBindings, { fire: m.fire, aim: m.aim });
  } catch {}
}
loadKeys();
function saveKeys() {
  try {
    accountStore.setItem('key_bindings', JSON.stringify(keyboardBindings));
    cfg.mouseBindings = { ...mouseButtonBindings };
    accountStore.setItem('settings', JSON.stringify(cfg));
  } catch {}
}
// Display labels only: never modify stored physical keyboard codes.
function controlLabel(kind, id, uk) {
  const v = kind === 'key' ? keyboardBindings[id]
    : kind === 'spectator' ? cfg[id]
      : kind === 'mouse' ? mouseButtonBindings[id] : id;
  const locale = uk ? 'uk' : (typeof gameLanguage === 'string' ? gameLanguage : 'en');
  if (kind === 'mouse') return (locale === 'uk' ? ['ЛКМ','СКМ','ПКМ'] : ['LMB','MMB','RMB'])[v] || '';
  const space = {en:'SPACE',uk:'ПРОБІЛ',cs:'MEZERNÍK',de:'LEERTASTE',es:'ESPACIO',fr:'ESPACE',id:'SPASI',it:'SPAZIO',pl:'SPACJA','pt-BR':'ESPAÇO',ro:'SPAȚIU',tr:'BOŞLUK'};
  const mouse = {en:'MOUSE',uk:'МИША',cs:'MYŠ',de:'MAUS',es:'RATÓN',fr:'SOURIS',id:'MOUSE',it:'MOUSE',pl:'MYSZ','pt-BR':'MOUSE',ro:'MOUSE',tr:'FARE'};
  if (v === '@LOOK') return mouse[locale] || mouse.en;
  const display = {
    Space: space[locale] || space.en,
    ShiftLeft:'L SHIFT', ShiftRight:'R SHIFT',
    ControlLeft:'L CTRL', ControlRight:'R CTRL',
    AltLeft:'L ALT', AltRight:'R ALT',
    ArrowUp:'↑', ArrowDown:'↓', ArrowLeft:'←', ArrowRight:'→'
  };
  return String(v ?? '').split(/\s*\/\s*/).map(code =>
    display[code] || code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'NUM ').toUpperCase()
  ).join('/');
}
window.getFullscreenBinding = () => keyboardBindings.F9;
function resolveMappedKey(raw) {
  for (const k in keyboardBindings) if (keyboardBindings[k] === raw) return k;
  for (const [right, left] of [
    ['ShiftRight', 'ShiftLeft'],
    ['ControlRight', 'ControlLeft']
  ])
    if (raw === right) return keyboardBindings[left] === left ? left : 'Unbound168';
  return Object.hasOwn(defaultKeys, raw) ? 'Unbound168' : raw;
}
const pressedKeyboardBindings = new Map();
function handleRemappedKeyboardInput(e) {
  if (window.isControlCaptureActive) {
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.type === 'keydown' && !e.repeat) window.captureKeyBindingInput?.(e);
    return;
  }
  if (typeof state === 'undefined' || window.isBattleSettingsOpen?.()) return;
  const raw = e.code;
  if (e.type === 'keyup') {
    if (!pressedKeyboardBindings.has(raw)) return;
    Object.defineProperty(e, 'code', { value: pressedKeyboardBindings.get(raw), configurable: true });
    pressedKeyboardBindings.delete(raw);
    return;
  }
  if (state !== 'play' || (typeof player !== 'undefined' && player?.dead)) return;
  let code = pressedKeyboardBindings.get(raw) || resolveMappedKey(raw);
  pressedKeyboardBindings.set(raw, code);
  if (code !== raw) Object.defineProperty(e, 'code', { value: code, configurable: true });
  if (code === 'Unbound168') {
    e.preventDefault();
    e.stopImmediatePropagation();
  }
}
const mousePressed = new Map();
function handleRemappedMouseInput(e) {
  if (window.isControlCaptureActive) {
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.type === 'mousedown') window.captureMouseBindingInput?.(e.button);
    return;
  }
  // Інтерфейс налаштувань отримує фізичні кліки без бойового перепризначення;
  // спеціальне захоплення нового mouse binding вище продовжує працювати.
  if (window.isBattleSettingsOpen?.()) {
    mousePressed.clear();
    return;
  }
  if (typeof state !== 'undefined' && state === 'play' && (!$('board').hidden ||
      (typeof scoreboardRelockDeadline !== 'undefined' && scoreboardRelockDeadline > performance.now()))) {
    mousePressed.clear();
    // Поки браузер асинхронно звільняє pointer lock, не передаємо клік у бій.
    if (document.pointerLockElement === canvas) {
      e.preventDefault(); e.stopImmediatePropagation();
    }
    return;
  }
  /* Режим спрею перехоплює фізичні кнопки раніше за стрільбу. */
  if (
    typeof handleSupplyMouse === 'function' &&
    handleSupplyMouse(e)
  )
    return;
  if (typeof handleSprayMouse === 'function' && handleSprayMouse(e)) return;
  const raw = e.button;
  if (e.type === 'mouseup' && mousePressed.has(raw)) {
    const code = mousePressed.get(raw);
    mousePressed.delete(raw);
    Object.defineProperty(e, 'button', { value: code, configurable: true });
    return;
  }
  if (
    e.type === 'mouseup' &&
    typeof state !== 'undefined' &&
    state === 'play' &&
    document.pointerLockElement === canvas
  ) {
    e.stopImmediatePropagation();
    return;
  }
  if (
    e.type !== 'mousedown' ||
    typeof state === 'undefined' ||
    state !== 'play' ||
    document.pointerLockElement !== canvas
  )
    return;
  const code = raw === mouseButtonBindings.fire ? 0 : raw === mouseButtonBindings.aim ? 2 : -1;
  if (code < 0) {
    e.preventDefault();
    e.stopImmediatePropagation();
    return;
  }
  mousePressed.set(raw, code);
  if (code !== raw) Object.defineProperty(e, 'button', { value: code, configurable: true });
}
window.addEventListener('mousedown', handleRemappedMouseInput, true);
window.addEventListener('mouseup', handleRemappedMouseInput, true);
window.addEventListener('blur', () => mousePressed.clear());
window.addEventListener('keydown', handleRemappedKeyboardInput, true);
window.addEventListener('keyup', handleRemappedKeyboardInput, true);
window.addEventListener('blur', () => pressedKeyboardBindings.clear());

// Перетворення локального вводу на команди вибраного класу.
function movementControls(p, keys, idle = false, heavy = false, mine = false) {
  const active = !idle && !heavy;
  return {
    f: active ? (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0) : 0,
    s: active ? (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) : 0,
    run:
      active &&
      !mine &&
      !!keys.KeyW &&
      !keys.KeyS &&
      !keys.KeyA &&
      !keys.KeyD &&
      !!(keys.ShiftLeft || keys.ShiftRight),
    swimFast: active && !mine && !!(keys.ShiftLeft || keys.ShiftRight),
    jump: active && !!keys.Space,
    crouch: idle ? !!(p?.crouchAmount > 0.5) : heavy || !!(keys.ControlLeft || keys.ControlRight)
  };
}
function localMotionControls(idle = false) {
  return classMovementFor(player).controls(
    player,
    keys,
    idle || document.hidden || !!window.isBattleSettingsOpen?.(),
    heavyCrouch(),
    typeof mineMotionActive === 'function' && mineMotionActive()
  );
}
