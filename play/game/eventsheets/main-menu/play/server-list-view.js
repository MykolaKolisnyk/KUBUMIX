// Відображення списку серверів та стану мережевих налаштувань.

'use strict';

function createServerListView(serverContext) {
  const renderServers = function () {
      let root = $('servers'),
        scroll = root.scrollTop,
        focused = root.contains(document.activeElement) ? document.activeElement.dataset.serverId : null;
      const now = Date.now();
      let shown = visibleServers(servers.filter((r) => r.players >= 0 && now - (r.seen || 0) < serverContext.TTL)).sort(
        (a, b) =>
          a.mode - b.mode ||
          (a.number || 0) - (b.number || 0) ||
          a.id.localeCompare(b.id)
      );
      if (!shown.some((r) => r.id === chosen))
        chosen = shown.find((r) => serverRules.joinable(r))?.id || null;
      const key = JSON.stringify([
        chosen,
        typeof gameLanguage === 'undefined' ? '' : gameLanguage,
        shown.map((r) => [
          r.id,
          r.name,
          mapDefs[r.map].name,
          modes[r.mode].name,
          r.players,
          r.capacity,
          r.status,
          serverRules.joinable(r),
          now - r.seen > 20000 ? Math.floor((now - r.seen) / 1000) : 0
        ])
      ]);
      if (
        shown.length &&
        key === serverContext.serverRenderCacheKey &&
        root.children.length === shown.length &&
        root.firstElementChild?.dataset.serverId === shown[0].id
      ) {
        syncFooter();
        return;
      }
      serverContext.serverRenderCacheKey = shown.length ? key : null;
      root.replaceChildren();
      for (let r of shown) {
        let b = document.createElement('button');
        b.className = 'server-row legacyServerListRow' + (chosen === r.id ? ' active' : '');
        b.dataset.serverId = r.id;
        b.dataset.serverState = r.players === null ? 'unknown' : r.players === 0 ? 'empty' : 'active';
        b.disabled = !serverRules.joinable(r);
        let name = uiElement('span', 'ui-multiplayerServers-name-span');
        let strong = uiElement('strong', 'ui-multiplayerServers-strong');
        strong.textContent = getServerDisplayName(r);
        let desc = uiElement('small', 'ui-multiplayerServers-desc-small');
        desc.textContent = getServerMapName(r) + ' — ' + getModeName(r.mode);
        name.append(strong, desc);
        let count = uiElement('b', 'ui-multiplayerServers-count-b');
        count.textContent = r.players === null ? '—/' + r.capacity : r.players + '/' + r.capacity;
        let state = uiElement('small', 'ui-multiplayerServers-state-small');
        state.textContent =
          now - r.seen > 20000
            ? "LAST SEEN " + Math.floor((now - r.seen) / 1000) + "S AGO"
            : r.players === null
                ? "NOT VERIFIED"
                : r.players === 0
                  ? "OPEN MATCH"
                  : r.status === 'finished'
                    ? "COMPLETED"
                    : "IN GAME";
        b.append(name, count, state);
        b.onclick = () => {
          chosen = r.id;
          for (let x of root.querySelectorAll('.server-row')) {
            x.classList.toggle('active', x === b);
            x.setAttribute('aria-pressed', String(x === b));
          }
          syncFooter();
        };
        b.ondblclick = () => {
          if (!b.disabled) requestJoin(r.id);
        };
        b.setAttribute('aria-pressed', String(chosen === r.id));
        root.append(b);
      }
      root.scrollTop = scroll;
      if (focused)
        Array.from(root.children)
          .find((b) => b.dataset.serverId === focused)
          ?.focus({ preventScroll: true });
      if (!shown.length)
        root.textContent = !serverContext.isServerReady()
          ? "CONNECTING TO ONLINE SERVICE…"
          : "NO SERVERS AVAILABLE, RECONNECTING AUTOMATICALLY.";
      syncFooter();
    };

  const syncFooter = function () {
      serverContext.oldSync();
      if (onlineSelected) {
        let r = servers.find((x) => x.id === chosen);
        $('footerStatus').textContent =
          socket?.readyState === 1
            ? "ONLINE, " + servers.reduce((a, r) => a + (r.players || 0), 0) + " CONFIRMED"
            : "ONLINE, DISCONNECTED";
        $('start').textContent = "JOIN MATCH";
        $('start').disabled = serverContext.joining || serverContext.isServerRetryActive || !r || r.players == null || !serverRules.joinable(r) || !serverContext.isServerReady();
      }
    };
  return { renderServers, syncFooter };
}
