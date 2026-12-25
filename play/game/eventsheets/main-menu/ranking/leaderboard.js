// Глобальний рейтинг: прокручуваний список гравців із порційним завантаженням та перевіркою актуальності запитів.

'use strict';
// Рейтинг: один прокручуваний список, дозавантаження порцій і захист від застарілих запитів.
(() => {
  const tr = (en, uk) => gameText(en, uk);
  const el = (tag, cls = '', txt = '') => {
    const e = document.createElement(tag);
    e.className = cls;
    e.textContent = txt;
    return e;
  };
  const root = $('page-leaderboard');
  const layout = document.getElementById('ranking-content-template').content.cloneNode(true);
  const content = layout.querySelector('.leaderboardContent');
  const q = selector => content.querySelector(selector);
  const head = q('.leaderboardHead'), meta = q('.leaderboardMeta'), own = q('.leaderboardOwn'),
    filters = q('.leaderboardSortSelect'), filterRow = q('.leaderboardFilterRow'),
    table = q('.leaderboardTable'), thead = table.tHead, body = table.tBodies[0],
    wrap = q('.leaderboardTableWrap'), message = q('.leaderboardState'),
    status = q('.leaderboardStatus'), statusText = status.querySelector('span'),
    retry = status.querySelector('button'), tail = q('.leaderboardLoadMore');
  filters.setAttribute('aria-label', tr("SORT BY", "СОРТУВАТИ ЗА"));
  root.replaceChildren(layout);
  const PAGE = 25,
    ttl = 45000,
    cache = new Map(),
    rows = new Map();
  let sort = 'level',
    serial = 0,
    lastLanguage = '',
    lastIdentity = '',
    busy = false,
    requestKind = '',
    data = null,
    error = false,
    failedPage = null,
    displayKey = '',
    lastY = 0;
  const format = (n) =>
    Number(n || 0).toLocaleString(
      gameLanguage === 'uk' ? 'uk-UA' : gameLanguage === 'en' ? 'en-US' : gameLanguage
    );
  const columns = [
    ['№', '№'],
    ["PLAYER", "ГРАВЕЦЬ"],
    ["LEVEL", "РІВЕНЬ"],
    ["KILLS", "ВБИВСТВА"],
    ["EXPERIENCE", "ДОСВІД"]
  ];
  const criteria = [
    ['level', "BY LEVEL", "ЗА РІВНЕМ"],
    ['kills', "BY KILLS", "ЗА ВБИВСТВАМИ"],
    ['xp', "BY EXPERIENCE", "ЗА ДОСВІДОМ"]
  ];
  const options = new Map();
  for (const [key, en, uk] of criteria) {
    const option = el('option', '', tr(en, uk));
    option.value = key;
    filters.append(option);
    options.set(key, option);
  }
  filters.value = sort;
  filters.addEventListener('change', () => {
    if (options.has(filters.value) && sort !== filters.value) {
      sort = filters.value;
      openRanking(false);
    }
  });
  window.menuStyledSelect?.(filters);
  // Кожен рядок оновлюється лише при зміні даних; попередні рядки не перемальовуються під час гортання.
  function playerRow(p) {
    const r = el('tr', 'leaderboardPlayerRow');
    r.classList.toggle('leaderboardSelf', p.self === true);
    r.dataset.rank = String(p.rank);
    const place = r.insertCell();
    place.textContent = format(p.rank);
    place.className = 'rankPlace rankPlace' + (p.rank <= 3 ? p.rank : 'Other');
    const identity = el('div', 'leaderboardIdentity');
    identity.append(
      window.makePlayerAvatar(p.nickname, p.self === true, false),
      el('strong', 'leaderboardNickname', p.nickname)
    );
    const c = r.insertCell();
    c.className = 'leaderboardIdentityCell';
    c.append(identity);
    for (const k of ['level', 'kills', 'xp']) {
      const v = r.insertCell();
      v.className = 'leaderboardValue leaderboardValue-' + k;
      v.textContent = format(p[k]);
      if (k === sort) v.classList.add('sorted');
    }
    return r;
  }
  function render() {
    const signedIn = !!window.accountService?.signedIn && !window.accountService.isGuest,
      hasRows = signedIn && !!data?.players.length;
    head.hidden = filterRow.hidden = filters.hidden = !signedIn;
    filters.setAttribute('aria-label', tr("SORT BY", "СОРТУВАТИ ЗА"));
    const hasRank = signedIn && Number(data?.myRank) > 0;
    own.hidden = !hasRank;
    own.disabled = busy || !hasRank;
    own.textContent = tr("MY PLACE", "МОЄ МІСЦЕ");
    for (const [key, en, uk] of criteria) options.get(key).textContent = tr(en, uk);
    filters.value = sort;
    filters.dispatchEvent(new Event('game-dropdown-sync'));
    const heading = columns.map(([en, uk]) => tr(en, uk)).join('|') + '|' + sort;
    if (thead.dataset.heading !== heading) {
      thead.dataset.heading = heading;
      thead.replaceChildren();
      const h = thead.insertRow();
      for (const [i, [en, uk]] of columns.entries()) {
        const th = el('th', '', tr(en, uk));
        if ((i === 2 && sort === 'level') || (i === 3 && sort === 'kills') || (i === 4 && sort === 'xp')) {
          th.className = 'sorted';
          th.setAttribute('aria-sort', 'descending');
        }
        h.append(th);
      }
    }
    meta.hidden = !signedIn || !data;
    meta.textContent = data
      ? (data.myRank > 0
          ? tr("YOUR PLACE: ", "ВАШЕ МІСЦЕ: ") + format(data.myRank)
          : tr("NOT RANKED YET", "ПОКИ ПОЗА РЕЙТИНГОМ")) +
        ', ' +
        tr("PLAYERS: ", "ГРАВЦІВ: ") +
        format(data.total)
      : '';
    const signature = gameLanguage + '|' + sort;
    if (displayKey !== signature) {
      displayKey = signature;
      rows.clear();
      body.replaceChildren();
    }
    const keep = new Set();
    let index = 0;
    for (const p of signedIn ? data?.players || [] : []) {
      const k = String(p.rank),
        sig = JSON.stringify(p);
      let entry = rows.get(k);
      if (!entry || entry.sig !== sig) {
        entry?.node.remove();
        entry = { node: playerRow(p), sig };
        rows.set(k, entry);
      }
      keep.add(k);
      if (body.children[index] !== entry.node) body.insertBefore(entry.node, body.children[index] || null);
      index++;
    }
    for (const [k, entry] of rows)
      if (!keep.has(k)) {
        entry.node.remove();
        rows.delete(k);
      }
    table.hidden = !hasRows;
    wrap.classList.toggle('leaderboardEmpty', !hasRows);
    message.hidden = hasRows || (busy && !data);
    status.hidden = !hasRows || !error;
    statusText.textContent = error
      ? tr(
          "COULD NOT REFRESH. SHOWING LAST SAVED RESULTS",
          "НЕ ВДАЛОСЯ ОНОВИТИ. ПОКАЗАНО ОСТАННІ ЗАВАНТАЖЕНІ РЕЗУЛЬТАТИ"
        )
      : '';
    retry.textContent = tr("RETRY", "ПОВТОРИТИ");
    retry.disabled = busy || !failedPage;
    const paging = busy && hasRows && (requestKind === 'append' || requestKind === 'prepend');
    tail.hidden = !paging;
    const loadingKey = paging ? gameLanguage : '';
    if (tail.dataset.loadingKey !== loadingKey) {
      tail.dataset.loadingKey = loadingKey;
      tail.replaceChildren();
      if (paging)
        tail.append(
          window.uiState('loading', tr("LOADING", "ЗАВАНТАЖЕННЯ"), '', { brand: true, compact: true })
        );
    }
    if (!hasRows && !message.hidden) {
      const kind = error ? (navigator.onLine === false ? 'offline' : 'error') : 'empty';
      const text = !signedIn
        ? tr("SIGN IN TO VIEW THE GLOBAL RANKINGS", "УВІЙДІТЬ, ЩОБ ПЕРЕГЛЯНУТИ ГЛОБАЛЬНИЙ РЕЙТИНГ")
        : error
          ? (navigator.onLine === false ? tr("NO INTERNET CONNECTION", "НЕМАЄ ІНТЕРНЕТ-З’ЄДНАННЯ") : tr("RANKINGS UNAVAILABLE", "РЕЙТИНГ НЕДОСТУПНИЙ"))
          : tr("NO PLAYERS YET", "ГРАВЦІВ ПОКИ НЕМАЄ");
      if (message.dataset.stateKey !== kind + text) {
        message.dataset.stateKey = kind + text;
        message.replaceChildren(window.uiState(kind, text, '', {icon: error ? 'warning' : 'navRank', ...(error ? {action: () => openRanking(true), actionLabel: tr("RETRY", "ПОВТОРИТИ")} : {})}));
      }
    }
    window.refreshMenuSectionState?.();
  }
  // Перший запит і фільтри використовують наявний кеш тільки відповідного сортування.
  function openRanking(force = false) {
    const saved = cache.get(sort);
    serial++;
    busy = false;
    error = false;
    failedPage = null;
    data = saved?.data || null;
    if (!force) {
      content.scrollTop = content.scrollLeft = wrap.scrollTop = wrap.scrollLeft = 0;
      lastY = 0;
    } else lastY = content.scrollTop;
    if ((!window.accountService?.signedIn || window.accountService.isGuest)) {
      data = null;
      cache.clear();
      render();
      return;
    }
    if (navigator.onLine === false) {
      error = true;
      failedPage = { offset: 0, kind: 'replace' };
      render();
      return;
    }
    if (saved && !force && Date.now() - saved.at < ttl) {
      render();
      return;
    }
    return request(0, 'replace');
  }
  // Курсори — серверні offset, а не число унікальних рядків: зміни рейтингу не спричиняють нескінченні повтори.
  async function request(offset, kind) {
    if (busy || (!window.accountService?.signedIn || window.accountService.isGuest)) return;
    if (navigator.onLine === false) {
      error = true;
      failedPage = { offset, kind };
      render();
      return;
    }
    const id = ++serial,
      requestedSort = sort;
    busy = true;
    requestKind = kind;
    error = false;
    failedPage = null;
    render();
    try {
      // Дедлайн охоплює також очікування збереження профілю; пізня відповідь не змінить інтерфейс.
      let deadline, expired = false;
      const read = async () => {
        if (kind === 'replace') await window.accountService.flush();
        if (expired || id !== serial || navigator.onLine === false) throw Error('offline');
        return window.accountService.leaderboard(requestedSort, offset);
      };
      let result;
      try {
        result = await Promise.race([read(), new Promise((_, reject) => {
          deadline = setTimeout(() => { expired = true; reject(Error('ranking_timeout')); }, 15000);
        })]);
      } finally { clearTimeout(deadline); }
      if (id !== serial) return;
      if (!result || !Array.isArray(result.players)) throw Error('invalid ranking');
      const total = Math.max(0, Number(result.total) || 0),
        players = result.players,
        merge = kind === 'append' || kind === 'prepend';
      // Визначаємо видимий рядок перед додаванням угору, щоб позиція скролу не стрибала.
      const anchor = kind === 'prepend' ? window.gameUiScroll.captureAnchor(content, body.children) : null;
      const anchorRank = anchor?.node.dataset.rank;
      const combined = new Map();
      if (merge) for (const p of data.players) combined.set(p.rank, p);
      for (const p of players) combined.set(p.rank, p);
      data = {
        ...result,
        total,
        players: [...combined.values()].sort((a, b) => a.rank - b.rank),
        first: kind === 'append' ? data.first : offset,
        next: kind === 'prepend' ? data.next : Math.min(total, offset + players.length),
        end: kind === 'prepend' ? data.end : players.length < PAGE || offset + players.length >= total
      };
      cache.set(requestedSort, { data, at: Date.now() });
      busy = false;
      render();
      if (anchor) window.gameUiScroll.restoreAnchor(content, anchor, rows.get(anchorRank)?.node);
      if (kind === 'jump') body.querySelector('.leaderboardSelf')?.scrollIntoView({ block: 'center' });
      lastY = content.scrollTop;
    } catch (e) {
      if (id !== serial) return;
      error = true;
      failedPage = { offset, kind };
    } finally {
      if (id === serial && (busy || error)) {
        busy = false;
        render();
      }
    }
  }
  // Єдине прокручування. Після переходу до власного місця дозволяємо завантажити й попередні порції гортанням угору.
  function scrollMore(direction) {
    if (!direction || root.hidden || content.closest('[hidden]') || busy || error || !data || !data.players.length) return;
    const y = content.scrollTop;
    if (direction < 0 && y < 120 && data.first > 0) request(Math.max(0, data.first - PAGE), 'prepend');
    else if (
      direction > 0 &&
      content.scrollHeight - content.clientHeight - y < 220 &&
      !data.end &&
      data.next < data.total
    )
      request(data.next, 'append');
  }
  content.addEventListener(
    'scroll',
    () => {
      const y = content.scrollTop,
        direction = Math.sign(y - lastY);
      lastY = y;
      scrollMore(direction);
    },
    { passive: true }
  );
  content.addEventListener('wheel', event => {
    // Горизонтальний трекпад або стрічка не дозавантажують вертикальні сторінки.
    const direction = window.gameUiScroll.wheelDirection(event);
    if (direction && !window.gameUiScroll.horizontalTarget(event)) scrollMore(direction);
  }, {passive: true});
  retry.onclick = () => {
    if (failedPage && !busy) request(failedPage.offset, failedPage.kind);
  };
  own.onclick = () => {
    if ((!window.accountService?.signedIn || window.accountService.isGuest) || !(Number(data?.myRank) > 0) || busy) return;
    const current = body.querySelector('.leaderboardSelf');
    if (current) {
      current.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }
    request(Math.floor((data.myRank - 1) / PAGE) * PAGE, 'jump');
  };
  // Спільний центрований індикатор для ручного оновлення, сортування і переходу до рангу; догортання не закриває таблицю.
  window.leaderboardSectionLoading = () =>
    busy && !data && !content.closest('[hidden]');
  window.resetLeaderboard = () => {
    sort = 'level';
    serial++;
    busy = false;
    error = false;
    data = null;
    failedPage = null;
    cache.clear();
    render();
  };
  window.paintLeaderboard = (entering) => {
    const identity = String(
      window.accountService?.signedIn && !window.accountService.isGuest ? window.accountService?.profile?.playerId || 'signed-in' : 'signed-out'
    );
    if (lastIdentity !== identity) {
      lastIdentity = identity;
      serial++;
      busy = false;
      error = false;
      failedPage = null;
      data = null;
      cache.clear();
      entering = true;
    }
    if (lastLanguage !== gameLanguage) {
      lastLanguage = gameLanguage;
      render();
    }
    if (entering) {
      sort = 'level';
      window.refreshPlayerAvatars?.();
      return openRanking(false);
    }
  };
  window.addEventListener('offline', () => {
    if ((!window.accountService?.signedIn || window.accountService.isGuest)) return;
    serial++;
    busy = false;
    error = true;
    failedPage = { offset: 0, kind: 'replace' };
    render();
  });
  window.addEventListener('online', () => {
    if (error && !content.closest('[hidden]')) openRanking(true);
  });
  // Першу сторінку рейтингу готуємо на стартовій заставці.
  window.preloadPlayerLeaderboard = () => window.paintLeaderboard(true);
})();
