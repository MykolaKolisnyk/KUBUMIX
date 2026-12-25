// Перехід готового інтерфейсу: помітна поява вмісту без затримки навігації.
'use strict';
(() => {
  const active = new WeakMap();
  // Нативна смуга реагує на фактичний рух панелі; прокручування обмежено інтерфейсом.
  // Один пасивний слухач на документ, окремий короткий таймер для кожної панелі.
  const scrollIdle = new WeakMap(), scrollColor = new WeakMap();
  const reduced = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

  // Один стандарт прокрутки для каталогу, вкладок, списків та інших UI.
  // Камера, native scroll, масштаб і керування в бою мають пріоритет.
  const scrollAreaSelector = '#menu, #mainMenu, #weaponStudioLayer, #teamUI, #modal, #accountGate, #matchPanel, #fatal, .gameQuestion, .gameDropdownList';
  const wheelFieldSelector = 'input, textarea, select, [contenteditable]:not([contenteditable=false]), .studioPreviewStage';
  function uiArea(target) {
    const area = target?.closest?.(scrollAreaSelector);
    return area && !area.hidden && !area.closest('[hidden], [inert]') ? area : null;
  }
  function wheelDirection(event) {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey ||
        !Number.isFinite(event.deltaY) || !event.deltaY ||
        Math.abs(event.deltaX || 0) >= Math.abs(event.deltaY)) return 0;
    return Math.sign(event.deltaY);
  }
  function wheelPixels(event, extent) {
    const zoom = typeof gameViewport !== 'undefined' ? Math.max(.01, gameViewport.scale || 1) : 1;
    return event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? extent : 1 / zoom);
  }
  const scrollable = value => value === 'auto' || value === 'scroll' || value === 'overlay';
  function horizontalTarget(event) {
    if (!wheelDirection(event) || document.pointerLockElement) return null;
    const target = event.target, area = uiArea(target);
    if (!area || target.closest(wheelFieldSelector)) return null;
    for (let node = target; node; node = node.parentElement) {
      const horizontalOverflow = node.scrollWidth > node.clientWidth + 1;
      const verticalOverflow = node.scrollHeight > node.clientHeight + 1;
      if (horizontalOverflow || verticalOverflow) {
        const style = getComputedStyle(node);
        if (verticalOverflow && scrollable(style.overflowY)) return null;
        if (horizontalOverflow && scrollable(style.overflowX)) return node;
      }
      if (node === area) break;
    }
    return null;
  }
  function scrollHorizontalMenuWheel(event) {
    if (!event.cancelable) return;
    const node = horizontalTarget(event);
    if (!node) return;
    const next = Math.max(0, Math.min(node.scrollWidth - node.clientWidth,
      node.scrollLeft + wheelPixels(event, node.clientWidth)));
    // На межі стрічки не поглинаємо коліщатко: батьківський вертикальний
    // список може прокрутитися звичайним способом.
    if (Math.abs(next - node.scrollLeft) < .01) return;
    event.preventDefault();
    node.scrollLeft = next;
  }
  function pageShelf(node, dir) {
    node.scrollBy({left: dir * Math.max(160, node.clientWidth * .8), behavior: reduced() ? 'auto' : 'smooth'});
  }
  function bindShelf(node, prev, next, onPosition) {
    function sync() {
      const extent = Math.max(0, node.scrollWidth - node.clientWidth);
      prev.disabled = node.scrollLeft <= 1 || extent <= 1;
      next.disabled = extent <= 1 || node.scrollLeft >= extent - 1;
      onPosition?.(node.scrollLeft);
    }
    let layoutFrame = 0;
    function scheduleSync() {
      if (layoutFrame) return;
      layoutFrame = requestAnimationFrame(() => { layoutFrame = 0; sync(); });
    }
    node.addEventListener('scroll', sync, {passive: true});
    window.addEventListener('resize', scheduleSync);
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(scheduleSync) : null;
    observer?.observe(node);
    for (const child of node.children) observer?.observe(child);
    sync();
    return () => {
      node.removeEventListener('scroll', sync);
      window.removeEventListener('resize', scheduleSync);
      observer?.disconnect();
      if (layoutFrame) cancelAnimationFrame(layoutFrame);
    };
  }
  // Позиція видимого рядка відносно області прокрутки, а не екрана.
  function captureAnchor(scroller, items) {
    const clip = gameViewport.rect(scroller);
    for (const node of items) {
      const rect = gameViewport.rect(node);
      if (rect.height > 0 && rect.bottom > clip.top && rect.top < clip.bottom)
        return {node, offset: rect.top - clip.top};
    }
    return null;
  }
  function restoreAnchor(scroller, saved, node = saved?.node) {
    if (!saved || !node?.isConnected || !scroller.isConnected) return;
    const offset = gameViewport.rect(node).top - gameViewport.rect(scroller).top;
    if (Number.isFinite(offset) && Number.isFinite(saved.offset))
      scroller.scrollTop += offset - saved.offset;
  }
  window.gameUiScroll = Object.freeze({uiArea, wheelDirection, wheelPixels, horizontalTarget, pageShelf, bindShelf, captureAnchor, restoreAnchor});
  document.addEventListener('wheel', scrollHorizontalMenuWheel, {passive: false});

  // Паралакс рухає тільки готові декоративні зображення, ніколи не ігрову камеру.
  // Один кадр на порцію рухів мишки; CSS плавно наздоганяє останню позицію.
  const wallpaperMotionQuery = window.matchMedia?.('(any-hover: hover) and (prefers-reduced-motion: no-preference)');
  const wallpaperTargets = new Set();
  let wallpaperFrame = 0, wallpaperX = 0, wallpaperY = 0;
  const wallpaperEnabled = () => wallpaperMotionQuery?.matches && !document.hidden &&
    !document.pointerLockElement && !document.documentElement.hasAttribute('data-wallpaper-effects-off');
  function visibleWallpaperTargets() {
    const targets = [];
    const screen = id => document.getElementById(id);
    const add = holder => {
      if (!holder || holder.hidden) return;
      const image = holder.querySelector(':scope > .loadingWallpaperScene[data-wallpaper-ready]:not([data-wallpaper-static]) > .loadingWallpaperImage');
      if (image) targets.push(image);
    };
    add(screen('bootScreen'));
    const root = document.documentElement;
    if (!root.hasAttribute('data-first-paint') && !root.hasAttribute('data-session-start')) add(screen('accountGate'));
    const menu = screen('menu'), main = screen('mainMenu');
    if (menu && !menu.hidden && !menu.classList.contains('menuHiddenDuringStartup') &&
        main && !main.classList.contains('battleSettingsView')) add(main);
    return targets;
  }
  function clearWallpaperTarget(node) {
    node.style.removeProperty('--wallpaper-pan-x');
    node.style.removeProperty('--wallpaper-pan-y');
  }
  function resetWallpaperPan() {
    if (wallpaperFrame) cancelAnimationFrame(wallpaperFrame);
    wallpaperFrame = 0;
    for (const node of wallpaperTargets) clearWallpaperTarget(node);
    wallpaperTargets.clear();
  }
  function paintWallpaperPan() {
    wallpaperFrame = 0;
    if (!wallpaperEnabled()) return resetWallpaperPan();
    const targets = visibleWallpaperTargets();
    for (const node of wallpaperTargets) if (!targets.includes(node)) {
      clearWallpaperTarget(node);
      wallpaperTargets.delete(node);
    }
    // Координати в межах [-1; 1], зміщення протилежне миші.
    const normal = (v, size) => Math.max(-1, Math.min(1, 2 * v / Math.max(1, size) - 1));
    const x = (-6 * normal(wallpaperX, window.innerWidth)).toFixed(2) + 'px';
    const y = (-4.5 * normal(wallpaperY, window.innerHeight)).toFixed(2) + 'px';
    for (const node of targets) {
      node.style.setProperty('--wallpaper-pan-x', x);
      node.style.setProperty('--wallpaper-pan-y', y);
      wallpaperTargets.add(node);
    }
  }
  document.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || !wallpaperEnabled()) {
      if (wallpaperTargets.size || wallpaperFrame) resetWallpaperPan();
      return;
    }
    wallpaperX = event.clientX;
    wallpaperY = event.clientY;
    if (!wallpaperFrame) wallpaperFrame = requestAnimationFrame(paintWallpaperPan);
  }, {passive: true});
  document.addEventListener('pointerleave', resetWallpaperPan);
  window.addEventListener('blur', resetWallpaperPan);
  document.addEventListener('visibilitychange', resetWallpaperPan);
  document.addEventListener('pointerlockchange', resetWallpaperPan);
  wallpaperMotionQuery?.addEventListener?.('change', resetWallpaperPan);
  // Зміна чинного перемикача ефектів також скидає курсорне зміщення.
  if (typeof MutationObserver === 'function') new MutationObserver(resetWallpaperPan)
    .observe(document.documentElement, {attributes: true, attributeFilter: ['data-wallpaper-effects-off']});

  function setScrollColor(node, enabled) {
    const previous = scrollColor.get(node);
    const smooth = !reduced() && typeof window.CSS?.registerProperty === 'function' &&
      typeof node.animate === 'function';
    let from, to;
    if (smooth) {
      const style = getComputedStyle(node);
      from = style.getPropertyValue('--scrollbar-current').trim();
      to = style.getPropertyValue(enabled ? '--scrollbar-active' : '--scrollbar-thumb').trim();
    }
    previous?.cancel();
    scrollColor.delete(node);
    node.classList.toggle('uiScrollActive', enabled);
    if (!smooth || !from || !to || from === to) return;
    // Анімуємо тільки зареєстрований колір, не transition/animation панелі.
    try {
      const effect = node.animate(
        [{'--scrollbar-current': from}, {'--scrollbar-current': to}],
        {duration: enabled ? 170 : 420, easing: 'ease-out', fill: 'none'}
      );
      scrollColor.set(node, effect);
      effect.addEventListener('finish', () => {
        if (scrollColor.get(node) === effect) scrollColor.delete(node);
      }, {once: true});
    } catch {}
  }
  document.addEventListener('scroll', event => {
    const node = event.target === document ? document.scrollingElement : event.target;
    if (!node?.classList) return;
    const previous = scrollIdle.get(node);
    if (previous !== undefined) clearTimeout(previous);
    else setScrollColor(node, true);
    const timer = setTimeout(() => {
      scrollIdle.delete(node);
      setScrollColor(node, false);
    }, 350);
    scrollIdle.set(node, timer);
  }, {capture: true, passive: true});
  const visible = node => node?.isConnected && !node.closest('[hidden]') && !document.hidden;
  const easing = 'cubic-bezier(.25,.46,.45,.94)';
  // Верхня навігація й каркас меню нерухомі; нижні форми — окремі дозволені цілі.
  const fixedNavigation = '.menuTop,.mainMenuNav,.mainMenuTabs,.commonSubtabs,.sectionTopTabs,.profileTabs,.menuSectionToolbar,.studioHead,.studioShelfHead,.studioTabs';
  const fixedShell = '.mainMenuFrame,.mainMenuMain,.mainMenuPlay,.mainMenuSplit,.mainMenuFilters,.mainMenuBrowser,.mainMenuDetails,.mainMenuList,.mainMenuSettingsrows,.gameSettingsCard,.profileContent,#profileAccount,.profileStatsPanel,.shop-content,.storeCatalogList,.storeItemPanel,.clanBody,.clanPlayersRanking,.leaderboardTableWrap,.studioOptionsPanel,.studioPreviewStage';
  const scrollShell = '.mainMenuList,.mainMenuSettingsrows,.profileContent,.shop-content,.storeCatalogList,.storeItemPanel,.leaderboardTableWrap,.clanBody,.clanTableScroll,.studioOptionsPanel';
  // Анімується одна нижня форма, а не її картки, рядки, зображення чи поля.
  const sectionTargets = Object.freeze({
    options: '.mainMenuSettingsrows',
    stats: '.profileContent',
    store: '.shop-content',
    leaderboard: '.clanPlayersRanking,.clanRankingContent,.leaderboardContent',
    clans: '.clanBody',
    studioOptions: '.studioOptionsPanel',
    studioStage: '.studioPreviewStage'
  });
  const pendingPlay = new WeakSet();
  // Тільки видимі рядки серверів/карт, не десятки рядків за межами екрана.
  function enterItems(root, selector) {
    if (!root || !selector || !visible(root)) return 0;
    let count = 0;
    const items = root.querySelectorAll(selector);
    const animated = new Set(), bounds = new Map();
    for (const node of items) {
      if (!visible(node) || node.matches(fixedShell) || node.matches(fixedNavigation) ||
          node.querySelector(fixedNavigation)) continue;
      // Не накладаємо ефект на один елемент двічі через вкладені селектори.
      let nested = false;
      for (let parent = node.parentElement; parent && parent !== root; parent = parent.parentElement)
        if (animated.has(parent)) { nested = true; break; }
      if (nested) continue;
      const r = node.getBoundingClientRect();
      if (!r.width || !r.height || r.bottom <= 0 || r.right <= 0 ||
          r.top >= window.innerHeight || r.left >= window.innerWidth) continue;
      const shell = node.closest(scrollShell);
      if (shell) {
        if (!bounds.has(shell)) bounds.set(shell, shell.getBoundingClientRect());
        const clip = bounds.get(shell);
        if (r.bottom <= clip.top || r.top >= clip.bottom || r.right <= clip.left || r.left >= clip.right) continue;
      }
      enter(node);
      animated.add(node);
      if (++count >= 48) break;
    }
    return count;
  }
  // Мережевий список може з'явитися вже після переходу; лише перша готова порція.
  function revealReadyPlayRows(list) {
    if (!list || !pendingPlay.has(list)) return;
    if (!visible(list)) { pendingPlay.delete(list); return; }
    if (enterItems(list, ':scope > .mainMenuRow') ||
        !list.querySelector('[data-kind="loading"]')) pendingPlay.delete(list);
  }
  function enterPlayRows(list) {
    if (!list || !visible(list)) return;
    pendingPlay.add(list);
    revealReadyPlayRows(list);
  }
  function enterMenuContent(root, page) {
    if (!root) return;
    if (page === 'servers') {
      enterPlayRows(root.querySelector('.mainMenuList'));
      return;
    }
    const selector = sectionTargets[page];
    if (!selector) return;
    // У рейтингу одночасно існують дві форми; беремо лише видиму.
    const forms = root.matches(selector) ? [root] : root.querySelectorAll(selector);
    for (const form of forms) {
      if (!visible(form) || !form.getClientRects().length) continue;
      enter(form, 'form');
      break;
    }
  }
  function enter(node, kind = 'section') {
    if (!visible(node) || node.matches?.(fixedNavigation) ||
        (kind !== 'form' && node.matches?.(fixedShell))) return;
    // Для звичайних точкових переходів не захоплюємо навігацію; форми визначено окремо.
    if (kind !== 'form' && node.querySelector(fixedNavigation)) return;
    // Під час входу у профіль не накладаємо другу анімацію вкладеного магазину.
    for (let p = node.parentElement; p; p = p.parentElement) {
      if (active.has(p)) return;
    }
    // Відміняємо старий ефект при швидких переходах, не блокуючи натискання.
    active.get(node)?.cancel();
    const minimal = reduced(), panel = kind === 'panel';
    const duration = minimal ? 180 : panel ? 300 : 380;
    const frames = minimal
      ? [{opacity: .38}, {opacity: 1}]
      : [{opacity: .16, translate: panel ? '0 7px' : '0 11px'}, {opacity: 1, translate: '0 0'}];
    let effect;
    try {
      effect = node.animate?.(frames, {duration, easing, fill: 'both'});
    } catch {}
    if (!effect) {
      // CSS-резерв для рушіїв без Web Animations. Не вимагає нових ресурсів.
      const name = panel ? 'uiPanelEnter' : 'uiSectionEnter';
      const cancel = () => {
        node.classList.remove(name);
        node.removeEventListener('animationend', finished);
        if (active.get(node) === ticket) active.delete(node);
      };
      const finished = e => { if (e.target === node && e.animationName === 'uiContentReveal') cancel(); };
      const ticket = {cancel};
      active.set(node, ticket);
      requestAnimationFrame(() => {
        if (active.get(node) !== ticket) return;
        if (!visible(node)) return cancel();
        node.classList.add(name);
        node.addEventListener('animationend', finished);
      });
      return;
    }
    // Перший кадр фіксуємо, доки завершаться синхронні оновлення DOM.
    // На наступному фактичному кадрі анімація стартує з нуля, а не з минулого часу.
    effect.pause();
    effect.currentTime = 0;
    const ticket = {cancel: () => effect.cancel()};
    active.set(node, ticket);
    const cleanup = () => { if (active.get(node) === ticket) active.delete(node); };
    effect.addEventListener('finish', () => { cleanup(); effect.cancel(); }, {once: true});
    effect.addEventListener('cancel', cleanup, {once: true});
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (active.get(node) !== ticket) return;
      if (!visible(node)) return effect.cancel();
      effect.play();
    }));
  }
  window.menuUiMotion = Object.freeze({enter, enterMenuContent, enterPlayRows, revealReadyPlayRows});
})();
