// Керує головними екранами меню, показом профілю, спорядження і вибраної сторінки. Інші модулі додають до
// нього спеціалізовані функції.

'use strict';

(() => {
  // Єдиний стан та DOM-посилання головного меню. Модулі не створюють копії mutable-даних.
  const mainMenuContext = Object.defineProperties({}, {
    accountTab: { get: () => accountTab },
    assignServerNumbers: { get: () => assignServerNumbers },
    btn: { get: () => btn },
    createMenuChoiceButtons: { get: () => createMenuChoiceButtons },
    details: { get: () => details },
    earnButton: { get: () => earnButton },
    earnText: { get: () => earnText },
    earnTimer: { get: () => earnTimer },
    el: { get: () => el },
    filter: { get: () => filter, set: value => { filter = value; } },
    filterButton: { get: () => filterButton },
    filters: { get: () => filters },
    historyPane: { get: () => historyPane },
    icon: { get: () => icon },
    inventoryPage: { get: () => inventoryPage },
    inventoryTab: { get: () => inventoryTab },
    lastPaint: { get: () => lastPaint, set: value => { lastPaint = value; } },
    lastProfile: { get: () => lastProfile, set: value => { lastProfile = value; } },
    lastServerClick: { get: () => lastServerClick, set: value => { lastServerClick = value; } },
    list: { get: () => list },
    mapListRow: { get: () => mapListRow },
    modesAllowed: { get: () => modesAllowed },
    names: { get: () => names },
    openDropdown: { get: () => openDropdown },
    paint: { get: () => paint },
    premiumBadge: { get: () => premiumBadge },
    premiumButton: { get: () => premiumButton },
    premiumText: { get: () => premiumText },
    premiumTopText: { get: () => premiumTopText },
    premiumTopTitle: { get: () => premiumTopTitle },
    profileAccount: { get: () => profileAccount },
    profileCards: { get: () => profileCards },
    profileStats: { get: () => profileStats },
    profileStatsTitle: { get: () => profileStatsTitle },
    profileTab: { get: () => profileTab, set: value => { profileTab = value; } },
    q: { get: () => q },
    getServerDisplayNumber: { get: () => getServerDisplayNumber },
    serverDisplayNumbers: { get: () => serverDisplayNumbers },
    serverRow: { get: () => serverRow },
    serverControlsRenderKey: { get: () => serverControlsRenderKey, set: value => { serverControlsRenderKey = value; } },
    serverDetailsRenderKey: { get: () => serverDetailsRenderKey, set: value => { serverDetailsRenderKey = value; } },
    serverDirectoryReady: { get: () => serverDirectoryReady },
    serverLoading: { get: () => serverLoading },
    serverRowsRenderKey: { get: () => serverRowsRenderKey, set: value => { serverRowsRenderKey = value; } },
    showRotation: { get: () => showRotation },
    storePage: { get: () => storePage },
    styledSelect: { get: () => styledSelect },
    textButton: { get: () => textButton },
    tr: { get: () => tr },
    walletAmount: { get: () => walletAmount },
    walletBalance: { get: () => walletBalance }
  });
  const { showPremium, paintTopWallet, showDailyReward } = createMenuWalletView(mainMenuContext);
  const { paintProfile, paintHeaderProfile } = createMenuProfileView(mainMenuContext);
  const { mapListRow, assignServerNumbers, serverRow, showRotation, filterButton, serverDirectoryReady, paintPlay } = createServerBrowserView(mainMenuContext);

  const root = $('menu'),
    oldChildren = [...root.children];
  const tr = (en, uk) => gameText(en, uk);
  const el = (tag, cls = '', txt = '') => {
    const e = document.createElement(tag);
    e.className = cls || 'mainMenu' + tag[0].toUpperCase() + tag.slice(1);
    if (txt) e.textContent = txt;
    return e;
  };
  const btn = (txt, fn, cls = '') => {
    const b = el('button', cls, txt);
    b.type = 'button';
    b.onclick = fn;
    return b;
  };
  const styledSelect = window.menuStyledSelect,
    openDropdown = window.closeGameDropdown;
  const modesAllowed = PUBLIC_MODE_IDS,
    names = Object.fromEntries(PUBLIC_MODE_IDS.map(id => [id, modeLabels[id]]));
  const icon = (k) => {
    const n = el('span', 'mainMenuIcon');
    n.dataset.icon = String(k);
    n.setAttribute('aria-hidden', 'true');
    n.append(window.createGameIcon(k));
    return n;
  };
  const textButton = (text, fn, cls = '') => {
    const b = btn('', fn, cls);
    b.append(el('span', 'mainMenuButtonLabel', text));
    return b;
  };
  window.menuIcon = icon;
  const ui = el('div', 'mainMenuLayout');
  ui.id = 'mainMenu';
  ui.append(document.getElementById('main-menu-template').content.cloneNode(true));
  // Декоративний шар однаковий зі стартовим завантаженням та іншими заставками.
  ui.prepend(createWallpaperScene());
  const q = (s) => ui.querySelector(s),
    nav = q('.mainMenuNav'),
    filters = q('.mainMenuFilters'),
    list = q('.mainMenuList'),
    options = q('.mainMenuSettings'),
    other = q('.mainMenuOther'),
    details = q('.mainMenuDetails');

  // Контейнери вкладок із HTML-шаблонів. Порядок і старі DOM-посилання збережено.
  const leaderboardPage = q('#page-leaderboard');
  const clansPage = q('#page-clans');
  const storePage = q('#page-store');
  other.prepend($('page-stats'));
  // Один спільний блок для всіх закритих розділів.
  const guestSectionLabels = Object.freeze({
    en: 'Sign in to your account to access this section.',
    uk: 'Увійдіть в акаунт, щоб отримати доступ до цього розділу.',
    pl: 'Zaloguj się na swoje konto, aby uzyskać dostęp do tej sekcji.',
    de: 'Melden Sie sich bei Ihrem Konto an, um auf diesen Bereich zuzugreifen.',
    es: 'Inicie sesión en su cuenta para acceder a esta sección.',
    'pt-BR': 'Entre na sua conta para acessar esta seção.',
    fr: 'Connectez-vous à votre compte pour accéder à cette section.',
    tr: 'Bu bölüme erişmek için hesabınıza giriş yapın.',
    it: 'Acceda al suo account per accedere a questa sezione.',
    id: 'Masuk ke akun Anda untuk mengakses bagian ini.',
    cs: 'Přihlaste se ke svému účtu, abyste získali přístup k této sekci.',
    ro: 'Autentificați-vă în contul dvs. pentru a accesa această secțiune.'
  });
  const guestSectionGate = el('div', 'guestSectionGate');
  guestSectionGate.hidden = true;
  guestSectionGate.dataset.noTranslate = 'true';
  other.append(guestSectionGate);
  function guestSectionLocked(p) {
    return window.accountService?.isGuest === true && ['store', 'leaderboard', 'clans'].includes(p);
  }
  function paintGuestSection(p) {
    const locked = guestSectionLocked(p);
    guestSectionGate.hidden = !locked;
    if (locked) {
      for (const pane of [storePage, leaderboardPage, clansPage]) pane.hidden = true;
      if (guestSectionGate.dataset.language !== gameLanguage) {
        guestSectionGate.dataset.language = gameLanguage;
        guestSectionGate.replaceChildren(window.uiState('empty', guestSectionLabels[gameLanguage] || guestSectionLabels.en, '', {icon: false}));
      }
    }
    return locked;
  }
  const wallet = el('div', 'shopTopWallet'),
    walletBalance = el('div', 'shopWalletBalance'),
    walletCoin = el('img', 'shopWalletCoin'),
    walletAmount = el('span', 'shopWalletAmount'),
    earnText = el('span', 'shopWalletEarnText'),
    earnTimer = el('small', 'shopWalletEarnTimer'),
    earnCopy = el('span', 'shopWalletEarnCopy'),
    earnButton = btn('', showDailyReward, 'shopWalletEarn');
  // Баланс — лише інформаційний блок; оновлюється автоматично.
  walletBalance.setAttribute('role', 'group');
  walletCoin.src = 'game/assets/ui/kubcoin.webp';
  walletCoin.alt = '';
  walletCoin.draggable = false;
  walletBalance.append(walletCoin, walletAmount);
  earnCopy.append(earnText, earnTimer);
  earnButton.append(earnCopy);
  wallet.append(walletBalance, earnButton);
  q('.menuTop').insertBefore(wallet, q('.topMenuActions'));
  // Оновлення балансу та таймера у верхній панелі.
  // Єдина гранована золота корона для профілю, магазину та матчу.
  const premiumCrown = () => {
    const node = el('span', 'premiumCrown');
    node.append(window.createGameIcon('premiumCrown'));
    return node;
  };
  window.makePremiumCrown = premiumCrown;
  const premiumText = (en, uk) => (gameLanguage === 'uk' ? uk : window.translateUiText?.(en) || en);
  const premiumBadge = premiumCrown(),
    premiumButton = btn('', () => showPremium(), 'premiumTopButton'),
    premiumTopTitle = el('span', 'premiumTopTitle'),
    premiumTopText = el('span', 'premiumTopStatus'),
    premiumCopy = el('span', 'premiumTopCopy');
  premiumBadge.hidden = true;
  if(window.accountService?.isGuest)premiumButton.hidden=true;
  premiumCopy.append(premiumTopTitle, premiumTopText);
  premiumButton.append(premiumCrown(), premiumCopy);
  // Преміум після ніка та рівня, лише за активної підписки.
  q('.topIdentityRow').append(premiumBadge);
  const headerAccountGroup = el('div', 'headerAccountGroup'),
    headerPlayerRankNode = q('#playerRank');
  headerPlayerRankNode.before(headerAccountGroup);
  headerAccountGroup.append(headerPlayerRankNode, premiumButton);
  
  window.openPremiumShop = showPremium;
  
  window.animateShopBalance = (previous, next) => {
    if (!Number.isFinite(previous) || !Number.isFinite(next) || previous === next) return;
    const start = performance.now();
    const draw = (now) => {
      const t = Math.min(1, (now - start) / 850);
      window.shopAnimatedBalance = Math.round(previous + (next - previous) * (1 - Math.pow(1 - t, 3)));
      paintTopWallet();
      if (t < 1) requestAnimationFrame(draw);
      else {
        window.shopAnimatedBalance = null;
        paintTopWallet();
      }
    };
    window.shopAnimatedBalance = previous;
    requestAnimationFrame(draw);
  };
  // Побудова вікна семиденного циклу нагород.

  for (const e of oldChildren) e.setAttribute('data-legacyMainMenu', '');
  root.append(ui);
  root.classList.add('classicRoot');
  let filter = -1,
    lastPaint = '',
    view = '',
    lastMainPage = 'servers';
  try {
    accountStore.removeItem('offline_battle_options');
  } catch {}

  const music = new Audio();
  music.loop = true;
  music.preload = 'none';
  music.volume = Math.max(0, Math.min(1, Number(cfg.musicVolume ?? 0.35) || 0));
  const musicURL = window.MENU_MUSIC_URL || '';
  if (musicURL) music.src = musicURL;
  const menuMusicController = createMenuMusic(music, musicURL, () => ({
    volume: cfg.musicVolume,
    enabled: cfg.menuMusic !== false && !window.startupError,
    menu: state === 'menu',
    visible: boot.hidden || (
      boot.hasAttribute('data-menu-music-ready') && boot.dataset.phase === 'loading' &&
      !boot.classList.contains('mapLoad') &&
      (boot.hasAttribute('data-initial-load') || boot.classList.contains('bootFading'))
    ),
    hidden: document.hidden
  }));
  const syncMusic = menuMusicController.sync, unlockMusic = menuMusicController.unlock;
  music.muted = typeof gameMediaAllowed !== "undefined" && !gameMediaAllowed;
  window.addEventListener("kubumix:media-state", e => { music.muted = e.detail?.allowed === false; syncMusic(); });
  document.addEventListener('pointerdown', unlockMusic, { passive: true });
  document.addEventListener('keydown', unlockMusic);
  window.addEventListener('pointerup', unlockMusic, { capture: true, passive: true });
  window.addEventListener('click', unlockMusic, { capture: true, passive: true });
  window.addEventListener('pagehide', menuMusicController.suspend);
  window.addEventListener('pageshow', menuMusicController.resume);
  document.addEventListener('visibilitychange', syncMusic);
  new MutationObserver(syncMusic).observe(root, { attributes: true, attributeFilter: ['hidden', 'style'] });
  // Стежимо за фактичним прогресом і фазою: звук не залежить від частоти перемальовування меню.
  new MutationObserver(syncMusic).observe(boot, {
    attributes: true, attributeFilter: ['hidden', 'style', 'data-menu-music-ready', 'data-phase', 'data-initial-load', 'data-failed', 'class']
  });
  const rankButton = q('#playerRank');
  rankButton.onclick = () => {
    open('stats');
    if (profileTab !== 'account') selectProfileTab('account');
  };
  const profilePage = $('page-stats'),
    profileCards = $('statCards'),
    historyPane = $('history').parentElement;
  let profileTab = 'account',
    lastProfile = '';
  const profileLayout = document.getElementById('profile-content-template').content.cloneNode(true);
  const profileTabs = profileLayout.querySelector('.profileTabs'),
    profileAccount = profileLayout.querySelector('.profileAccount'),
    inventoryPage = profileLayout.querySelector('.profileInventory');
  window.refreshInventoryGiftCards = () => {
    if (window.gameModules.ready('shop') && view === 'stats' && profileTab === 'inventory' && !inventoryPage.hidden) shopView.refreshInventoryGiftCards(inventoryPage);
  };
  const selectProfileTab = (id) => {
    if (profileTab === id) return;
    if (window.gameModules.ready('shop')) shopView.reset(true);
    profileTab = id;
    lastProfile = '';
    if (id === 'account') {
      resetHistoryFilters();
      if (window.gameModules.ready('profile')) renderStats();
    }
    paintProfile();
    resetScroll(other);
    syncSectionState('stats');
    window.menuUiMotion?.enterMenuContent(ui, 'stats');
  };
  window.returnToStudioInventory = () => {
    go('stats');
    selectProfileTab('inventory');
  };
  const accountTab = textButton("ACCOUNT", () => selectProfileTab('account')),
    inventoryTab = textButton("INVENTORY", () => selectProfileTab('inventory'));
  const profileContent = profileLayout.querySelector('.profileContent'),
    profileStats = profileLayout.querySelector('.profileStatsPanel'),
    profileStatsTitle = profileLayout.querySelector('.profileStatisticsTitle');
  profileStats.append(profileCards, historyPane);
  profileTabs.append(accountTab, inventoryTab);
  profilePage.prepend(profileLayout);

  q('.muteButton').onclick = () => {
    cfg.menuMusic = cfg.menuMusic === false;
    save();
    syncMusic();
    paint();
  };
  // Налаштування — праворуч у верхній панелі, без дублювання головної навігації.
  const settingsButton = q('.menuSettingsButton');
  options.id = 'mainMenuSettingsPanel';
  settingsButton.setAttribute('aria-controls', options.id);
  settingsButton.append(icon('navSettings'));
  settingsButton.onclick = () => open(view === 'options' ? lastMainPage : 'options');
  document.addEventListener('fullscreenchange', () => paint());
  document.addEventListener('webkitfullscreenchange', () => paint());
  window.addEventListener('resize', () => paint());
  function resetScroll(panel) {
    panel.scrollTop = panel.scrollLeft = 0;
    for (const child of panel.querySelectorAll(
      '.mainMenuSettingsrows,.mainMenuList,.mainMenuFilters,.mainMenuDetails,.mainMenuDetailScroll,.mainMenuSplit,.page,.historylist,.shop-content,.storeCatalogList,.storeItemPanel,.profileInventory,.profileGifts,.profileContent,.leaderboardContent,.leaderboardTableWrap,.clanBody,.clanPlayersRanking,.clanCatalogResults'
    ))
      child.scrollTop = child.scrollLeft = 0;
  }
  function resetHistoryFilters() {
    if (typeof historyMode !== 'undefined') historyMode = 'all';
    if (typeof historyResult !== 'undefined') historyResult = 'all';
  }
  function resetPlayFilters() {
    openDropdown?.();
    filter = -1;
    chosen = null;
    lastServerClick = { id: null, at: 0 };
    resetScroll(q('.mainMenuPlay'));
    lastPaint = '';
  }
  function open(p) {
    if (view === p) return;
    go(p);
  }
  function makeNav() {
    nav.replaceChildren();
    for (const [id, en, uk] of [
      ['servers', "PLAY", "ГРАТИ"],
      ['stats', "PROFILE", "ПРОФІЛЬ"],
      ['store', "SHOP", "МАГАЗИН"],
      ['leaderboard', "RANKINGS", "РЕЙТИНГ"],
      ['clans', "CLANS", "КЛАНИ"]
    ]) {
      let b = btn(
        '',
        () => {
          open(id);
        },
        'mainMenuNavbtn'
      );
      b.dataset.targetMainMenu = id;
      b.setAttribute('aria-label', tr(en, uk));
      b.title = tr(en, uk);
      b.append(
        icon(
          {
            servers: 'navPlayShovels',
            stats: 'navProfile',
            store: 'navStoreBag',
            leaderboard: 'navRank',
            clans: 'navClan'
          }[id]
        )
      );
      nav.append(b);
    }
  }
  let navLang = '';
  let lastServerClick = { id: null, at: 0 };

  const serverDisplayNumbers = new Map();
  
  const getServerDisplayNumber = (r) => serverDisplayNumbers.get(r.id)?.n || 1;
  // Номер серверу з каталогу, із каталогу офіційних серверів.
  window.matchServerNumber = (room) =>
    Number.isInteger(room?.number) && room.number > 0
      ? room.number
      : (serverDisplayNumbers.get(room?.id)?.n ?? null);
  // Окремі ключі для статичних контролів, списку й деталей вибраного сервера.
  let serverControlsRenderKey = '',
    serverRowsRenderKey = '',
    serverDetailsRenderKey = '';
  // Показуємо лише підтверджений список. Звичайне фонове оновлення не змінює directory=ready.

  function createMenuChoiceButtons(values, val, fn) {
    let group = el('div', 'mainMenuChoices');
    group.setAttribute('role', 'group');
    for (const [v, t] of values) {
      let b = btn(t, () => {
        fn(String(v));
        for (const x of group.children) {
          let selected = x.dataset.value === String(v);
          x.classList.toggle('active', selected);
          x.setAttribute('aria-pressed', String(selected));
        }
      });
      b.type = 'button';
      b.dataset.value = String(v);
      b.classList.toggle('active', String(val) === String(v));
      b.setAttribute('aria-pressed', String(val) === String(v));
      group.append(b);
    }
    return group;
  }
  let settings = null;
  window.ensureMainMenuSettings = () => {
    if (!settings) settings = createMenuSettings({
      root, tr, el, btn, openDropdown, ui, q, nav, options, other,
      syncMusic, resetScroll, paint, createMenuChoiceButtons, getSectionState: () => sectionState
    });
    return settings;
  };
  
  // Індикатор залишається лише для фактичного очікування відповіді сервера.
  const sectionState = el('div', 'mainMenuSectionState');
  sectionState.hidden = true;
  q('.mainMenuMain').append(sectionState);
  let sectionStateKey = '', sectionMotionPending = null;
  // Початкове завантаження серверів використовує той самий стан, що й список.
  function serverLoading(net) {
    // Помилка має пріоритет над фоновим підключенням і повторними спробами.
    if (net.browserOffline || net.phase === 'version' || net.phase === 'retrying' || net.directory === 'error') return false;
    return net.refresh === 'busy' || net.directory === 'loading' || net.directory === 'idle';
  }
  // Модулі меню вже готові. Тут відображається лише стан мережевих даних.
  function syncSectionState(p) {
    const busy = !!((p === 'leaderboard' && window.leaderboardSectionLoading?.()) ||
      (p === 'stats' && profileTab === 'inventory' &&
        inventoryPage.querySelector('.profileGifts') && window.giftSectionLoading?.()));
    const key = busy ? 'loading|' + gameLanguage + '|' + p : '';
    if (key !== sectionStateKey) {
      sectionStateKey = key;
      sectionState.replaceChildren();
      if (busy) sectionState.append(window.uiState('loading', tr("LOADING", "ЗАВАНТАЖЕННЯ"), '', { brand: true }));
    }
    sectionState.hidden = !busy;
    for (const pane of [q('.mainMenuPlay'), options, other]) pane.inert = busy && !pane.hidden;
    q('.mainMenuMain').setAttribute('aria-busy', String(busy));
    // Індикатор реального мережевого очікування не перекриває анімацію нового розділу.
    if (!busy && sectionMotionPending?.page === p) {
      sectionMotionPending = null;
      window.menuUiMotion?.enterMenuContent(ui, p);
    }
  }
  window.refreshMenuSectionState = () => queueMenuPaint();
  function paint() {
    if (settings?.active) {
      settings.title.textContent = tr("SETTINGS", "НАЛАШТУВАННЯ");
      settings.closeButton.textContent = tr("CLOSE", "ЗАКРИТИ");
      settings.paint();
      return;
    }
    if (state === 'menu') shopEconomy.refresh();
    paintTopWallet();
    if (navLang !== gameLanguage) {
      navLang = gameLanguage;
      makeNav();
      lastPaint = '';
      settings?.reset();
    }
    paintHeaderProfile(rankButton);
    let mb = q('.muteButton');
    const soundIcon = cfg.menuMusic === false ? 'musicOff' : 'music';
    if (mb.dataset.iconMainMenu !== soundIcon) {
      mb.dataset.iconMainMenu = soundIcon;
      mb.replaceChildren(icon(soundIcon));
    }
    mb.title = mb.ariaLabel = tr(
      cfg.menuMusic === false ? "ENABLE MENU MUSIC" : "MUTE MENU MUSIC",
      cfg.menuMusic === false ? "УВІМКНУТИ МУЗИКУ МЕНЮ" : "ВИМКНУТИ МУЗИКУ МЕНЮ"
    );
    mb.setAttribute('aria-pressed', String(cfg.menuMusic !== false));
    syncMusic();
    const p = ['servers', 'options', 'stats', 'store', 'leaderboard', 'clans'].includes(page)
      ? page
      : 'servers';
    const entering = view !== p;
    if (p !== 'options') lastMainPage = p;
    settingsButton.title = settingsButton.ariaLabel = tr("SETTINGS", "НАЛАШТУВАННЯ");
    settingsButton.setAttribute('aria-pressed', String(p === 'options'));
    if (entering) {
      openDropdown?.();
      if (window.gameModules.ready('shop')) shopView.reset(false);
      if (window.gameModules.ready('shop')) shopView.reset(true);
      view = p;
      lastPaint = '';
      settings?.reset();
      if (p === 'servers') {
        resetPlayFilters();
        modeIndex = 0;
        mapIndex = mapsByGameMode[0][0];
        if (!onlineSelected) switchMode(true);
      }
      if (p === 'options') {
        settings?.reset(3);
        options.replaceChildren();
        resetScroll(options);
      }
      if (p === 'stats') {
        profileTab = 'account';
        lastProfile = '';
        resetHistoryFilters();
        if (window.gameModules.ready('profile')) renderStats();
      }
    }
    for (const b of nav.children) {
      const selected = b.dataset.targetMainMenu === p;
      b.classList.toggle('active', selected);
      if (selected) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    }
    q('.mainMenuPlay').hidden = p !== 'servers';
    options.hidden = p !== 'options';
    other.hidden = !['stats', 'store', 'leaderboard', 'clans'].includes(p);
    if (paintGuestSection(p)) {
      // Не відкриваємо каталог, рейтинг або клани для гостей.
    } else if (p === 'servers') {
      if (entering && onlineSelected) window.resumeServerDirectory223?.();
      paintPlay();
    } else if (p === 'options') {
      if (settings) settings.paint();
    }
    else if (p === 'stats') paintProfile();
    else if (p === 'leaderboard') {
      if (window.gameModules.ready('leaderboard')) {
        window.installClanRanking?.();
        window.paintLeaderboard(entering);
      }
    } else if (p === 'clans') {
      if (entering) {
        if (window.gameModules.ready('clans')) window.paintClans?.(true);
      }
    } else if (p === 'store') {
      shopEconomy.refresh();
      if (window.gameModules.ready('shop')) shopView.render(storePage, false);
    }
    if (entering) {
      const pane = p === 'servers' ? q('.mainMenuPlay') : p === 'options' ? options : other;
      resetScroll(pane);
      // Не повторюємо анімацію при балансі, пінгу чи інших фонових перемальовуваннях.
      // Клани самі показують готову форму після асинхронного отримання даних.
      sectionMotionPending = window.mainMenuAssetsReady && (p !== 'clans' || guestSectionLocked(p)) ? {page: p} : null;
    }
    syncSectionState(p);
  }
  // Один делегований клік без звуків наведення, стану чи окремої навігації.
  let menuClickSerial = 0;
  function menuSound() {
    if (
      !['menu', 'pause', 'end', 'teamselect'].includes(state) ||
      cfg.menuUiSounds === false ||
      !cfg.volume ||
      !boot.hidden
    )
      return;
    const serial = ++menuClickSerial,
      now = performance.now(),
      volume = () => Math.max(0, Math.min(1, Number(cfg.menuUiVolume ?? 0.8) || 0)) * Math.min(1, cfg.volume);
    unlockAudio();
    if (!audio) return;
    const play = () =>
      serial === menuClickSerial &&
      performance.now() - now < 240 &&
      cfg.menuUiSounds !== false &&
      ['menu', 'pause', 'end', 'teamselect'].includes(state) &&
      menuFoley(true, volume());
    const attempt = () => {
      if (!play()) quickLoading?.then(play).catch(() => {});
    };
    if (audio.state === 'running') attempt();
    else
      audio
        .resume()
        .then(attempt)
        .catch(() => {});
  }
  document.addEventListener(
    'click',
    (e) => {
      const b = e.target.closest?.(
        '#mainMenu button,#mainMenu input[type=checkbox],#modal:not([hidden]) button,#modal:not([hidden]) input[type=checkbox],#gameQuestion button,#teamUI button,#pause button'
      );
      if (b && !b.disabled && !b.closest('[hidden],[inert]')) menuSound();
    },
    true
  );
  let menuPaintPending = false;
  function queueMenuPaint() {
    if (menuPaintPending) return;
    menuPaintPending = true;
    requestAnimationFrame(() => {
      menuPaintPending = false;
      if (state === 'menu' && !root.hidden) paint();
    });
  }
  window.onShopChanged = queueMenuPaint;
  const oldGo = go;
  go = function (p) {
    const r = oldGo(p);
    paint();
    return r;
  };
  // Повернення з бою в лобі — новий вхід до «Грати», навіть якщо до матчу цей розділ уже був відкритий.
  const menuBeforeReset = menu;
  menu = function () {
    if (state !== 'menu') {
      // Забираємо бойові налаштування, якщо вихід відбувся з паузи.
      if (settings?.active) settings.close(false);
      // Порожній кеш розділу змушує paint повторити штатне скидання фільтрів, вибору та прокрутки.
      view = '';
      lastPaint = '';
      settings?.reset();
    }
    return menuBeforeReset();
  };
  const oldChoices = renderChoices;
  renderChoices = function () {
    const r = oldChoices();
    queueMenuPaint();
    return r;
  };
  const oldServers = renderServers;
  renderServers = function () {
    const r = oldServers();
    queueMenuPaint();
    return r;
  };
  const oldFooter = syncFooter;
  syncFooter = function () {
    const r = oldFooter();
    if (state === 'menu') queueMenuPaint();
    return r;
  };
  const oldSwitch = switchMode;
  switchMode = function (v) {
    const r = oldSwitch(v);
    lastPaint = '';
    queueMenuPaint();
    return r;
  };
  document.addEventListener('game-language-changed', () => {
    settings?.reset();
    lastPaint = '';
    paint();
  });
  $('nickname').addEventListener('input', paint);
  setInterval(() => {
    if (state === 'menu' && !root.hidden && !document.hidden) {
      shopEconomy.refresh();
      paintTopWallet();
      // Клановий кеш та зміна акаунта оновлюють тільки верхню картку, не весь екран.
      paintHeaderProfile(rankButton);
      if (!guestSectionLocked('store') && window.gameModules.ready('shop') && view === 'store' && !storePage.hidden) shopView.refreshPremium(storePage);
      if (window.gameModules.ready('shop') && view === 'stats' && profileTab === 'inventory') shopView.refreshPremium(inventoryPage, true);
    }
  }, 1000);
  paint();
})();
loadingPanel.classList.add('loadMainMenu');
