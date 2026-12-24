// Панель паузи, керування відкриттям, поверненням у бій та піктограмами вибору режиму.

'use strict';

const sideTacticalHud = uiElement('aside', 'ui-tacticalHud-sideTacticalHud-aside');
sideTacticalHud.id = 'matchPanel';
sideTacticalHud.hidden = true;
document.body.append(sideTacticalHud);
let shadeTacticalHud = uiElement('div', 'ui-tacticalHud-shadeTacticalHud-div');
shadeTacticalHud.id = 'shadeTacticalHud';
shadeTacticalHud.hidden = true;
document.body.append(shadeTacticalHud);
let resumeGuard = 0;
function closeTacticalHud(lockAgain = true) {
  sideTacticalHud.hidden = shadeTacticalHud.hidden = true;
  keys = {};
  mouse = [false, false];
  pressedKeyboardBindings.clear();
  document.activeElement?.blur?.();
  if (lockAgain && state === 'play') {
    resumeGuard = performance.now() + 350;
    lock();
  }
}
function panelTacticalHud() {
  if (
    state !== 'play' ||
    window.isBattleSettingsOpen?.() ||
    !sideTacticalHud.hidden ||
    performance.now() < resumeGuard
  )
    return;
  keys = {};
  mouse = [false, false];
  if (typeof pressedKeyboardBindings !== 'undefined') pressedKeyboardBindings.clear();
  aim = false;
  if (netActive) sendIdle();
  sideTacticalHud.hidden = shadeTacticalHud.hidden = false;
  release();
  $('board').hidden = true;
  sideTacticalHud.replaceChildren();
  const title = nodeEquipmentCatalog('div', undefined, 'matchHead'),
    mode = nodeEquipmentCatalog('div', undefined, 'matchMode');
  const names = {
    0: ["COUNTER", "КОНТРА"],
    1: ["BATTLE", "БИТВА"],
    2: ["CAPTURE", "ЗАХОПЛЕННЯ"],
    3: ["SURVIVAL", "ВИЖИВАННЯ"],
    5: ["INFECTION", "ЗАРАЖЕННЯ"]
  };
  if (window.menuIcon) mode.append(window.menuIcon(studioRangeSession ? 'trainingRange' : modeIndex));
  mode.append(
    nodeEquipmentCatalog(
      'span',
      studioRangeSession
        ? labelGameModes("TRAINING RANGE", "ПОЛІГОН")
        : labelGameModes(...(names[modeIndex] || names[0])),
      'ui-tacticalHud-panelTacticalHud-mode-span'
    )
  );
  title.append(
    mode,
    nodeEquipmentCatalog('h2', getMapName(mapIndex), 'ui-tacticalHud-panelTacticalHud-title-h2')
  );
  sideTacticalHud.append(title);

  const actions = nodeEquipmentCatalog('div', undefined, 'matchActions');
  const options = buttonEquipmentCatalog(labelGameModes("SETTINGS", "НАЛАШТУВАННЯ"), () => {
    closeTacticalHud(false);
    window.openInBattleSettings?.();
  });
  options.classList.add('matchOptionsButton');
  actions.append(options);
  actions.append(
    buttonEquipmentCatalog(
      studioRangeSession
        ? labelGameModes("RETURN TO WEAPON EDITOR", "ПОВЕРНУТИСЯ ДО РЕДАКТОРА ЗБРОЇ")
        : labelGameModes("LEAVE", "ВИЙТИ"),
      () => {
        closeTacticalHud(false);
        leaveMatchToMenu();
      }
    )
  );
  sideTacticalHud.append(actions);
  sideTacticalHud.tabIndex = -1;
  sideTacticalHud.focus?.({ preventScroll: true });
}

pause = panelTacticalHud;
window.addEventListener(
  'keydown',
  (e) => {
    if (state !== 'play' || window.isBattleSettingsOpen?.() || !$('board').hidden) return;
    if (e.code === 'Escape' || e.code === 'Backquote') {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat) return;
      if (sideTacticalHud.hidden) {
        resumeGuard = 0;
        panelTacticalHud();
      } else closeTacticalHud();
      return;
    }
    if (!sideTacticalHud.hidden) {
      if (e.code === 'Tab') {
        const fields = Array.from(sideTacticalHud.querySelectorAll('button,input,select')).filter(
          (n) => !n.disabled && n.getClientRects().length
        );
        if (fields.length) {
          const first = fields[0],
            last = fields.at(-1),
            active = document.activeElement;
          if (
            !fields.includes(active) ||
            (e.shiftKey && active === first) ||
            (!e.shiftKey && active === last)
          ) {
            e.preventDefault();
            (e.shiftKey ? last : first).focus({ preventScroll: false });
          }
        }
      } else {
        const control =
          sideTacticalHud.contains(e.target) && ['INPUT', 'SELECT', 'BUTTON'].includes(e.target.tagName);
        if (!control) e.preventDefault();
      }
      e.stopImmediatePropagation();
    }
  },
  true
);
sideTacticalHud.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
shadeTacticalHud.onclick = () => closeTacticalHud();
const menuTacticalHud = menu;
menu = function () {
  window.closeInBattleSettings?.(false);
  closeTacticalHud(false);
  territory.clear();
  flashUntil = 0;
  flashEl.style.opacity = '0';
  return menuTacticalHud();
};
const svgTacticalHud = {
  Counter: '<path d="M4 4l16 16M20 4L4 20M3 8l5-5m8 18 5-5M16 3l5 5M3 16l5 5"/>',
  Battle: '<path d="M12 2v20M4 8h16M4 8l-2 5 4 1 6-6m8 0 2 5-4 1-6-6M8 22h8"/>',
  Capture: '<path d="M5 22V3m0 1h13l-3 4 3 4H5"/>',
  Survival: '<path d="M12 2l8 4v7c0 5-8 9-8 9s-8-4-8-9V6z"/><path d="M8 12h8m-4-4v8"/>',
  Infection:
    '<circle cx="12" cy="12" r="2"/><path d="M12 9C5 9 6 1 12 2m3 11c3-6 10 0 6 4m-12-4c3 6-5 9-8 4M8 7a7 7 0 0 1 8 0m3 7a7 7 0 0 1-4 6m-6 0a7 7 0 0 1-4-6"/>'
};
function iconsTacticalHud() {}
const choicesTacticalHud = renderChoices;
renderChoices = function () {
  choicesTacticalHud();
  iconsTacticalHud();
};
iconsTacticalHud();

