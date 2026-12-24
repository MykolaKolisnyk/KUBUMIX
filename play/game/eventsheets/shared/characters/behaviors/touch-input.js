// Сенсорне керування використовує ті самі команди, обмеження та мережеві пакети, що й миша/клавіатура.
'use strict';
(() => {
  const coarsePointer = matchMedia('(pointer: coarse) and (hover: none)');
  let touchMode = coarsePointer.matches, focused = true;
  let lastPlayer = null, lastSpawn = null, lastLanguage = '', lastAppearance = '', wasActive = false;
  const pointers = new Map(), heldKeys = new Set();
  const directions = ['KeyW', 'KeyA', 'KeyS', 'KeyD'];
  const root = document.createElement('div');
  root.id = 'touchBattleControls';
  root.hidden = true;
  root.setAttribute('aria-label', 'Touch battle controls');
  const look = document.createElement('div');
  look.className = 'touchBattleLook';
  const joystick = document.createElement('div');
  joystick.className = 'touchBattleJoystick';
  joystick.setAttribute('role', 'group');
  joystick.setAttribute('aria-label', 'Movement');
  const thumb = document.createElement('i');
  joystick.append(thumb);
  const buttons = new Map();
  const makeGroup = name => { const group = document.createElement('div'); group.className = 'touchBattleGroup ' + name; root.append(group); return group; };
  root.append(look, joystick);
  const combat = makeGroup('touchBattleActions');
  const inventory = makeGroup('touchBattleInventory');
  const system = makeGroup('touchBattleSystem');
  const movement = makeGroup('touchBattleMovement');
  const add = (group, id, code, en, uk, mode = 'key') => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.touchAction = id;
    button.dataset.touchMode = mode;
    button.setAttribute('aria-pressed', 'false');
    group.append(button);
    buttons.set(id, { button, code, en, uk, mode });
    return button;
  };
  add(combat, 'fire', 0, 'FIRE', 'ВОГОНЬ', 'mouse');
  add(combat, 'aim', 2, 'AIM', 'ПРИЦІЛ', 'mouse');
  add(combat, 'jump', 'Space', 'JUMP', 'СТРИБОК');
  add(combat, 'reload', 'KeyR', 'RELOAD', 'ПЕРЕЗАРЯД.');
  add(combat, 'ability', 'KeyE', 'ABILITY', 'ЗДІБНІСТЬ');
  add(combat, 'pickup', 'KeyX', 'PICK UP', 'ПІДІБРАТИ');
  add(inventory, 'blocks', 'Digit1', 'BLOCKS', 'БЛОКИ');
  add(inventory, 'melee', 'Digit2', 'MELEE', 'БЛИЖНЯ');
  add(inventory, 'primary', 'Digit3', 'PRIMARY', 'ОСНОВНА');
  add(inventory, 'side', 'Digit4', 'PISTOL', 'ПІСТОЛЕТ');
  add(inventory, 'special', 'KeyQ', 'SPECIAL', 'СПЕЦ.');
  add(inventory, 'grenade', 'KeyG', 'GRENADE', 'ГРАНАТА');
  add(inventory, 'spray', 'KeyV', 'SPRAY', 'СПРЕЇ');
  add(inventory, 'supply', 'KeyB', 'SUPPLY', 'ПОСТАЧ.');
  add(movement, 'run', 'ShiftLeft', 'RUN', 'БІГ');
  add(movement, 'crouch', 'ControlLeft', 'CROUCH', 'ПРИСІСТИ');
  add(system, 'pause', 'Escape', 'MENU', 'МЕНЮ');
  add(system, 'score', 'Tab', 'SCORE', 'РАХУНОК', 'score');
  add(system, 'chat', 'Enter', 'CHAT', 'ЧАТ', 'chat');
  add(system, 'team', 'KeyM', 'TEAM', 'КОМАНДА');
  document.body.append(root);

  function active() {
    return touchMode && focused && typeof state !== 'undefined' && state === 'play' &&
      !document.hidden && !!player && !player.dead && !player.awaitingDeployment &&
      !window.isBattleSettingsOpen?.() && $('board').hidden && $('modal').hidden;
  }
  function scoreboardOpen() {
    return touchMode && focused && typeof state !== 'undefined' && state === 'play' &&
      !document.hidden && !!player && !player.dead && !$('board').hidden;
  }
  function chatOpen() {
    return touchMode && focused && typeof state !== 'undefined' && state === 'chat' && !document.hidden;
  }
  function keyEvent(code, down) {
    // Фізичний еквівалент проходить через чинне перепризначення клавіш; сенсорні кнопки незалежні від розкладки.
    const physical = keyboardBindings[code] || code;
    document.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', {
      code: physical, key: physical, bubbles: true, cancelable: true
    }));
  }
  function setKey(code, down) {
    if (down === heldKeys.has(code)) return;
    if (down) heldKeys.add(code); else heldKeys.delete(code);
    keyEvent(code, down);
  }
  function mouseEvent(button, down) {
    const physical = typeof sprayPlacement !== 'undefined' && (sprayPlacement || sprayHeld)
      ? button : button === 0 ? mouseButtonBindings.fire : mouseButtonBindings.aim;
    document.dispatchEvent(new MouseEvent(down ? 'mousedown' : 'mouseup', {
      button: physical, bubbles: true, cancelable: true
    }));
  }
  function lookDelta(dx, dy) {
    if (!active() || (!dx && !dy)) return;
    const event = new MouseEvent('mousemove', {bubbles: true, cancelable: true});
    Object.defineProperties(event, {gameTouchInput: {value: true}, movementX: {value: dx * 1.65}, movementY: {value: dy * 1.65}});
    document.dispatchEvent(event);
  }
  function positionJoystick(x, y) {
    const box = joystick.getBoundingClientRect();
    const radius = Math.max(1, box.width * .34);
    let dx = x - box.left - box.width / 2, dy = y - box.top - box.height / 2;
    const length = Math.hypot(dx, dy), ratio = Math.min(1, radius / Math.max(length, 1));
    dx *= ratio; dy *= ratio;
    thumb.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    const deadzone = radius * .22;
    setKey('KeyW', dy < -deadzone);
    setKey('KeyS', dy > deadzone);
    setKey('KeyA', dx < -deadzone);
    setKey('KeyD', dx > deadzone);
  }
  function centerJoystick() {
    thumb.style.transform = 'translate(0,0)';
    for (const code of directions) setKey(code, false);
  }
  function cancelGrenadeHold() {
    if (typeof holdEquipmentPreviews !== 'undefined' && holdEquipmentPreviews) {
      clearHold();
      throwAction = null;
    }
  }
  function reset() {
    if (!pointers.size && !heldKeys.size && !wasActive) return;
    // Не симулюємо відпускання гранати при системному скасуванні/смерті: це могло б витратити предмет.
    cancelGrenadeHold();
    if (typeof closeSprayWheel === 'function') closeSprayWheel();
    if (typeof closeSupplyMenu === 'function') closeSupplyMenu();
    const entries = [...pointers];
    pointers.clear();
    heldKeys.clear();
    thumb.style.transform = 'translate(0,0)';
    for (const [id, entry] of entries) {
      if (entry.target.hasPointerCapture?.(id)) {
        try { entry.target.releasePointerCapture(id); } catch {}
      }
    }
    for (const {button} of buttons.values()) button.setAttribute('aria-pressed', 'false');
    keys = {};
    mouse = [false, false];
    aim = false;
    reloadRequested = false;
    if (typeof pressedKeyboardBindings !== 'undefined') pressedKeyboardBindings.clear();
    if (typeof mousePressed !== 'undefined') mousePressed.clear();
    if (typeof resetOnlineInput === 'function' && netActive && player) resetOnlineInput();
    if (typeof clearInput === 'function') clearInput();
    wasActive = false;
  }
  function down(e) {
    if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
    const action = e.target.closest('[data-touch-action]');
    const target = action || (e.target.closest('.touchBattleJoystick') ? joystick : look);
    if (!active() && !(scoreboardOpen() && action?.dataset.touchAction === 'score') && !(chatOpen() && action?.dataset.touchAction === 'chat')) return;
    const item = action ? buttons.get(action.dataset.touchAction) : null;
    if ([...pointers.values()].some(p => p.target === target)) return;
    e.preventDefault(); e.stopPropagation();
    if (item?.mode === 'score') {
      if (scoreboardOpen()) keyEvent('Tab', false);
      else { reset(); keyEvent('Tab', true); }
      return;
    }
    const entry = {target, item, x: e.clientX, y: e.clientY};
    pointers.set(e.pointerId, entry);
    try { target.setPointerCapture(e.pointerId); } catch {}
    if (target === joystick) positionJoystick(e.clientX, e.clientY);
    else if (item) {
      target.setAttribute('aria-pressed', 'true');
      if (item.mode === 'mouse') mouseEvent(item.code, true);
      else if (item.mode !== 'chat') setKey(item.code, true);
    }
  }
  function move(e) {
    const entry = pointers.get(e.pointerId);
    if (!entry) return;
    e.preventDefault();
    if (!active()) { if (chatOpen() && entry.item?.mode === 'chat') return; reset(); return; }
    if (entry.target === joystick) positionJoystick(e.clientX, e.clientY);
    else if (entry.target === look || entry.item?.mode === 'mouse' ||
        ['KeyV','KeyB'].includes(entry.item?.code))
      lookDelta(e.clientX - entry.x, e.clientY - entry.y);
    entry.x = e.clientX;
    entry.y = e.clientY;
  }
  function up(e, cancelled = false) {
    const entry = pointers.get(e.pointerId);
    if (!entry) return;
    e.preventDefault();
    if (cancelled || (!active() && !(chatOpen() && entry.item?.mode === 'chat'))) { reset(); return; }
    pointers.delete(e.pointerId);
    if (entry.target === joystick) centerJoystick();
    else if (entry.item) {
      entry.target.setAttribute('aria-pressed', 'false');
      if (entry.item.mode === 'mouse') mouseEvent(entry.item.code, false);
      else if (entry.item.mode === 'chat') {
        if (chatOpen()) closeChat();
        else {
          // Фокус в trusted pointerup відкриває віртуальну клавіатуру телефона.
          reset();
          if (typeof openChat === 'function') openChat('all');
        }
      } else setKey(entry.item.code, false);
    }
  }
  root.addEventListener('pointerdown', down, {passive: false});
  root.addEventListener('pointermove', move, {passive: false});
  root.addEventListener('pointerup', up, {passive: false});
  root.addEventListener('pointercancel', e => up(e, true), {passive: false});
  root.addEventListener('lostpointercapture', e => { if (pointers.has(e.pointerId)) up(e, true); });
  root.addEventListener('contextmenu', e => e.preventDefault());
  window.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      focused = true;
      if (!touchMode) {
        touchMode = true;
        if (typeof state !== 'undefined' && state === 'play') {
          if (typeof clearInput === 'function') clearInput();
          if (typeof pressedKeyboardBindings !== 'undefined') pressedKeyboardBindings.clear();
          if (typeof mousePressed !== 'undefined') mousePressed.clear();
        }
        if (document.pointerLockElement === canvas) release();
        document.dispatchEvent(new Event('game-input-device-changed'));
      }
    } else if (e.pointerType === 'mouse' && touchMode && !coarsePointer.matches) {
      reset(); touchMode = false;
      document.dispatchEvent(new Event('game-input-device-changed'));
    }
  }, true);
  window.addEventListener('blur', () => { focused = false; reset(); });
  window.addEventListener('focus', () => { focused = true; });
  document.addEventListener('visibilitychange', () => { if (document.hidden) reset(); });
  window.addEventListener('orientationchange', reset);
  document.addEventListener('fullscreenchange', reset);
  function refresh() {
    const nowActive = active();
    if (wasActive && (!nowActive || player !== lastPlayer || player.spawn !== lastSpawn)) reset();
    const showScore = scoreboardOpen(), showChat = chatOpen();
    const hidden = !nowActive && !showScore && !showChat;
    if (root.hidden !== hidden) root.hidden = hidden;
    root.classList.toggle('touchScoreOnly', showScore);
    root.classList.toggle('touchChatOnly', showChat);
    if (nowActive || showScore || showChat) {
      if (lastLanguage !== gameLanguage) {
        lastLanguage = gameLanguage;
        for (const {button, en, uk} of buttons.values()) {
          button.textContent = gameLanguage === 'uk' ? uk : (window.translateUiText?.(en) ?? en);
          button.setAttribute('aria-label', button.textContent);
        }
      }
      const chatButton = buttons.get('chat').button;
      const chatLabel = showChat ? (gameLanguage === 'uk' ? 'ЗАКРИТИ ЧАТ' : (window.translateUiText?.('CLOSE CHAT') ?? 'CLOSE CHAT')) : (gameLanguage === 'uk' ? 'ЧАТ' : (window.translateUiText?.('CHAT') ?? 'CHAT'));
      if (chatButton.textContent !== chatLabel) { chatButton.textContent = chatLabel; chatButton.setAttribute('aria-label',chatLabel); }
      if (nowActive) {
        const scale = Number.isFinite(cfg.touchButtonScale) ? clamp(cfg.touchButtonScale,.75,1.4) : 1,
          opacity = Number.isFinite(cfg.touchOpacity) ? clamp(cfg.touchOpacity,.35,1) : .8,
          appearance = scale + ':' + opacity;
        if (lastAppearance !== appearance) {
          lastAppearance = appearance;
          root.style.setProperty('--touch-scale', scale);
          root.style.setProperty('--touch-opacity', opacity);
        }
        const slotButtons = {blocks:3, melee:[4,7], primary:1, side:2, special:8};
        for (const [id, value] of Object.entries(slotButtons))
          buttons.get(id).button.classList.toggle('touchSelected', Array.isArray(value) ? value.includes(slot) : slot === value);
        buttons.get('aim').button.classList.toggle('touchSelected', !!mouse[1]);
        buttons.get('crouch').button.classList.toggle('touchSelected', !!keys.ControlLeft);
        buttons.get('grenade').button.classList.toggle('touchEmpty', ownedEquipmentState.grenades <= 0);
        buttons.get('special').button.classList.toggle('touchEmpty', selectedSpecialAmmo <= 0);
        buttons.get('chat').button.classList.toggle('touchEmpty', typeof chatEnabled !== 'undefined' && !chatEnabled);
        buttons.get('team').button.classList.toggle('touchEmpty', typeof canSwitchTeam === 'function' && !canSwitchTeam());
      }
    }
    wasActive = nowActive;
    lastPlayer = nowActive ? player : null;
    lastSpawn = nowActive ? player.spawn : null;
    requestAnimationFrame(refresh);
  }
  // Опис доступний завантажувальній підказці; без доступу до змінюваних DOM-вузлів.
  const guideActions = Object.freeze([...buttons].map(([id, {en, uk}]) => Object.freeze({id, en, uk})));
  window.gameTouchInput = Object.freeze({enabled: () => touchMode, active, reset, guideActions});
  requestAnimationFrame(refresh);
})();
