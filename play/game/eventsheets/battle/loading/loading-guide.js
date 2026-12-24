// Підказки завантаження: керування, словники і зміна підказок.

'use strict';

// Підказки та інструкції керування на екрані завантаження.

// Схема керування на екрані підготовки бою.

const loadingControlsGuide = $('loadGuide');
let guideSignature = '';
// Сенсорна схема використовує назви та групування кнопок реального HUD.
const loadingTouchPointer = matchMedia('(pointer: coarse) and (hover: none)');
const loadingTouchActions = Object.freeze({
  run: ['RUN', 'БІГ', 'stamina', 'SPRINT'], crouch: ['CROUCH', 'ПРИСІСТИ', 'touchCrouch', 'CROUCH'],
  fire: ['FIRE', 'ВОГОНЬ', 'classAssault', 'FIRE'], aim: ['AIM', 'ПРИЦІЛ', 'classSniper', 'AIM'],
  jump: ['JUMP', 'СТРИБОК', 'touchJump', 'JUMP'], reload: ['RELOAD', 'ПЕРЕЗАРЯД.', 'refresh', 'RELOAD'],
  ability: ['ABILITY', 'ЗДІБНІСТЬ', 'role', 'CLASS / LOADOUT'], pickup: ['PICK UP', 'ПІДІБРАТИ', 'collection', 'PICK UP'],
  blocks: ['BLOCKS', 'БЛОКИ', 'grid', 'BLOCKS'], melee: ['MELEE', 'БЛИЖНЯ', 'knife', 'MELEE'],
  primary: ['PRIMARY', 'ОСНОВНА', 'primary', 'PRIMARY'], side: ['PISTOL', 'ПІСТОЛЕТ', 'side', 'PISTOL'],
  special: ['SPECIAL', 'СПЕЦ.', 'special', 'SPECIAL'], grenade: ['GRENADE', 'ГРАНАТА', 'grenade', 'GRENADE'],
  spray: ['SPRAY', 'СПРЕЇ', 'edit', 'SPRAYS'], supply: ['SUPPLY', 'ПОСТАЧ.', 'backpack288', 'SUPPLIES'],
  pause: ['MENU', 'МЕНЮ', 'settings', 'BATTLE MENU'], score: ['SCORE', 'РАХУНОК', 'stats', 'SCOREBOARD'],
  chat: ['CHAT', 'ЧАТ', 'touchChat', 'CHAT'], team: ['TEAM', 'КОМАНДА', 'team', 'CHANGE TEAM']
});
const loadingTouchGestures = Object.freeze({
  en: ['DRAG TO MOVE', 'SWIPE TO LOOK'], uk: ['РУХАЙТЕ ДЖОЙСТИК', 'ПРОВЕДІТЬ ДЛЯ ОГЛЯДУ'],
  cs: ['POHYB JOYSTICKEM', 'TAHEM SE ROZHLÉDNĚTE'], de: ['JOYSTICK BEWEGEN', 'WISCHEN ZUM UMSEHEN'],
  es: ['MUEVE EL JOYSTICK', 'DESLIZA PARA MIRAR'], fr: ['BOUGEZ LE JOYSTICK', 'GLISSEZ POUR REGARDER'],
  id: ['GESER JOYSTICK', 'USAP UNTUK MELIHAT'], it: ['MUOVI IL JOYSTICK', 'SCORRI PER GUARDARE'],
  pl: ['PORUSZAJ JOYSTICKIEM', 'PRZESUŃ, BY SIĘ ROZEJRZEĆ'], 'pt-br': ['MOVA O JOYSTICK', 'DESLIZE PARA OLHAR'],
  ro: ['MIȘCĂ JOYSTICKUL', 'GLISEAZĂ PENTRU A PRIVI'], tr: ['JOYSTICKİ HAREKET ETTİR', 'BAKMAK İÇİN KAYDIR']
});
function renderTouchLoadGuide(uk) {
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const local = (en, ua) => uk ? ua : (window.translateUiText?.(en) ?? en);
  const gestures = loadingTouchGestures[String(gameLanguage).toLowerCase()] || loadingTouchGestures.en;
  const gesturePaths = {
    touchJump: 'M12 21V4M5 11L12 4L19 11',
    touchCrouch: 'M12 3V20M5 13L12 20L19 13',
    touchChat: 'M3 4H21V17H10L5 21V17H3ZM7 9H17M7 13H14'
  };
  const drawIcon = key => {
    if (!Object.hasOwn(gesturePaths, key)) return window.createGameIcon?.(key);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    const path = document.createElementNS(svg.namespaceURI, 'path');
    path.setAttribute('d', gesturePaths[key]);
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '1.8');
    path.setAttribute('stroke-linejoin', 'round');
    path.setAttribute('stroke-linecap', 'round');
    svg.append(path);
    return svg;
  };
  const actions = new Map((window.gameTouchInput?.guideActions || []).map(action => [action.id, action]));
  const tile = id => {
    const [en, ua, icon, translation] = loadingTouchActions[id];
    const action = actions.get(id);
    const label = local(action?.en || en, action?.uk || ua);
    const cap = el('div', 'loadingGuideTouchButton');
    cap.dataset.action = id;
    cap.dataset.noTranslate = '';
    cap.title = local(translation, ua);
    cap.setAttribute('aria-label', cap.title);
    const graphic = icon && drawIcon(icon);
    if (graphic) cap.append(graphic);
    cap.append(el('span', 'loadingGuideTouchText', label));
    return cap;
  };
  const section = (cls, ids, gesture) => {
    const node = el('section', 'loadingGuideTouchGroup ' + cls);
    if (gesture) node.append(gesture);
    const grid = el('div', 'loadingGuideTouchGrid');
    ids.forEach(id => grid.append(tile(id)));
    node.append(grid);
    loadingControlsGuide.append(node);
  };
  const movement = el('div', 'loadingGuideTouchGesture');
  const joystick = el('span', 'loadingGuideTouchJoystick');
  joystick.append(el('i', 'loadingGuideTouchThumb'));
  movement.append(joystick, el('span', 'loadingGuideTouchLabel', gestures[0]));
  const look = el('div', 'loadingGuideTouchGesture');
  const swipe = el('span', 'loadingGuideTouchSwipe');
  if (window.createGameIcon) swipe.append(window.createGameIcon('move'));
  look.append(swipe, el('span', 'loadingGuideTouchLabel', gestures[1]));
  section('loadingGuideTouchMovement', ['run', 'crouch'], movement);
  section('loadingGuideTouchInventory', ['blocks', 'melee', 'primary', 'side', 'special', 'grenade', 'spray', 'supply']);
  section('loadingGuideTouchCombat', ['fire', 'aim', 'jump', 'reload', 'ability', 'pickup'], look);
  section('loadingGuideTouchSystem', ['pause', 'score', 'chat', 'team']);
}

// Підказки беруть реальні налаштування клавіш, а не жорстко задані написи на схемі.
function renderLoadGuide(uk) {
  const touch = window.gameTouchInput?.enabled() ?? loadingTouchPointer.matches;
  const sig = JSON.stringify([touch, gameLanguage, keyboardBindings, mouseButtonBindings, cfg.spectatorPrev,
    cfg.spectatorNext, cfg.deathPrev, cfg.deathNext]);
  if (sig === guideSignature) return;
  guideSignature = sig;
  loadingControlsGuide.replaceChildren();
  loadingControlsGuide.classList.toggle('loadingGuideTouch', touch);
  if (touch) { renderTouchLoadGuide(uk); return; }
  const gestures = loadingTouchGestures[String(gameLanguage).toLowerCase()] || loadingTouchGestures.en;
  const gesturePaths = {
    touchJump: 'M12 21V4M5 11L12 4L19 11',
    touchCrouch: 'M12 3V20M5 13L12 20L19 13',
    touchChat: 'M3 4H21V17H10L5 21V17H3ZM7 9H17M7 13H14'
  };
  const drawIcon = key => {
    if (!Object.hasOwn(gesturePaths, key)) return window.createGameIcon?.(key);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    const path = document.createElementNS(svg.namespaceURI, 'path');
    path.setAttribute('d', gesturePaths[key]);
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '1.8');
    path.setAttribute('stroke-linejoin', 'round');
    path.setAttribute('stroke-linecap', 'round');
    svg.append(path);
    return svg;
  };
  const actions = new Map(controlGroups.slice(0, 3).flatMap(group => group[2]).map(a => [a[1], a]));
  const shortened = {
    aim: ["AIM", "ПРИЦІЛ"],
    Digit2: ["KNIFE / SHOVEL", "НІЖ / ЛОПАТА"],
    Digit3: ["PRIMARY", "ОСНОВНА ЗБРОЯ"],
    Digit4: ["PISTOL", "ПІСТОЛЕТ"],
    KeyE: ["CLASS / LOADOUT", "КЛАС / СПОРЯДЖЕННЯ"],
    KeyX: ["PICK UP", "ПІДІБРАТИ ЗБРОЮ"],
    KeyV: ["SPRAYS", "СПРЕЇ"],
    KeyB: ["SUPPLIES", "ПОСТАЧАННЯ"],
    KeyQ: ["SPECIAL GEAR", "СПЕЦЗБРОЯ"]
  };
  // Окремі компактні переклади для вузьких плиток, не змінюючи загальні терміни UI.
  const compactKeys = { Digit3: 'GUIDE PRIMARY', KeyS: 'GUIDE BACKWARD' };
  const localizeLabel = (id, en, ua) => {
    if (uk) return ua;
    const key = compactKeys[id];
    const compact = key && window.translateUiText?.(key);
    return compact && compact !== key ? compact : (window.translateUiText?.(en) ?? en);
  };
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  function keyTile(action) {
    if (!action) return el('div', 'loadingGuideBlank');
    const [kind, id, en, ua] = action;
    const item = el('div', 'loadingGuideKeyTile');
    item.dataset.action = id;
    // Схема сама перекладається при зміні мови; observer не змінює клавіші й підписи повторно.
    item.dataset.noTranslate = '';
    const keyText = controlLabel(kind, id, uk);
    const cap = el('kbd', 'loadingGuideKeycap');
    if (kind === 'mouse' || id === '@LOOK') {
      const mouse = el('span', 'loadingGuideMouse');
      mouse.dataset.button = id === '@LOOK' ? 'look' : String(mouseButtonBindings[id]);
      mouse.append(el('i', 'loadingGuideMouseLeft'), el('i', 'loadingGuideMouseRight'), el('i', 'loadingGuideMouseWheel'));
      cap.classList.add('loadingGuideMouseCap');
      cap.append(mouse);
      cap.setAttribute('aria-label', uk ? keyText : (window.translateUiText?.(keyText) ?? keyText));
    } else {
      cap.textContent = id === 'Escape / ~' ? 'ESC / ~' : keyText;
      if (keyText.length > 5) cap.classList.add('loadingGuideWideKey');
    }
    const short = shortened[id];
    const labelText = localizeLabel(id, short?.[0] ?? en, short?.[1] ?? ua);
    const label = el('span', 'loadingGuideLabel', labelText);
    const full = uk ? ua : (window.translateUiText?.(en) ?? en);
    item.title = !uk && gameLanguage !== 'en' && full === en ? labelText : full;
    item.append(cap, label);
    return item;
  }
  function group(cls) {
    const section = el('section', 'loadingGuideGroup ' + cls);
    loadingControlsGuide.append(section);
    return section;
  }
  function row(parent, ids, cls) {
    const grid = el('div', 'loadingGuideKeyGrid ' + cls);
    for (const id of ids) {
      const tile = keyTile(id === null ? null : actions.get(id));
      if (tile) grid.append(tile);
    }
    parent.append(grid);
  }
  // Клавіатура ліворуч, дії бою посередині, миша — окремо праворуч.
  const movement = group('loadingGuideMovement');
  row(movement, [null, 'KeyW', null, 'KeyA', 'KeyS', 'KeyD'], 'loadingGuideMovementKeys');
  row(movement, ['ShiftLeft', 'ControlLeft'], 'loadingGuideMovementExtra');
  row(movement, ['Space'], 'loadingGuideMovementSpace');
  const combat = group('loadingGuideCombat');
  row(combat, ['Digit1', 'Digit2', 'Digit3', 'Digit4'], 'loadingGuideSlots');
  row(combat, ['KeyQ', 'KeyE', 'KeyR'], 'loadingGuideUtilityKeys');
  row(combat, [null, 'KeyG', null, 'KeyX', 'KeyV', 'KeyB'], 'loadingGuideUtilityKeys');
  const match = group('loadingGuideMatch');
  row(match, ['Escape / ~', 'Tab', 'Enter', 'KeyT', 'KeyM', 'F9'], 'loadingGuideMatchKeys');
  const mouse = group('loadingGuideMouseGroup');
  row(mouse, ['@LOOK'], 'loadingGuideMouseLook');
  row(mouse, ['fire', 'aim'], 'loadingGuideMouseButtons');

}

// Підказки доступні всіма мовами гри; англійська залишається основною.

// Перебудувати схему після завантаження нового словника, навіть без зміни прогресу.
document.addEventListener('game-language-changed', () => {
  guideSignature = '';
  if (!loadingControlsGuide.hidden) renderLoadGuide(gameLanguage === 'uk');
});

loadingTouchPointer.addEventListener?.('change', () => {
  guideSignature = '';
  if (!loadingControlsGuide.hidden) renderLoadGuide(gameLanguage === 'uk');
});
