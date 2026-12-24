// Підписи реєстру кімнат, список серверів і мережеві налаштування.

'use strict';

// Реєстр мережевих кімнат.

(() => {
  const legend = document.querySelector('.legacyServerBrowserLegend');
  if (legend)
    legend.textContent =
      "OFFICIAL SERVERS ROTATE MAPS AUTOMATICALLY.";
  const header = document.querySelector('.serverhead');
  if (header) {
    header.replaceChildren(
      ...['Server / map', 'Players', 'Connection'].map((t) => {
        let e = uiElement('span', 'ui-serverDirectory-e-span');
        e.textContent = t;
        return e;
      })
    );
  }
})();

// Список серверів, дії лобі та налаштування мережевого з’єднання.

// Список серверів та взаємодія з ним.

(() => {
  const root = $('servers'),
    wrap = root.closest('.legacyServerBrowser'),
    head = document.querySelector('#onlinePanel .serverhead');
  if (wrap && head) {
    const list = document.createElement('section');
    list.className = 'legacyServerList';
    list.setAttribute('aria-label', "OFFICIAL SERVERS");
    root.before(list);
    list.append(head, root);
    const filter = wrap.querySelector('.modeFilterInventoryIcons');
    if (filter) {
      const title = document.createElement('div');
      title.className = 'filterTitle';
      title.textContent = 'GAME MODES';
      filter.prepend(title);
    }
  }
  const draw = renderServers;
  renderServers = function () {
    const result = draw();
    if (!root.querySelector('.server-row')) {
      const message = root.textContent.trim();
      const empty = document.createElement('div');
      empty.className = 'emptyServerBrowser';
      const title = uiElement('strong', 'ui-serverBrowser-title-strong');
      title.textContent = /searching|connecting/i.test(message) ? 'LOOKING FOR MATCHES' : 'NO ACTIVE MATCHES';
      const detail = uiElement('p', 'ui-serverBrowser-detail-p');
      detail.textContent = message;
      empty.append(title, detail);
      root.replaceChildren(empty);
    }
    return result;
  };
  $('serverModeFilter').hidden = !!wrap;
  const refresh = $('refresh');
  refresh.title = "REFRESH SERVER LIST";
  const menu = $('menu');

  const nickname = $('nickname'),
    nameField = nickname.closest('label'),
    settingsPane = $('page-options').querySelector('.legacyLobbySettingsPane');
  if (nameField && settingsPane) {
    nameField.classList.add('legacyLobbySettingRow', 'nicknameServerBrowser');
    settingsPane.prepend(nameField);
  }
  for (const n of menu.querySelectorAll(
    '#mainNav [data-page="lobby"],#topProfile,.legacyLobbyLevelBadge,.legacyLobbyProfileSummary'
  )) {
    n.hidden = true;
    n.setAttribute('aria-hidden', 'true');
  }
  const oldGo = go;
  go = function (p) {
    if (p === 'lobby' || p === 'shop' || p === 'arsenal' || p === 'weaponwork')
      p = 'servers';
    const r = oldGo(p);
    menu.dataset.view = p;
    for (const n of menu.querySelectorAll('#subbar [data-page="lobby"]')) n.hidden = true;
    return r;
  };
  const guide = () =>
    modal(
      'HOW TO PLAY',
      "<p class=\"ui-serverBrowser-guide-p\">CHOOSE AN OFFICIAL SERVER, THEN SELECT TEAM, CLASS AND EQUIPMENT.</p><p class=\"ui-serverBrowser-guide-p\">WASD — MOVE, SHIFT — SPRINT, CTRL — CROUCH, SPACE — JUMP, LMB — FIRE / BUILD, RMB — AIM, 1 — BLOCKS (PLACE ONLY), 2 — MELEE / SHOVEL, 3 — PRIMARY, 4 — PISTOL, E — CLASS ABILITY, Q — SPECIAL, G — GRENADE, R — RELOAD, TAB — SCOREBOARD, ENTER — GLOBAL CHAT, T — TEAM CHAT, ESC — PAUSE.</p>",
      [["CLOSE", closeModal, true]]
    );
  $('help').onclick = guide;
  document.querySelector('.release-guide').onclick = guide;
  go('servers');
  const hint = $('hint');
  hint.textContent =
    '1 BLOCKS / 2 MELEE / 3 PRIMARY / 4 SIDEARM / E CLASS ABILITY / Q SPECIAL / G GRENADE';

  const hud = updateHUD;
  updateHUD = function () {
    const result = hud();
    const active = !!player && !player.dead && ['play', 'chat'].includes(state);
    $('hud').classList.toggle('lowHealth', active && player.hp <= 25);
    return result;
  };
})();

