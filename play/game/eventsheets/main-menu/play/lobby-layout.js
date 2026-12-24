// Компонування лобі.

'use strict';

(() => {
  const el = (tag, cls, txt) => {
    let n = document.createElement(tag);
    n.className = cls || 'lobbyLayout' + tag[0].toUpperCase() + tag.slice(1);
    if (txt) n.textContent = txt;
    return n;
  };
  const uk = (a, b) => gameText(b, a);
  const btn = (text, action, cls = '') => {
    let b = el('button', cls, text);
    b.type = 'button';
    b.onclick = action;
    return b;
  };
  const heading = (text) => el('h3', 'legacyLobbyHeading', text);
  const menuEl = $('menu'),
    nav = $('mainNav'),
    top = document.querySelector('#menu .topbar'),
    work = document.querySelector('#menu .workspace');
  const brand = top.querySelector('.wordmark');
  const banner = el('div', 'legacyLobbyBrand');
  banner.append(brand);
  top.after(banner);
  banner.after(nav);
  const profile = $('topProfile');
  profile.dataset.page = 'lobby';
  const controls = top.querySelector('.topright');
  top.prepend(profile);
  profile.classList.add('legacyLobbyProfile');
  const badge = el('span', 'legacyLobbyLevelBadge');
  top.insertBefore(badge, controls);
  controls.append(
    btn(
      '⛶',
      () => {
        if (document.fullscreenElement) document.exitFullscreen?.();
        else document.documentElement.requestFullscreen?.().catch(() => {});
      },
      'legacyLobbyFullscreenButton'
    )
  );
  const navItems = [
    ['servers', '▦', 'Matches', 'Battles'],
    ['stats', '▰', 'Rank', 'Rank'],
    ['arsenal', '▣', 'Arsenal', 'Arsenal'],
    ['lobby', '♟', 'Operator', 'Operator'],
    ['options', '⚙', 'Settings', 'Settings']
  ];
  nav.replaceChildren();
  for (let [id, icon, ua, en] of navItems) {
    let b = el('button', 'ui-lobbyLayout-b-button');
    b.dataset.page = id;
    b.append(el('i', 'ui-lobbyLayout-b-i', icon), el('span', 'ui-lobbyLayout-b-span', uk(ua, en)));
    nav.append(b);
  }

  $('page-servers').querySelector('.pagehead h2').textContent = 'PLAY';
  const options = el('section', 'page');
  options.id = 'page-options';
  options.hidden = true;
  work.append(options);
  options.append(heading('SETTINGS'));
  const optTabs = el('div', 'inventorytabs');
  options.append(optTabs);
  const general = el('div', 'pane legacyLobbySettingsPane'),
    keysPane = el('div', 'pane legacyLobbySettingsPane');
  options.append(general, keysPane);
  const tabs = [
    ['General', general],
    ['Controls', keysPane]
  ];
  function optSelect(i) {
    tabs.forEach((t, j) => {
      t[1].hidden = i !== j;
      optTabs.children[j].classList.toggle('active', i === j);
    });
  }
  tabs.forEach((t, i) => optTabs.append(btn(t[0], () => optSelect(i))));
  optSelect(0);
  const setting = (parent, label, control) => {
    let row = el('label', 'legacyLobbySettingRow');
    row.append(el('span', 'ui-lobbyLayout-setting-row-span', label), control);
    parent.append(row);
    return control;
  };
  function select(vals) {
    let s = el('select', 'ui-lobbyLayout-select-s-select');
    for (let [v, t] of vals) s.append(new Option(t, v));
    return s;
  }
  function range(min, max, step) {
    let s = el('input', 'ui-lobbyLayout-range-s-input');
    s.type = 'range';
    s.min = min;
    s.max = max;
    s.step = step;
    return s;
  }
  const q = setting(
    general,
    'Graphics quality',
    select([
      ['0', 'Low'],
      ['1', 'Medium'],
      ['2', 'High'],
      ['3', 'Ultra']
    ])
  );
  const vol = setting(general, 'Volume', range(0, 1, 0.05));
  const renderInfo = el('p', 'legacyLobbyNote');
  general.append(
    renderInfo,
    btn("ADVANCED SETTINGS", () => settings(), 'legacyLobbySecondaryButton')
  );
  const sens = setting(general, 'Mouse sensitivity', range(0.25, 2.5, 0.05));
  for (let [a, b] of [
    ['Movement', 'W A S D'],
    ['Jump', 'SPACE'],
    ['Sprint', 'SHIFT'],
    ['Fire', 'LMB'],
    ['Aim', 'RMB'],
    ['Reload', 'R'],
    ['Equipment', '1–5 / Q'],
    ['Build (blocks)', 'LMB'],
    ['Quick grenade', 'G'],
    ['Crouch', 'CTRL'],
    ['Chat', 'T / Y'],
    ['Scoreboard', 'TAB'],
    ['Pause', 'ESC']
  ]) {
    let row = el('div', 'legacyLobbySettingRow');
    row.append(el('span', 'ui-lobbyLayout-row-span', a), el('kbd', '', b));
    keysPane.append(row);
  }
  keysPane.append(el('p', 'legacyLobbyNote', "CURRENT KEYBOARD CONTROLS."));
  const status = el('p', 'legacyLobbyNote');
  general.append(status);
  function saveLobbyLayout() {
    if (cfg.quality !== +q.value) setGraphicsQuality(q.value);
    cfg.volume = +vol.value;
    cfg.sensitivity = +sens.value;
    resize();
    if (audio && master) master.gain.setTargetAtTime(cfg.volume * 0.78, audio.currentTime, 0.025);
    save();
    status.dataset.kind = 'success';
    status.textContent = uk('Налаштування збережено', 'Settings saved');
  }
  general.append(
    btn(
      uk('За замовчуванням', 'Defaults'),
      () => {
        q.value = 1;
        vol.value = 0.45;
        sens.value = 1;
        syncGameRangeFill(vol);
        syncGameRangeFill(sens);
        saveLobbyLayout();
      },
      'legacyLobbySecondaryButton'
    )
  );
  for (let c of [q, vol, sens]) c.addEventListener('input', saveLobbyLayout);
  function totals() {
    return history.reduce(
      (a, h) => [a[0] + 1, a[1] + (Number(h.kills) || 0), a[2] + (h.win ? 1 : 0)],
      [0, 0, 0]
    );
  }
  const navigateBeforeLobbyLayout = go;
  go = function (p) {
    navigateBeforeLobbyLayout(p);
    for (let b of nav.children) b.classList.toggle('active', b.dataset.page === p);
    if (p === 'options') {
      $('subbar').replaceChildren(el('span', 'legacyLobbySubtitle', 'SETTINGS'));
    }
    if (p === 'options') {
      q.value = cfg.quality;
      vol.value = cfg.volume;
      sens.value = cfg.sensitivity;
      syncGameRangeFill(vol);
      syncGameRangeFill(sens);
      renderInfo.textContent = "RENDERER: "+gameRendererLabel();
    }
    if (p === 'servers') renderChoices();
  };
  const profileLobbyLayout = refreshProfile;
  refreshProfile = function () {
    profileLobbyLayout();
    badge.textContent = 'LEVEL ' + progression.info(xp).level + ', ' + xp + ' XP';
  };

  const animLobbyLayout = animateLobby;
  let lastLobbyLayout = 0;
  animateLobby = function (t) {
    if (
      document.hidden ||
      state !== 'menu' ||
      !['lobby', 'arsenal'].includes(page) ||
      t - lastLobbyLayout < 32
    ) {
      requestAnimationFrame(animateLobby);
      return;
    }
    lastLobbyLayout = t;
    animLobbyLayout(t);
  };

  const menuLobbyLayout = menu;
  menu = function () {
    menuLobbyLayout();
    go('servers');
  };
  $('subbar').classList.add('legacyLobbySubbar');
  renderChoices();
  go('servers');
})();
