// Каталог офіційних серверів і карт, режими, деталі та підключення.

'use strict';

function createServerBrowserView(mainMenuContext) {
  function mapListRow(mode, map, onClick, selected, count = null, number = null) {
    const b = mainMenuContext.btn('', onClick, 'mainMenuRow');
    b.classList.toggle('selected', selected);
    b.setAttribute('aria-pressed', String(selected));
    const txt = mainMenuContext.el('span', 'mainMenuRowtext');
    if (number !== null)
      txt.append(mainMenuContext.el('span', 'mainMenuServerno', `${mainMenuContext.names[mode] ? mainMenuContext.tr(...mainMenuContext.names[mode]) : ''} #${number}`));
    txt.append(mainMenuContext.el('strong', 'mainMenuRowMapName', getMapName(map)));
    b.append(mainMenuContext.icon(mode), txt);
    if (count !== null) b.append(mainMenuContext.el('span', 'mainMenuCount', count));
    return b;
  }

  function assignServerNumbers(valid) {
    const ids = new Set(valid.map((r) => r.id));
    for (const id of mainMenuContext.serverDisplayNumbers.keys()) if (!ids.has(id)) mainMenuContext.serverDisplayNumbers.delete(id);
    const used = new Map();
    const group = (r) => {
      if (!used.has(r.map)) used.set(r.map, new Set());
      return used.get(r.map);
    };
    for (const r of valid)
      if (Number.isInteger(r.number) && r.number > 0) {
        group(r).add(r.number);
        mainMenuContext.serverDisplayNumbers.set(r.id, { map: r.map, n: r.number });
      }
    for (const r of valid
      .filter((r) => !(Number.isInteger(r.number) && r.number > 0))
      .sort((a, b) => a.id.localeCompare(b.id))) {
      const set = group(r),
        old = mainMenuContext.serverDisplayNumbers.get(r.id);
      let n = old?.map === r.map && !set.has(old.n) ? old.n : 1;
      while (set.has(n)) n++;
      set.add(n);
      mainMenuContext.serverDisplayNumbers.set(r.id, { map: r.map, n });
    }
  }

  function serverRow(r, recommended = false) {
    const b = mainMenuContext.mapListRow(
      r.mode,
      r.map,
      () => {
        const now = performance.now();
        if (
          servers.some((x) => x.id === r.id && serverRules.joinable(x)) &&
          chosen === r.id &&
          mainMenuContext.lastServerClick.id === r.id &&
          now - mainMenuContext.lastServerClick.at < 400
        ) {
          mainMenuContext.lastServerClick = { id: null, at: 0 };
          requestJoin(r.id);
          return;
        }
        mainMenuContext.lastServerClick = { id: r.id, at: now };
        chosen = r.id;
        renderServers();
        mainMenuContext.paint();
      },
      chosen === r.id,
      `${r.players}/${r.capacity}`,
      mainMenuContext.getServerDisplayNumber(r)
    );
    b.dataset.serverRowId = r.id;

    b.classList.add('onlineServerRow');
    b.classList.toggle('fullServer', r.players >= r.capacity);
    b.classList.toggle('survivalRunning', serverRules.survivalRunning(r));
    b.disabled = false;
    b.title = [
      getServerDisplayName(r),
      getMapName(r.map),
      mainMenuContext.names[r.mode] ? mainMenuContext.tr(...mainMenuContext.names[r.mode]) : '',
      `${r.players}/${r.capacity}`
    ]
      .filter(Boolean)
      .join(', ');
    if (serverRules.survivalRunning(r)) {
      b.querySelector('.mainMenuServerno').append(', ' + mainMenuContext.tr("BATTLE IN PROGRESS", "БІЙ ТРИВАЄ"));
      b.querySelector('.mainMenuCount').title = mainMenuContext.tr(
        "WAIT FOR THE NEXT SURVIVAL BATTLE",
        "ОЧІКУЙТЕ НАСТУПНОГО БОЮ"
      );
    }
    if (r.status === 'finished')
      b.querySelector('.mainMenuCount').title = mainMenuContext.tr("NEXT BATTLE STARTING SOON", "СКОРО НАСТУПНИЙ БІЙ");
    return b;
  }

  // Незмінні рядки зберігають свій DOM, а вибір не перебудовує список.
  const serverRowKeys = new WeakMap();
  function serverRowKey(r) {
    return JSON.stringify([gameLanguage, r.id, r.name, r.mode, r.map, r.players, r.capacity,
      r.status, serverRules.survivalRunning(r), mainMenuContext.getServerDisplayNumber(r)]);
  }
  function syncServerRows(visible, candidate) {
    const list = mainMenuContext.list;
    const existing = new Map([...list.children].map(row => [row.dataset.serverRowId, row]));
    const ids = new Set(visible.map(r => r.id));
    for (const row of [...list.children]) {
      if (!ids.has(row.dataset.serverRowId)) row.remove();
    }
    for (const [index, r] of visible.entries()) {
      const key = serverRowKey(r);
      let row = existing.get(r.id);
      if (!row || serverRowKeys.get(row) !== key) {
        const replacement = mainMenuContext.serverRow(r, candidate?.id === r.id && r.players > 0);
        serverRowKeys.set(replacement, key);
        if (row?.parentNode === list) row.replaceWith(replacement);
        row = replacement;
      }
      row.classList.toggle('selected', chosen === r.id);
      row.setAttribute('aria-pressed', String(chosen === r.id));
      const at = list.children[index];
      if (at !== row) list.insertBefore(row, at || null);
    }
  }

  function showRotation(mode, map, count = 0) {
    const sequence = (mapsByGameMode[mode] || []).filter(
        (id) => id === map || serverRules.mapCapacity(mapSize(id)) >= count
      ),
      start = sequence.indexOf(map),
      ordered = [...sequence.slice(start), ...sequence.slice(0, start)];
    modal(
      mainMenuContext.tr("MAP ROTATION", "РОТАЦІЯ КАРТ"),
      '',
      [[mainMenuContext.tr("CLOSE", "ЗАКРИТИ"), closeModal, false]],
      ''
    );
    const list = mainMenuContext.el('ol', 'rotationMapList');
    for (const [i, id] of ordered.entries()) {
      const row = mainMenuContext.el('li', 'rotationMapRow' + (i === 0 ? ' current' : i === 1 ? ' next' : ''));
      const position = mainMenuContext.el('span', 'rotationMapPosition', String(i + 1).padStart(2, '0'));
      position.setAttribute('aria-hidden', 'true');
      const img = mainMenuContext.el('img', 'ui-mainMenu-showRotation-img');
      img.src = mapPreviewAsset(id, mode);
      img.alt = '';
      img.loading = 'lazy';
      img.width = 108;
      img.height = 61;
      const label = mainMenuContext.el('div', 'mainMenuRotationLabel');
      label.append(mainMenuContext.el('strong', 'mainMenuRotationMapName', getMapName(id)));
      if (i < 2) label.append(
        mainMenuContext.el(
          'small',
          'mainMenuRotationStatus',
          i === 0
            ? mainMenuContext.tr("CURRENT MAP", "ПОТОЧНА КАРТА")
            : mainMenuContext.tr("NEXT MAP", "НАСТУПНА КАРТА")
        )
      );
      row.append(position, img, label);
      list.append(row);
    }
    $('modalBody').append(list);
  }

  function filterButton(text, k, active, fn) {
    let b = mainMenuContext.btn('', fn, 'mainMenuFilter' + (active ? ' active' : ''));
    if (k !== null) b.append(mainMenuContext.icon(k));
    b.append(mainMenuContext.el('span', 'mainMenuFilterLabel', text));
    b.setAttribute('aria-pressed', String(active));
    b.dataset.modeFilter = String(k);
    return b;
  }



  // Один рухомий акцент у контейнері; координати у логічних CSS-пікселях,
  // тому при масштабуванні браузера не множимо їх повторно на DPR/zoom.
  let modeHighlightObserver = null, highlightedMode = null, highlightGeometry = '', highlightFrame = 0;
  function syncModeHighlight(animate = false) {
    const panel = mainMenuContext.filters, active = panel.querySelector('.mainMenuFilter.active');
    if (!active || !active.offsetWidth || !active.offsetHeight) {
      panel.removeAttribute('data-mode-highlight');
      highlightedMode = null;
      highlightGeometry = '';
      return;
    }
    // Зберігаємо дробову геометрію, щоб підкладка доходила точно до межі колонки.
    const rect = active.getBoundingClientRect(), outer = panel.getBoundingClientRect();
    const width = parseFloat(getComputedStyle(active).width);
    const scale = width > 0 && rect.width > 0 ? rect.width / width : 1;
    const geometry = [
      (rect.left - outer.left) / scale + panel.scrollLeft - panel.clientLeft,
      (rect.top - outer.top) / scale + panel.scrollTop - panel.clientTop,
      rect.width / scale, rect.height / scale
    ].map(value => Number(value.toFixed(3)));
    const key = geometry.join(':');
    if (key === highlightGeometry && panel.dataset.modeHighlight) {
      highlightedMode = active.dataset.modeFilter;
      return;
    }
    const slide = animate && highlightedMode !== null && highlightedMode !== active.dataset.modeFilter &&
      !!panel.dataset.modeHighlight;
    panel.dataset.modeHighlight = slide ? 'slide' : 'ready';
    for (const [i, name] of ['x', 'y', 'width', 'height'].entries())
      panel.style.setProperty('--mode-highlight-' + name, geometry[i] + 'px');
    highlightGeometry = key;
    highlightedMode = active.dataset.modeFilter;
  }
  function observeModeHighlight() {
    syncModeHighlight(true);
    if (typeof ResizeObserver !== 'function') return;
    modeHighlightObserver ||= new ResizeObserver(() => {
      if (highlightFrame) return;
      highlightFrame = requestAnimationFrame(() => { highlightFrame = 0; syncModeHighlight(); });
    });
    modeHighlightObserver.disconnect();
    modeHighlightObserver.observe(mainMenuContext.filters);
    for (const child of mainMenuContext.filters.children) modeHighlightObserver.observe(child);
  }
  function serverDirectoryReady(net) {
    return !net.browserOffline && net.connected && net.directory === 'ready';
  }

  function paintPlay() {
    const serverBrowserNetworkState = window.networkSettings?.() || {};
    // Зберігаємо останній видимий список і деталі під повноекранним індикатором.
    if (onlineSelected && serverBrowserNetworkState.joining) return;
    const { relayPing: ignoredRelayPing, ...serverBrowserStableNetworkState } = serverBrowserNetworkState;
    const valid =
      onlineSelected && mainMenuContext.serverDirectoryReady(serverBrowserNetworkState) && !serverBrowserNetworkState.joining && serverBrowserNetworkState.refresh !== 'busy'
        ? servers.filter(
            (r) =>
              r.official === true &&
              Number.isInteger(r.players) &&
              r.players >= 0 &&
              serverRules.fresh(r)
          )
        : [];
    if (onlineSelected) mainMenuContext.assignServerNumbers(valid);
    const candidate =
      onlineSelected && mainMenuContext.serverDirectoryReady(serverBrowserNetworkState) && !serverBrowserNetworkState.joining ? menuPlus.quickServer(valid) : null;
    let sig = JSON.stringify([
      gameLanguage,
      onlineSelected,
      mainMenuContext.filter,
      modeIndex,
      mapIndex,
      chosen,
      $('start').disabled,
      $('netStatus').textContent,
      serverBrowserStableNetworkState,
      candidate?.id,
      valid.map((r) => [
        r.id,
        r.name,
        r.mode,
        r.map,
        r.players,
        r.capacity,
        r.scoreLimit,
        r.duration,
        r.waveLimit,
        r.status,
        r.relayConfirmed,
        r.official,
        r.nextMap,
        r.rotationLength,

        mainMenuContext.getServerDisplayNumber(r)
      ])
    ]);
    if (sig === mainMenuContext.lastPaint) {
      return;
    }
    mainMenuContext.lastPaint = sig;
    let scroll = mainMenuContext.list.scrollTop;
    let active = document.activeElement,
      focusedServer = active?.dataset.serverRowId,
      focusedModeFilter = active?.dataset.modeFilter;

    const oldFilterTop = mainMenuContext.filters.scrollTop;
    const controlsKey = JSON.stringify([
      gameLanguage,
      onlineSelected,
      mainMenuContext.filter
    ]);
    const controlsChanged = controlsKey !== mainMenuContext.serverControlsRenderKey;
    if (controlsChanged) {
      mainMenuContext.serverControlsRenderKey = controlsKey;
      mainMenuContext.filters.replaceChildren(
        mainMenuContext.el('h3', 'mainMenuFilterHeading', mainMenuContext.tr("GAME MODES", "РЕЖИМИ ГРИ")),
        mainMenuContext.filterButton(mainMenuContext.tr("ALL MODES", "УСІ РЕЖИМИ"), 'all', mainMenuContext.filter === -1, () => {
          if (mainMenuContext.filter === -1) return;
          mainMenuContext.list.scrollTop = 0;
          mainMenuContext.filter = -1;
          mainMenuContext.lastPaint = '';
          mainMenuContext.paint();
          window.menuUiMotion?.enterPlayRows(mainMenuContext.list);
        })
      );
      for (const i of [1, 0, 5, 3, 2])
        mainMenuContext.filters.append(
          mainMenuContext.filterButton(mainMenuContext.tr(...mainMenuContext.names[i]), i, mainMenuContext.filter === i, () => {
            if (mainMenuContext.filter === i) return;
            mainMenuContext.list.scrollTop = 0;
            mainMenuContext.filter = i;
            mainMenuContext.lastPaint = '';
            mainMenuContext.paint();
            // Плавна поява списку серверів при зміні режиму.
            window.menuUiMotion?.enterPlayRows(mainMenuContext.list);
          })
        );
    }
    // Фіксований порядок каталогу; жодних персональних критеріїв або пошуку.
    const visible = onlineSelected
      ? valid.filter(r => mainMenuContext.filter === -1 || r.mode === mainMenuContext.filter)
          .sort((a, b) => a.mode - b.mode || mainMenuContext.getServerDisplayNumber(a) - mainMenuContext.getServerDisplayNumber(b) || a.id.localeCompare(b.id))
      : [];
    if (onlineSelected && !visible.some((r) => r.id === chosen)) chosen = visible[0]?.id ?? null;
    const rowsKey = JSON.stringify([
      controlsKey,
      onlineSelected
        ? visible.map((r) => [
            r.id,
            r.name,
            r.mode,
            r.map,
            r.players,
            r.capacity,
            r.status,
            r.official,
            r.relayConfirmed,
            serverRules.joinable(r),

            mainMenuContext.getServerDisplayNumber(r)
          ])
        : [],
      chosen,
      modeIndex,
      mapIndex,
      visible.length
        ? null
        : [serverBrowserNetworkState.browserOffline ? 'offline' : serverBrowserNetworkState.phase === 'version' ? 'version' :
            mainMenuContext.serverLoading(serverBrowserNetworkState) ? (serverBrowserNetworkState.connected ? 'loading' : 'connecting') :
            serverBrowserNetworkState.directory === 'error' && serverBrowserNetworkState.connected ? 'directory-error' : !serverBrowserNetworkState.connected ? 'unavailable' : 'empty']
    ]);
    mainMenuContext.list.setAttribute('aria-busy', String(onlineSelected && mainMenuContext.serverLoading(serverBrowserNetworkState)));
    if (rowsKey !== mainMenuContext.serverRowsRenderKey) {
      mainMenuContext.serverRowsRenderKey = rowsKey;
      const anchor = !controlsChanged && window.gameUiScroll?.captureAnchor(mainMenuContext.list,
        [...mainMenuContext.list.children].filter(row => row.dataset.serverRowId !== undefined));
      if (onlineSelected && visible.length) syncServerRows(visible, candidate);
      else {
        mainMenuContext.list.replaceChildren();
        if (onlineSelected) {
          const reset = () => {

              mainMenuContext.filter = -1;

              mainMenuContext.list.scrollTop = 0;
              mainMenuContext.lastPaint = '';
              mainMenuContext.paint();
            },
            retry = () => window.refreshBattleRules?.(),
            opts = { icon: false, action: retry, actionLabel: mainMenuContext.tr("RETRY", "СПРОБУВАТИ ЩЕ РАЗ") };
          let box;
          const loading = mainMenuContext.serverLoading(serverBrowserNetworkState);
          if (loading)
            box = window.uiState(
              'loading',
              serverBrowserNetworkState.connected
                ? mainMenuContext.tr("LOADING SERVERS", "ЗАВАНТАЖЕННЯ СЕРВЕРІВ")
                : mainMenuContext.tr("CONNECTING TO SERVERS", "ПІДКЛЮЧЕННЯ ДО СЕРВЕРІВ"),
              '',
              { brand: true }
            );
          else if (!serverBrowserNetworkState.browserOffline && serverBrowserNetworkState.phase === 'version')
            box = window.uiState(
              'warning',
              mainMenuContext.tr("UPDATE REQUIRED", "ПОТРІБНЕ ОНОВЛЕННЯ"),
              mainMenuContext.tr("RELOAD THE GAME TO USE THE CURRENT VERSION", "ПЕРЕЗАВАНТАЖТЕ ГРУ ДЛЯ ОТРИМАННЯ АКТУАЛЬНОЇ ВЕРСІЇ"),
              opts
            );
          else if (!serverBrowserNetworkState.browserOffline && serverBrowserNetworkState.connected && serverBrowserNetworkState.directory === 'error')
            box = window.uiState(
              'warning',
              mainMenuContext.tr("SERVER LIST DID NOT RESPOND", "СПИСОК СЕРВЕРІВ НЕ ВІДПОВІДАЄ"),
              mainMenuContext.tr(
                "CONNECTION IS ACTIVE. RETRYING THE LIST AUTOMATICALLY",
                "З’ЄДНАННЯ АКТИВНЕ. ГРА АВТОМАТИЧНО ПОВТОРИТЬ ЗАПИТ СПИСКУ"
              ),
              opts
            );
          else if (serverBrowserNetworkState.browserOffline)
            box = window.uiState(
              'offline',
              mainMenuContext.tr("NO INTERNET CONNECTION", "НЕМАЄ ІНТЕРНЕТ-З’ЄДНАННЯ"),
              mainMenuContext.tr("THE GAME WILL RECONNECT WHEN YOU ARE BACK ONLINE", "ГРА ВІДНОВИТЬ ПІДКЛЮЧЕННЯ, КОЛИ З’ЯВИТЬСЯ ІНТЕРНЕТ"),
              opts
            );
          else if (serverBrowserNetworkState.phase === 'retrying' || !serverBrowserNetworkState.connected)
            box = window.uiState(
              'offline',
              mainMenuContext.tr("SERVER CONNECTION UNAVAILABLE", "З’ЄДНАННЯ ІЗ СЕРВЕРАМИ НЕДОСТУПНЕ"),
              mainMenuContext.tr("THE GAME WILL RECONNECT AUTOMATICALLY", "ГРА АВТОМАТИЧНО ПОВТОРИТЬ ПІДКЛЮЧЕННЯ"),
              opts
            );
          else if (mainMenuContext.filter !== -1)
            box = window.uiState(
              'empty',
              mainMenuContext.tr("NO SERVERS FOR THIS MODE", "НЕМАЄ СЕРВЕРІВ ДЛЯ ЦЬОГО РЕЖИМУ"),
              '',
              { icon: false, action: reset, actionLabel: mainMenuContext.tr("SHOW ALL MODES", "ПОКАЗАТИ ВСІ РЕЖИМИ") }
            );
          else
            box = window.uiState(
              'empty',
              mainMenuContext.tr("NO PUBLIC SERVERS AVAILABLE", "НЕМАЄ ДОСТУПНИХ ПУБЛІЧНИХ СЕРВЕРІВ"),
              mainMenuContext.tr("THE LIST UPDATES AUTOMATICALLY", "СПИСОК ОНОВЛЮЄТЬСЯ АВТОМАТИЧНО"),
              opts
            );
          box.classList.add('uiStateCompact');
          mainMenuContext.list.append(box);
        }
      }
      mainMenuContext.list.scrollTop = scroll;
      if (anchor) {
        const row = [...mainMenuContext.list.children].find(b => b.dataset.serverRowId === anchor.node.dataset.serverRowId);
        if (row) window.gameUiScroll.restoreAnchor(mainMenuContext.list, anchor, row);
      }
      window.menuUiMotion?.revealReadyPlayRows(mainMenuContext.list);
      if (focusedServer && document.activeElement !== active)
        Array.from(mainMenuContext.list.children)
          .find((b) => b.dataset.serverRowId === focusedServer)
          ?.focus({ preventScroll: true });
    }
    const selected = onlineSelected ? visible.find((r) => r.id === chosen) : null;
    const detailsKey = JSON.stringify([
      gameLanguage,
      onlineSelected,
      modeIndex,
      mapIndex,
      selected && [
        selected.id,
        selected.name,
        selected.mode,
        selected.map,
        selected.players,
        selected.capacity,
        selected.official,
        selected.nextMap,
        selected.rotationLength,
        selected.scoreLimit,
        selected.waveLimit,
        selected.status,

        serverRules.joinable(selected)
      ],
      serverBrowserNetworkState.joining
    ]);
    if (detailsKey !== mainMenuContext.serverDetailsRenderKey) {
      mainMenuContext.serverDetailsRenderKey = detailsKey;
      const oldDetailScroll = mainMenuContext.details.querySelector('.mainMenuDetailScroll');
      const oldDetailTop = oldDetailScroll?.scrollTop || 0,
        oldDetailKey = mainMenuContext.details.dataset.detailKey;
      // Однаковий сервер: оновлення кількості гравців не скидає фокус дії.
      const detailFocusSelectors = ['.serverDetailRotationButton', '.mainMenuActions .mainMenuPrimary', '.quickBattleButton'];
      const focusedDetail = detailFocusSelectors.find(selector => mainMenuContext.details.querySelector(selector) === active);
      const returnTarget = window.gameModalLifecycle?.returnTarget();
      const detailReturn = detailFocusSelectors.find(selector => returnTarget && mainMenuContext.details.querySelector(selector) === returnTarget);
      mainMenuContext.details.replaceChildren();
      let mi = selected?.map, mode = selected?.mode;
      if (mi != null && mapDefs[mi]) {
        mainMenuContext.details.append(renderServerDetails(mainMenuContext, { selected, mi, mode }));
      } else if (!onlineSelected || !serverBrowserNetworkState.joining)
        mainMenuContext.details.append(
          window.uiState(
            'select',
            mainMenuContext.tr("NO SERVER SELECTED", "СЕРВЕР НЕ ВИБРАНО"),
            mainMenuContext.tr("SELECT A SERVER TO VIEW DETAILS", "ВИБЕРІТЬ СЕРВЕР, ЩОБ ПОБАЧИТИ ДЕТАЛІ"),
            { icon: 'servers', compact: true }
          )
        );
      let actions = mainMenuContext.el('div', 'mainMenuActions');
      mainMenuContext.details.append(actions);
      if (onlineSelected) {
        let join = mainMenuContext.textButton(
          mainMenuContext.tr("CONNECT", "ПІДКЛЮЧИТИСЯ"),
          () => {
            if (selected && serverRules.joinable(selected)) requestJoin(selected.id);
          },
          'mainMenuPrimary'
        );
        const quick = mainMenuContext.textButton(
          mainMenuContext.tr("QUICK PLAY", "ШВИДКИЙ БІЙ"),
          () => {
            const live = window.networkSettings?.();
            if (!live?.connected || live.directory !== 'ready' || live.joining) return;
            const r = menuPlus.quickServer(servers);
            if (!r) {
              status(
                mainMenuContext.tr(
                  "NO AVAILABLE PUBLIC SERVERS. REFRESH THE LIST",
                  "НЕМАЄ ДОСТУПНИХ ПУБЛІЧНИХ СЕРВЕРІВ. ОНОВІТЬ СПИСОК"
                )
              );
              mainMenuContext.lastPaint = '';
              mainMenuContext.paint();
              return;
            }
            chosen = r.id;
            unlockAudio();
            requestJoin(r.id);
          },
          'mainMenuSecondary quickBattleButton'
        );
        actions.append(join, quick);
      }
      const detailKey = 'room:' + String(selected?.id ?? '');
      const detailScroll = mainMenuContext.el('div', 'mainMenuDetailScroll');
      for (const child of [...mainMenuContext.details.children]) if (child !== actions) detailScroll.append(child);
      mainMenuContext.details.prepend(detailScroll);
      mainMenuContext.details.dataset.detailKey = detailKey;
      if (detailKey === oldDetailKey) {
        detailScroll.scrollTop = oldDetailTop;
        if (focusedDetail) mainMenuContext.details.querySelector(focusedDetail)?.focus({preventScroll: true});
        if (detailReturn) {
          const replacement = mainMenuContext.details.querySelector(detailReturn);
          if (replacement) window.gameModalLifecycle?.replaceReturnTarget(returnTarget, replacement);
        }
      }
    }
    // Доступність дій змінюється без заміни кнопок і прев'ю карти.
    if (onlineSelected) {
      const actions = mainMenuContext.details.querySelector('.mainMenuActions');
      if (actions?.children.length === 2) {
        const [join, quick] = actions.children;
        join.disabled = !!serverBrowserNetworkState.joining || !serverRules.joinable(selected) || $('start').disabled;
        quick.disabled = !candidate;
        quick.setAttribute(
          'aria-label',
          candidate
            ? mainMenuContext.tr("QUICK PLAY: ", "ШВИДКИЙ БІЙ: ") +
                getMapName(candidate.map) +
                ', ' +
                candidate.players +
                '/' +
                candidate.capacity
            : mainMenuContext.tr("QUICK PLAY UNAVAILABLE", "ШВИДКИЙ БІЙ НЕДОСТУПНИЙ")
        );
      }
    }
    mainMenuContext.filters.scrollTop = oldFilterTop;
    if (controlsChanged) {
      observeModeHighlight();
      if (focusedModeFilter !== undefined)
        [...mainMenuContext.filters.querySelectorAll('.mainMenuFilter')]
          .find(b => b.dataset.modeFilter === focusedModeFilter)?.focus({ preventScroll: true });
    }
  }
  return { mapListRow, assignServerNumbers, serverRow, showRotation, filterButton, serverDirectoryReady, paintPlay };
}
