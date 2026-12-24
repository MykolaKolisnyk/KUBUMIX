// Підказки завантаження: керування, словники і зміна підказок.

'use strict';

// Підказки та інструкції керування на екрані завантаження.

// Схема керування на екрані підготовки бою.

const loadingControlsGuide = $('loadGuide');
let guideSignature = '';
// Підказки беруть реальні налаштування клавіш, а не жорстко задані написи на схемі.
function renderLoadGuide(uk) {
  const sig = JSON.stringify([gameLanguage, keyboardBindings, mouseButtonBindings, cfg.spectatorPrev,
    cfg.spectatorNext, cfg.deathPrev, cfg.deathNext]);
  if (sig === guideSignature) return;
  guideSignature = sig;
  loadingControlsGuide.replaceChildren();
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
