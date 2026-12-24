// Доповнення меню паузи онлайн, статусу кімнат і нижньої панелі сервера.

'use strict';

const pauseBeforeServerInterface = onlinePauseDialog;
onlinePauseDialog = function () {
  if (!netActive) return pauseBeforeServerInterface();
  const uk = gameLanguage === 'uk';
  modal(uk ? 'ПАУЗА' : 'PAUSE', '', [
    [uk ? "ПРОДОВЖИТИ" : "RESUME", resume, true],
    [uk ? "ГРАВЦІ" : "PLAYERS", serverManagement],
    [uk ? "НАЛАШТУВАННЯ" : "SETTINGS", () => settings(true)],
    [uk ? "ГОЛОВНЕ МЕНЮ" : "MAIN MENU", menu]
  ]);
};
const syncFooterBeforeServerInterface = syncFooter;
syncFooter = function () {
  syncFooterBeforeServerInterface();
  if (onlineSelected && page === 'servers') {
    let pub = servers.filter(
      (r) => r.official && r.players >= 0 && Date.now() - (r.seen || 0) < 90000
    );
    $('footerStatus').textContent =
      socket?.readyState === 1
        ? (window.connectionStatus?.() || "ONLINE") + ', ' + pub.length + " ROOMS"
        : "ONLINE, DISCONNECTED";
    $('start').textContent = 'JOIN SERVER';
  }
};
const serverInterfaceLegend = document.querySelector('.legacyServerBrowserLegend');
if (serverInterfaceLegend) serverInterfaceLegend.textContent = '';

// Перемикач режимів списку серверів.
(function () {
  const sel = $('serverModeFilter'),
    root = $('servers'),
    pane = root?.parentElement;
  if (!sel || !pane) return;
  let bar = document.createElement('div');
  bar.className = 'modeFilterInventoryIcons';
  bar.setAttribute('aria-label', "MATCH MODE");
  for (const o of sel.options) {
    let b = uiElement('button', 'ui-inventoryIcons-b-button');
    b.type = 'button';
    b.dataset.mode = o.value;
    b.textContent = o.value ? o.textContent : 'ALL MODES';
    b.onclick = () => {
      sel.value = o.value;
      sel.dispatchEvent(new Event('change'));
    };
    bar.append(b);
  }
  if (bar.children.length < 2) return;
  const update = () => {
    for (let b of bar.children) {
      let on = b.dataset.mode === sel.value;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    }
  };
  let wrap = document.createElement('div');
  wrap.className = 'legacyServerBrowser';
  root.before(wrap);
  wrap.append(bar, root);
  sel.addEventListener('change', update);
  const old = renderServers;
  renderServers = function () {
    let r = old();
    update();
    return r;
  };
  update();
})();
