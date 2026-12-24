// Навігація лобі, кнопки та дії користувача.

'use strict';

// Навігація між розділами лобі.

(() => {
  const mk = (tag, cl, t) => {
    let e = document.createElement(tag);
    e.className = cl || 'lobbyNav' + tag[0].toUpperCase() + tag.slice(1);
    if (t) e.textContent = t;
    return e;
  };
  const nav = $('mainNav');
  let labels = {
    servers: 'Play',
    arsenal: 'Arsenal',
    lobby: 'Profile',
    stats: 'Stats',
    options: 'Settings',

  };
  for (let id of Object.keys(labels)) {
    let b = nav.querySelector('[data-page="' + id + '"]');
    if (!b) continue;
    b.replaceChildren(mk('span', '', labels[id]));
    nav.append(b);
  }
  $('coinBadge').hidden = true;
  document.querySelector('.legacyLobbyBrand .wordmark').dataset.page = 'servers';
  $('topProfile').title = "PROFILE AND PLAYER NAME";
  const pageLobbyNavigation = $('page-servers'),
    head = pageLobbyNavigation.querySelector('.pagehead');
  head.querySelector('h2').textContent = "CHOOSE A MATCH";
  const pane = $('onlinePanel').firstElementChild;
  let legend = mk(
    'p',
    'legacyServerBrowserLegend',
    'CHOOSE AN OFFICIAL SERVER.'
  );
  pane.insertBefore(legend, pane.querySelector('.serverfilters'));
  const modeFilter = $('serverModeFilter');
  modeFilter.options[0].textContent = "ALL MODES";
  $('refresh').textContent = "REFRESH LIST";
  const profile = $('page-lobby');
  profile.querySelector('.rightcol').hidden = true;
  profile.querySelector('.leftcol .overline').hidden = true;
  const title = mk('span', 'legacyLobbyNavigationTitle');
  const sub = $('subbar');
  const previousGo = go;
  go = function (p) {
    previousGo(p);
    sub.replaceChildren();
    title.textContent = labels[p] || p;
    sub.append(title);
    $('start').hidden = p !== 'servers';
    document.querySelector('.currentmode').hidden = p !== 'servers';
  };
  const prev = syncFooter;
  syncFooter = function () {
    prev();
    if (page !== 'servers') $('footerStatus').textContent = "MULTIPLAYER";
  };

  $('start').onclick = () => {
    unlockAudio();
    if (page !== 'servers') {
      go('servers');
      return;
    }
    if (onlineSelected) {
      let r = servers.find((r) => r.id === chosen);
      if (r && socket?.readyState === 1 && serverRules.joinable(r)) requestJoin(r.id);
    }
  };
  renderChoices();
  go('servers');
})();

// Дії гравця в лобі.

(() => {
  const el = (tag, cls, txt) => {
    let e = document.createElement(tag);
    e.className = cls || 'lobbyAction' + tag[0].toUpperCase() + tag.slice(1);
    if (txt) e.textContent = txt;
    return e;
  };
  const button = (txt, fn) => {
    let b = el('button', 'lobbyActionLayout-action', txt);
    b.type = 'button';
    b.onclick = fn;
    return b;
  };
  const pagesWithIcons = new Set(['servers', 'arsenal', 'lobby', 'stats', 'options']);
  for (let b of $('mainNav').querySelectorAll('button')) {
    if (!pagesWithIcons.has(b.dataset.page)) continue;
    b.prepend(window.createGameIcon(b.dataset.page));
  }
  const pageEl = $('page-servers');
  pageEl.querySelector('.pagehead h2').textContent = "PLAY";
  const pane = $('onlinePanel').firstElementChild,
    netbar = pane.querySelector('.netbar'),
    actions = pane.querySelector('.serveractions');
  pane.querySelector('.legacyServerBrowserLegend').textContent =
    "SELECT A SERVER AND CLICK «JOIN». COUNTS SHOW CONFIRMED CONNECTIONS.";
  pane
    .querySelector('.serverhead')
    .replaceChildren(
      ...['Server / map', 'Players', 'Status'].map((x) => el('span', 'ui-lobbyActions-span', x))
    );
  const details = el('div', 'lobbyActionLayout-details'),
    pic = el('img', 'ui-lobbyActions-pic-img'),
    words = el('div', 'ui-lobbyActions-words-div'),
    title = el('strong', 'ui-lobbyActions-title-strong'),
    sub = el('small', 'ui-lobbyActions-sub-small');
  pic.alt = '';
  words.append(title, sub);
  details.append(words);
  pane.append(details);
  const old = syncFooter;
  syncFooter = function () {
    old();
    let r = servers.find((x) => x.id === chosen);
    details.hidden = !r;
    if (r) {
      title.textContent = getServerDisplayName(r) + ' — ' + getModeName(r.mode);
      sub.textContent =
        r.players === null
          ? "STATUS UNCONFIRMED. YOU CAN TRY TO JOIN."
          : r.players === 0
            ? "WAITING FOR PLAYERS."
            : r.players + '/' + r.capacity + " PLAYERS";
      $('selectionInfo').textContent = title.textContent;
      $('footerMode').textContent = getServerDisplayName(r) + ' — ' + getModeName(r.mode);
      $('start').textContent = r.players === 0 ? "OPEN MATCH" : "JOIN";
    }
    if (onlineSelected && page === 'servers')
      $('footerStatus').textContent =
        socket?.readyState === 1
          ? "ONLINE, " + servers.filter((x) => x.players > 0 && x.official).length + " ACTIVE SERVERS"
          : "ONLINE, DISCONNECTED";
  };
  const prev = go;
  go = function (p) {
    prev(p);
    for (let b of $('mainNav').querySelectorAll('button')) {
      b.classList.toggle('active', b.dataset.page === p);
      if (b.dataset.page === p) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    }
  };
  go('servers');
})();
