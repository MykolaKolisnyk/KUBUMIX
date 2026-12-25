// Завантаження, сортування та відображення рейтингу кланів.

'use strict';

// Завантаження та сортування рейтингу кланів
(() => {
  const core = window.clanCore;
  const { emblems, tr, el, btn, api, account, num, clanThreshold, valid, emblemUrl, emblem,
    identityChanged, refreshOwn, beginRequest, cancelRequest } = core;
  const { roleName, status, actions, state, sectionHeader, tablePanel, pendingState, warningCodes, errorText,
    title, table, input, CLAN_RANK_PAGE, clanCatalogIdentity, clanCatalogTable, clanCatalogRow, clanCatalogPages } = window.clanWidgets;
  const clanRankCriteria = Object.freeze({
    level: ['level', 'xp', 'members'],
    members: ['members', 'level', 'xp'],
    xp: ['xp', 'level', 'members']
  });
  function sortClanRanking(clans, sort) {
    const criteria = clanRankCriteria[sort] || clanRankCriteria.level;
    return clans.slice().sort((a, b) => {
      for (const k of criteria) {
        const diff = Number(b[k]) - Number(a[k]);
        if (diff) return diff;
      }
      // Сталий детермінований порядок рівних оцінок незалежно від мови клієнта.
      const x = String(a.name).toLowerCase(), y = String(b.name).toLowerCase();
      const idA = String(a.id), idB = String(b.id);
      return x < y ? -1 : x > y ? 1 : idA < idB ? -1 : idA > idB ? 1 : 0;
    });
  }
  // Розгорнутий API рейтингу повертає сторінки у стандартному порядку. Читаємо повний каталог до сортування для точного загального рейтингу й місця клану поза сторінкою.
  async function fetchClanRankCatalog() {
    const a = identityChanged(), epoch = core.identityEpoch;
    if (!a) throw Error('unauthorized');
    if (core.rankCache.value && core.rankCache.value.account === a &&
        (core.rankCache.value.pending || core.rankCache.value.expires > Date.now())) return core.rankCache.value.promise;
    const entry = { account: a, pending: true, expires: 0 };
    core.rankCache.value = entry;
    entry.promise = (async () => {
      const all = new Map();
      let offset = 0, total = null;
      do {
        const d = await api({action: 'ranking', offset});
        if (identityChanged() !== a || core.identityEpoch !== epoch) throw Error('unauthorized');
        const pageTotal = Number(d?.total);
        if (!Array.isArray(d?.clans) || !Number.isSafeInteger(pageTotal) || pageTotal < 0 ||
            total !== null && pageTotal !== total) throw Error('ranking_changed');
        total = pageTotal;
        if (!d.clans.length && offset < total) throw Error('ranking_incomplete');
        for (const c of d.clans) {
          if (!c || c.id == null || !valid(c) ||
              !['xp', 'members'].every(k => Number.isFinite(Number(c[k])) && Number(c[k]) >= 0) ||
              all.has(String(c.id))) throw Error('ranking_incomplete');
          all.set(String(c.id), c);
        }
        offset += d.clans.length;
        if (offset > total) throw Error('ranking_changed');
      } while (offset < total);
      return { clans: [...all.values()], total };
    })().then(data => {
      entry.expires = Date.now() + 30000;
      return data;
    }).catch(error => {
      if (core.rankCache.value === entry) core.rankCache.value = null;
      throw error;
    }).finally(() => { entry.pending = false; });
    return entry.promise;
  }
  // Кеш рейтингу кланів готується на старті, категорія читає його без повторного запиту.
  window.preloadClanLeaderboard = fetchClanRankCatalog;
  async function ranking(root, sort = 'level', offset = 0) {
    if (!Object.hasOwn(clanRankCriteria, sort)) sort = 'level';
    const current = beginRequest(root);
    root.replaceChildren();
    const stopPending = pendingState(root, current);
    try {
      if (navigator.onLine === false) throw Error('offline');
      const [d, mine] = await Promise.all([fetchClanRankCatalog(), refreshOwn()]);
      stopPending();
      if (!current()) return;
      root.replaceChildren();
      const clans = sortClanRanking(d.clans, sort);
      const myId = mine?.clan?.id;
      const myRank = myId == null ? -1 : clans.findIndex(c => String(c.id) === String(myId));

      if (!clans.length) {
        state(root, tr("NO CLANS YET", "ПОКИ НЕМАЄ КЛАНІВ"), '', {icon: 'navClan'});
        return;
      }
      // Рейтинг лише для читання оформлено так само, як таблицю рейтингу гравців.
      offset = Math.max(0, Math.min(offset, Math.floor((clans.length - 1) / CLAN_RANK_PAGE) * CLAN_RANK_PAGE));
      const t = clanCatalogTable();
      t.classList.add('leaderboardTable', 'clanRankingTable');
      const sortedColumn = {level: 2, members: 3, xp: 4}[sort];
      const selected = t.tHead.rows[0].cells[sortedColumn];
      selected.classList.add('sorted');
      selected.setAttribute('aria-sort', 'descending');
      const b = t.createTBody();
      for (const [i, c] of clans.slice(offset, offset + CLAN_RANK_PAGE).entries()) {
        const place = offset + i + 1, r = clanCatalogRow(b, c, place);
        r.cells[0].classList.add('rankPlace', 'rankPlace' + (place <= 3 ? place : 'Other'));
        r.cells[sortedColumn].classList.add('sorted');
        if (offset + i === myRank) r.classList.add('leaderboardSelf');
      }
      const wrap = el('div', 'leaderboardTableWrap');
      wrap.append(t);
      root.append(wrap);
      clanCatalogPages(root, offset, d.total, next => ranking(root, sort, next));
    } catch (e) {
      stopPending();
      if (!current()) return;
      root.replaceChildren();
      state(root, errorText(e), '', {kind: navigator.onLine === false ? 'offline' : 'error', icon: 'warning'},
        btn(tr("RETRY", "ПОВТОРИТИ"), () => ranking(root, sort, offset), 'mainMenuSecondary'));
    }
  }

  window.clanRankingView = Object.freeze({ account, ranking, state, cancelRequest });
})();

// Інтерфейс рейтингу кланів завантажується лише при відкритті рейтингу.
(() => {
  const { account, ranking, state, cancelRequest } = window.clanRankingView;
  const tr = (en, uk) => gameText(en, uk);
  const el = (tag, cls = '', text = '') => {
    const node = document.createElement(tag);
    node.className = cls;
    node.textContent = text;
    return node;
  };
  window.installClanRanking = () => {
    const root = document.getElementById('page-leaderboard');
    if (!root || !account() || root.querySelector('.clanRankToolbar')) return;
    const players = el('div', 'clanPlayersRanking');
    const clans = el('div', 'clanBody clanRankingContent');
    players.append(...root.children);
    const toolbar = el('div', 'clanRankToolbar menuSectionToolbar');
    const category = el('div', 'clanRankCategory menuToolbarFilter');
    const dropdown = el('select', 'clanRankSelect');
    const playerOption = el('option', '', tr("PLAYERS", "ГРАВЦІ"));
    playerOption.value = 'players';
    const clanOption = el('option', '', tr("CLANS", "КЛАНИ"));
    clanOption.value = 'clans';
    dropdown.append(playerOption, clanOption);
    dropdown.setAttribute('aria-label', tr("RANKING CATEGORY", "КАТЕГОРІЯ РЕЙТИНГУ"));
    category.append(dropdown);
    const head = players.querySelector('.leaderboardHead');
    const own = head?.querySelector('.leaderboardOwn');
    const meta = players.querySelector('.leaderboardMeta');
    if (meta) toolbar.append(meta);
    if (own) toolbar.append(own);
    toolbar.append(category);
    head?.remove();
    const filterRow = players.querySelector('.leaderboardFilterRow');
    if (filterRow) { filterRow.classList.add('menuToolbarFilter'); toolbar.append(filterRow); }
    const clanFilterRow = el('div', 'leaderboardFilterRow clanRankFilterRow menuToolbarFilter');
    const clanSort = el('select', 'clanRankSort');
    const criteria = [
      ['level', "BY LEVEL", "ЗА РІВНЕМ"],
      ['members', "BY MEMBERS", "ЗА УЧАСНИКАМИ"],
      ['xp', "BY EXPERIENCE", "ЗА ДОСВІДОМ"]
    ];
    const clanOptions = criteria.map(([value, en, uk]) => {
      const option = el('option', '', tr(en, uk));
      option.value = value;
      clanSort.append(option);
      return option;
    });
    clanSort.setAttribute('aria-label', tr("SORT CLANS BY", "СОРТУВАТИ КЛАНИ ЗА"));
    clanSort.value = 'level';
    clanFilterRow.append(clanSort);
    toolbar.append(clanFilterRow);
    root.append(toolbar, players, clans);
    window.menuStyledSelect?.(dropdown);
    window.menuStyledSelect?.(clanSort);
    clanSort.addEventListener('change', () => {
      if (selected && account()) void ranking(clans, clanSort.value);
    });
    let selected = false, lastRenderKey = '';
    dropdown.addEventListener('change', () => {
      const isClan = dropdown.value === 'clans';
      if (selected === isClan) return;
      select(isClan);
      if (!isClan) prior(true);
      if (!isClan) window.menuUiMotion?.enterMenuContent(players, 'leaderboard');
    });
    function select(isClan) {
      if (selected !== isClan) {
        players.scrollTop = players.scrollLeft = clans.scrollTop = clans.scrollLeft = 0;
        if (isClan) {
          clanSort.value = 'level';
          clanSort.dispatchEvent(new Event('game-dropdown-sync'));
        }
      }
      selected = isClan;
      players.hidden = isClan;
      clans.hidden = !isClan;
      clanFilterRow.hidden = !isClan;
      toolbar.classList.toggle('isClan', isClan);
      if (!isClan) {
        cancelRequest(clans);
        clans.replaceChildren();
      } else {
        lastRenderKey = gameLanguage + '|' + account();
        if (account()) void ranking(clans, clanSort.value).then(() => {
          if (selected && !clans.hidden) window.menuUiMotion?.enterMenuContent(clans, 'leaderboard');
        });
        else {
          clans.replaceChildren();
          state(clans, tr("SIGN IN FIRST", "УВІЙДІТЬ В АКАУНТ"));
        }
      }
    }
    for (const event of ['offline', 'online']) window.addEventListener(event, () => {
      if (selected && account() && !root.closest('[hidden]')) void ranking(clans, clanSort.value);
    });
    select(false);
    const prior = window.paintLeaderboard;
    window.paintLeaderboard = entering => {
      dropdown.setAttribute('aria-label', tr("RANKING CATEGORY", "КАТЕГОРІЯ РЕЙТИНГУ"));
      playerOption.textContent = tr("PLAYERS", "ГРАВЦІ");
      clanOption.textContent = tr("CLANS", "КЛАНИ");
      dropdown.dispatchEvent(new Event('game-dropdown-sync'));
      clanSort.setAttribute('aria-label', tr("SORT CLANS BY", "СОРТУВАТИ КЛАНИ ЗА"));
      for (const [i, [, en, uk]] of criteria.entries()) clanOptions[i].textContent = tr(en, uk);
      clanSort.dispatchEvent(new Event('game-dropdown-sync'));
      if (entering) {
        dropdown.value = 'players';
        select(false);
        dropdown.dispatchEvent(new Event('game-dropdown-sync'));
      }
      if (!selected) prior(entering);
      else {
        // paintLeaderboard викликається також на кожне фонове оновлення меню.
        const key = gameLanguage + '|' + account();
        if (key !== lastRenderKey) {
          lastRenderKey = key;
          if (account()) void ranking(clans, clanSort.value);
          else { cancelRequest(clans); clans.replaceChildren(); state(clans, tr("SIGN IN FIRST", "УВІЙДІТЬ В АКАУНТ")); }
        }
      }
    };
  };
})();
