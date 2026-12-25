// Кланова ідентичність та кеш стану гравця
'use strict';
(() => {
  const emblems = ['wolf', 'eagle', 'bear', 'fox', 'skull', 'lightning', 'mountain', 'fortress', 'dragon', 'eye', 'helmet', 'shovels'];
  const tr = (en, uk) => gameText(en, uk);
  const el = (tag, cls = '', text = '') => {
    const n = document.createElement(tag);
    n.className = cls;
    n.textContent = text;
    return n;
  };
  const btn = (text, action, cls = '') => {
    const b = el('button', cls, text);
    b.type = 'button';
    b.onclick = action;
    return b;
  };
  const api = data => navigator.onLine === false ? Promise.reject(Error('offline')) : window.accountService.clans(data);
  let own = null, who = '', refreshAt = 0, refreshPromise = null, ownKnown = false;
  const requests = new WeakMap();
  const rankCache = { value: null };
  let identityEpoch = 0;
  const account = () => String(window.accountService?.signedIn && !window.accountService.isGuest ? window.accountService.profile?.playerId || '' : '');
  const num = n => Number(n || 0).toLocaleString(gameLanguage);
  const clanThreshold = level => {
    const n = Math.max(0, level - 1);
    return 10000 * n + 2500 * n*(n - 1);
  };
  const clanName = c => c.name + (c.tag ? ' (' + c.tag + ')' : '') + ' [' + c.level + ']';
  const valid = c => c && typeof c.name === 'string' && c.name.length <= 24 && Number.isInteger(c.level) && c.level >= 1 && c.level <= 100;
  const emblemAsset = name => 'game/assets/clans/' + name + '.webp?v=2.0.540-v337';
  const defaultEmblem = emblemAsset('wolf');
  function emblemUrl(e) {
    if (emblems.includes(e)) return emblemAsset(e);
    if (typeof e === 'string' && e.length <= 65536 && /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(e)) return e;
    return defaultEmblem;
  }
  function emblem(c, cls = 'clanEmblem') {
    const n = el('img', cls);
    n.alt = '';
    n.loading = 'eager';
    n.decoding = 'auto';
    n.addEventListener('error', () => {
      const failed = n.getAttribute('src') || '';
      if (failed.startsWith('game/assets/clans/') && !failed.includes('&retry=1')) {
        n.src = failed + '&retry=1';
      } else if (failed !== defaultEmblem + '&retry=1') {
        n.src = defaultEmblem + '&retry=1';
      }
    });
    n.src = emblemUrl(c?.emblem);
    return n;
  }
  let warmedEmblem = '';
  let emblemPreloader = null;
  function warmEmblem(c) {
    if (!valid(c)) return;
    const src = emblemUrl(c.emblem);
    if (src === warmedEmblem) return;
    warmedEmblem = src;
    emblemPreloader = new Image();
    emblemPreloader.src = src;
  }
  function identityChanged() {
    const a = account();
    if (a !== who) {
      who = a;
      own = null;
      ownKnown = false;
      warmedEmblem = '';
      emblemPreloader = null;
      refreshAt = 0;
      refreshPromise = null;
      rankCache.value = null;
      identityEpoch++;
    }
    return a;
  }
  async function refreshOwn(force = false) {
    const a = identityChanged();
    if (!a) return null;
    if (!force && refreshPromise) return refreshPromise;
    if (!force && refreshAt > Date.now()) return own;
    const epoch = identityEpoch;
    const pending = api({action: 'mine'}).then(v => {
      if (identityChanged() !== a || identityEpoch !== epoch) return null;
      if (refreshPromise !== pending) return refreshPromise || own;
      const before = JSON.stringify([own?.clan?.id ?? null, own?.requests ?? [], own?.playerLevel ?? null]);
      own = v;
      // Успішна відповідь, навіть без клану, відрізняється від помилки мережі.
      ownKnown = true;
      warmEmblem(v?.clan);
      refreshAt = Date.now() + 30000;
      const after = JSON.stringify([v?.clan?.id ?? null, v?.requests ?? [], v?.playerLevel ?? null]);
      if (before !== after) document.dispatchEvent(new Event('clan-own-requests-changed'));
      return v;
    }).catch(() => {
      if (identityChanged() !== a || identityEpoch !== epoch) return null;
      if (refreshPromise !== pending) return refreshPromise || own;
      // Коротка затримка повтору за помилки замість визнання невдалих даних актуальними.
      refreshAt = Date.now() + 5000;
      return own;
    }).finally(() => {
      if (refreshPromise === pending) refreshPromise = null;
    });
    refreshPromise = pending;
    return pending;
  }
  function beginRequest(root) {
    const a = identityChanged(), epoch = identityEpoch, ticket = {};
    requests.set(root, ticket);
    return () => root.isConnected && !root.closest('[hidden]') &&
      identityChanged() === a && identityEpoch === epoch && requests.get(root) === ticket;
  }
  function cancelRequest(root) {
    requests.delete(root);
  }
  window.clanForActor = (p, self = false) => {
    identityChanged();
    const c = self || (typeof myId !== 'undefined' && netActive && p?.id === myId) ? own?.clan : window.matchClanFor?.(p);
    return valid(c)?c: null;
  };
  window.clanIdentityKey = (p, self = false) => {
    const c = window.clanForActor(p, self);
    return c?JSON.stringify([c.id, c.name, c.tag, c.level, c.emblem]): '';
  };
  window.makeClanIdentity = (p, self = false, withEmblem = true, keepLevel = false) => {
    const c = window.clanForActor(p, self);
    if (!c) return null;
    const n = el('span', 'matchClanIdentity');
    n.dataset.noTranslate = '';
    n.title = clanName(c);
    if (withEmblem)n.append(emblem(c, 'matchClanEmblem'));
    if (keepLevel) {
      // На вузькій картці скорочується лише довга назва, а рівень завжди видимий.
      n.append(el('span', 'matchClanLabel', c.name + (c.tag ? ' (' + c.tag + ')' : '')),
        el('span', 'matchClanLevel', '[' + c.level + ']'));
    } else n.append(el('span', 'matchClanLabel', clanName(c)));
    return n;
  };
  // Єдина кланова стрічка прев'ю та реальної картки вбивці/спостереження.
  window.paintCombatCardClan = (row, p, self = false) => {
    if (!row) return;
    const accountId = identityChanged();
    const c = self || p ? window.clanForActor(p, self) : null;
    const known = self ? !!accountId && ownKnown : !!p && !!window.matchClanKnownFor?.(p);
    const localized = (en, uk) => gameLanguage === 'uk' ? uk : (window.translateUiText?.(en) || en);
    const label = c ? clanName(c) : self || p ?
      known ? localized("NOT IN A CLAN", "НЕ В КЛАНІ") :
      self && refreshPromise ? localized("CHECKING CLAN…", "ПЕРЕВІРКА КЛАНУ…") :
      localized("CLAN UNAVAILABLE", "КЛАН: НЕМАЄ ДАНИХ") : '';
    const key = JSON.stringify([self ? accountId : p?.id, gameLanguage, c?.id, c?.emblem, label]);
    if (row.dataset.clanKey !== key) {
      row.dataset.clanKey = key;
      row.title = label;
      row.dataset.noTranslate = '';
      if (c) row.replaceChildren(window.makeClanIdentity(p, self, true, true));
      else if (label) {
        const empty = el('span', 'matchClanIdentity');
        empty.append(el('span', 'matchClanLabel', label));
        row.replaceChildren(empty);
      } else row.replaceChildren();
    }
    row.hidden = !label;
  };
  window.paintOwnCombatCardIdentity = identity => {
    const name = identity?.querySelector('.combatCardPlayerName');
    if (!name) return;
    const label = combatCardPlayerIdentity($('nickname').value.trim(), progression.info(xp).level);
    if (name.textContent !== label) name.textContent = label;
    window.paintCombatCardClan(identity.querySelector('.watchClan'), null, true);
  };
  window.refreshOwnClan = refreshOwn;
  void refreshOwn();
  setInterval(() => {
    identityChanged();
    if (!document.hidden && window.accountService?.signedIn) void refreshOwn();
  }, 10000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) void refreshOwn();
  });

  window.clanCore = Object.freeze({
    emblems, tr, el, btn, api, account, num, clanThreshold, valid, emblemUrl, emblem,
    identityChanged, refreshOwn, beginRequest, cancelRequest, rankCache,
    get own() { return own; },
    get ownState() { return ownKnown ? 'ready' : refreshPromise ? 'loading' : 'unknown'; },
    get identityEpoch() { return identityEpoch; },
    invalidate() { refreshAt = 0; rankCache.value = null; }
  });
})();
