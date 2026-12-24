// Показники FPS і мережі, їх розташування та реакція на зміну розміру HUD.
'use strict';

const fpsCombatFeedback = uiElement('div', 'ui-combatFeedback-fpsCombatFeedback-div');
fpsCombatFeedback.id = 'fpsCombatFeedback';
fpsCombatFeedback.hidden = true;
try {
  fpsCombatFeedback.hidden = !indicatorEnabled(accountStore.getItem('show_fps'));
} catch {}
hudBattleHudExtras.append(fpsCombatFeedback);
// Група FPS та мережевого стану праворуч від мінімапи, без перекриття карти.
const battlePerformancePanel = document.createElement('div');
battlePerformancePanel.id = 'battlePerformancePanel';
const statusHud = $('hud'),
  statusMap = statusHud.querySelector('.minimap');
statusHud.append(battlePerformancePanel);
battlePerformancePanel.append(fpsCombatFeedback, $('netHud'));
// Позиції статусу та сповіщень залежать від розкладки, а не від фізики кадру.
// Один відкладений перерахунок на зміну розміру/видимості. Усі виміри перед записами.
const hudNotices = $('battleNoticeStack');
let hudLayoutFrame = null, hudLayoutMode = '';
function setHudLayoutProperty(style, name, value) {
  if (style.getPropertyValue(name) === value) return;
  if (value) style.setProperty(name, value);
  else style.removeProperty(name);
}
function positionBattleHud() {
  if (statusHud.hidden || !statusHud.offsetWidth) return;
  const width = statusMap?.offsetWidth || 0,
    height = width ? statusMap.offsetHeight : 0,
    mapVisible = statusHud.dataset.minimap !== 'off' && width > 0 && height > 0,
    left = mapVisible ? statusMap.offsetLeft : 16,
    top = mapVisible ? statusMap.offsetTop : 16,
    statusHeight = !mapVisible && battlePerformancePanel.offsetWidth ? battlePerformancePanel.offsetHeight : 0;
  const statusLeft = (mapVisible ? left + width + 8 : 16) + 'px',
    statusTop = top + 'px';
  if (battlePerformancePanel.style.left !== statusLeft) battlePerformancePanel.style.left = statusLeft;
  if (battlePerformancePanel.style.top !== statusTop) battlePerformancePanel.style.top = statusTop;
  if (!hudNotices) return;
  setHudLayoutProperty(hudNotices.style, '--notice-left', mapVisible ? left + 'px' : '');
  setHudLayoutProperty(hudNotices.style, '--notice-top',
    mapVisible ? (top + height + 8) + 'px' : statusHeight ? (top + statusHeight + 8) + 'px' : '');
  setHudLayoutProperty(hudNotices.style, '--notice-width', mapVisible ? width + 'px' : '');
}
function scheduleBattleHudLayout() {
  if (hudLayoutFrame !== null) return;
  hudLayoutFrame = requestAnimationFrame(() => {
    hudLayoutFrame = null;
    positionBattleHud();
  });
}
function hudLayoutVisibility() {
  // Інші класи HUD (low ammo/health) не змінюють геометрію цих панелей.
  const mode = [statusHud.hidden, statusHud.dataset.minimap,
    statusHud.classList.contains('spectating')].join('|');
  if (mode === hudLayoutMode) return;
  hudLayoutMode = mode;
  scheduleBattleHudLayout();
}
if (typeof ResizeObserver === 'function') {
  const observer = new ResizeObserver(scheduleBattleHudLayout);
  for (const panel of [statusHud, statusMap, battlePerformancePanel])
    if (panel) observer.observe(panel);
} else {
  // Резерв для старих браузерів: зміна дочірніх індикаторів/тексту статусу.
  new MutationObserver(scheduleBattleHudLayout).observe(battlePerformancePanel, {
    subtree: true, childList: true, characterData: true, attributes: true,
    attributeFilter: ['hidden', 'class']
  });
}
new MutationObserver(hudLayoutVisibility).observe(statusHud, {
  attributes: true,
  attributeFilter: ['data-minimap', 'class', 'hidden']
});
window.addEventListener('resize', scheduleBattleHudLayout);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) scheduleBattleHudLayout();
});
hudLayoutVisibility();

