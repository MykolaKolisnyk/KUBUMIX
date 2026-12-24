// Єдиний фірмовий індикатор завантаження розділів та коротких операцій.
'use strict';
(() => {
  function icon(compact = false) {
    const root = document.createElement('span');
    root.className = 'uiStateIcon uiLoadingIcon' + (compact ? ' uiLoadingInlineIcon' : '');
    root.setAttribute('aria-hidden', 'true');
    const logo = document.createElement('img');
    logo.className = 'uiStateBrandLogo';
    // Компактний фірмовий знак: голова героя, окремо від повної емблеми.
    logo.src = 'game/assets/ui/game-head.webp?v=2.0.540-v366';
    logo.alt = '';
    logo.draggable = false;
    const ring = document.createElement('span');
    ring.className = 'uiStateBrandRing';
    root.append(logo, ring);
    return root;
  }
  function panel(title, description = '') {
    const root = document.createElement('div');
    root.className = 'uiState uiStateBrandLoading';
    root.dataset.kind = 'loading';
    root.setAttribute('role', 'status');
    root.setAttribute('aria-busy', 'true');
    // Текст лишається доступним для скринрідера, але не займає місце у вкладці.
    const label = title || (document.documentElement.lang === 'uk' ? 'Завантаження' : 'Loading');
    root.setAttribute('aria-label', description ? label + '. ' + description : label);
    root.append(icon());
    return root;
  }
  function inline(root, text) {
    root.classList.add('inlineState');
    root.dataset.kind = 'loading';
    const label = document.createElement('span');
    label.className = 'uiLoadingAccessibleLabel';
    label.textContent = text || (document.documentElement.lang === 'uk' ? "ЗАВАНТАЖЕННЯ" : "LOADING");
    root.replaceChildren(icon(true), label);
  }
  // Один модальний індикатор підключення до конкретного матчу.
  let matchOverlay = null, matchToken = null, menuWasInert = false;
  function beginMatch(online = true) {
    if (!matchOverlay) {
      matchOverlay = document.createElement('div');
      matchOverlay.className = 'matchConnectOverlay';
      matchOverlay.setAttribute('role', 'status');
      matchOverlay.setAttribute('aria-live', 'polite');
      matchOverlay.setAttribute('aria-busy', 'true');
      // Коротке підключення: тільки фірмовий знак і кільце над звичайним розмитим меню.
      matchOverlay.append(icon());
      matchOverlay.hidden = true;
      document.body.append(matchOverlay);
    }
    if (matchOverlay.hidden) {
      const menu = document.getElementById('menu');
      menuWasInert = !!menu?.inert;
      if (menu) menu.inert = true;
    }
    matchToken = Symbol('match connection');
    matchOverlay.setAttribute('aria-label', document.documentElement.lang === 'uk'
      ? (online ? "ПІДКЛЮЧЕННЯ ДО БОЮ" : "ПЕРЕВІРКА ГОТОВНОСТІ ДО БОЮ")
      : (online ? "CONNECTING TO BATTLE" : "CHECKING BATTLE READINESS"));
    matchOverlay.hidden = false;
    return matchToken;
  }
  function endMatch(token) {
    if (token && token !== matchToken) return;
    if (!matchOverlay || matchOverlay.hidden) return;
    matchToken = null;
    matchOverlay.hidden = true;
    const menu = document.getElementById('menu');
    if (menu) menu.inert = menuWasInert;
  }
  window.gameLoading = Object.freeze({ icon, panel, inline, beginMatch, endMatch });
})();
