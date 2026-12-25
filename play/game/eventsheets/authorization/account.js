// Авторизація, сесія, профіль і запуск клієнтських модулів.

'use strict';
(() => {
  const keys = new Set(
    'nickname xp battle_history statistics documents_accepted settings key_bindings movement_keys language auto_resolution show_fps sprint_blur show_chat crosshair_color avatar player_preferences'.split(
      ' '
    )
  );
  // Лише вибір гравця, не купівлі чи право власності. Усе зберігається в профілі на сервері.
  const preferenceFields = new Set(
    'selected_loadout selected_outfit weapon_optics weapon_loadouts primary_finish sidearm_finish startup_notice_seen'.split(' ')
  );
  // Одноразове очищення старих параметрів каталогу, які більше не підтримуються.
  const retiredCatalogFields = new Set('favorite_maps favorite_servers recent_servers server_sort map_sort map_bookmarks'.split(' '));
  const skinRoles = ['assault', 'recon', 'medic', 'engineer', 'support'];
  const validPreference = (k) => preferenceFields.has(k) || k === 'collection_selection' ||
    k === 'battle_card' || k === 'character_skin' ||
    skinRoles.some(role => k === 'character_skin:' + role);
  const cache = new Map(), pending = new Map(), temporary = new Map();
  // Окремі бази: серверна ревізія й останній записаний локальний вигляд.
  // Так старий cfg не перезапише поля, які інший пристрій змінив під час бою.
  const serverSave = new Map(), clientBase = new Map();
  const progressKeys = new Set(['xp', 'statistics', 'battle_history']);
  const structuredKeys = new Set(['settings', 'player_preferences']);
  let needsRebase = false, progressConflict = false;
  const writable = () => [...pending.keys()].some(k => !progressConflict || !progressKeys.has(k));
  const getAccountSaveValue = (map, k) => map.get(k) ?? null;
  const setAccountSaveValue = (map, k, v) => v === null ? map.delete(k) : map.set(k, v);
  const jsonObject = v => {
    if (v === null) return Object.create(null);
    const parsed = JSON.parse(v);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw Error('Invalid save object');
    return parsed;
  };
  // Порівняння незалежне від порядку JSONB-ключів у відповіді Postgres.
  function equalSaveValues(a, b) {
    if (a === b) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
    const ak = Object.keys(a), bk = Object.keys(b);
    return ak.length === bk.length && ak.every(k => Object.hasOwn(b, k) && equalSaveValues(a[k], b[k]));
  }
  function sameSave(k, a, b) {
    if (a === b) return true;
    if (a === null || b === null || !['settings','player_preferences','key_bindings','movement_keys','statistics','battle_history'].includes(k)) return false;
    try { return equalSaveValues(JSON.parse(a), JSON.parse(b)); } catch { return false; }
  }
  // Об'єднуємо лише незалежні поля. Масиви, призначення клавіш та конкретний
  // вибір спорядження залишаються атомарними; остання локальна зміна поля виграє.
  function mergedValue(k, local, base, remote) {
    if (!structuredKeys.has(k) || local === null || sameSave(k, base, remote)) return local;
    const before = jsonObject(base), after = jsonObject(local), current = jsonObject(remote);
    const merged = Object.assign(Object.create(null), current);
    for (const name of new Set([...Object.keys(before), ...Object.keys(after)])) {
      const had = Object.hasOwn(before, name), has = Object.hasOwn(after, name);
      if (had === has && (!has || equalSaveValues(before[name], after[name]))) continue;
      if (has) merged[name] = after[name];
      else delete merged[name];
    }
    if (k === 'player_preferences') for (const name of retiredCatalogFields) delete merged[name];
    return JSON.stringify(merged);
  }
  function copyServerSave(save) {
    const next = new Map();
    for (const [k, v] of Object.entries(save)) if (keys.has(k) && typeof v === 'string') next.set(k, v);
    return next;
  }
  function finishLocal(k, submitted, confirmed) {
    setAccountSaveValue(serverSave, k, confirmed);
    setAccountSaveValue(clientBase, k, submitted);
    if (pending.get(k) === submitted) pending.delete(k);
  }
  // Синхронізація прогресу припустима лише якщо немає незаписаних локальних
  // результатів. Інакше їх не нараховуємо повторно і не видаляємо.
  function updateProgress(next) {
    for (const k of progressKeys) {
      const v = getAccountSaveValue(next, k);
      setAccountSaveValue(cache, k, v);
      setAccountSaveValue(clientBase, k, v);
    }
    if (typeof xp !== 'undefined') xp = progression.normalize(cache.get('xp'));
    if (typeof history !== 'undefined' && Array.isArray(history)) {
      try {
        const value = JSON.parse(cache.get('battle_history') || '[]');
        if (Array.isArray(value)) history = value;
      } catch {}
    }
    window.refreshTrustedLedger158?.();
    window.refreshProfile?.();
  }
  async function rebase(session) {
    const latest = await api('/api/session', {}, session);
    if (token !== session || blocked) return false;
    if (!latest?.profile || String(latest.profile.playerId) !== String(profile?.playerId) ||
        !Number.isSafeInteger(latest.revision) || latest.revision < revision ||
        !latest.save || typeof latest.save !== 'object' || Array.isArray(latest.save) ||
        Object.entries(latest.save).some(([k,v]) => keys.has(k) && typeof v !== 'string')) throw Error('Invalid save snapshot');
    const next = copyServerSave(latest.save);
    const changed = [...progressKeys].some(k => !sameSave(k, getAccountSaveValue(serverSave, k), getAccountSaveValue(next, k)));
    if (changed && !progressConflict) {
      const localProgress = [...progressKeys].filter(k => pending.has(k));
      // Однаковий абсолютний XP не доводить, що це той самий матч.
      // Навіть при збігу чисел дві окремі нагороди не можна вважати одним записом.
      if (localProgress.length) {
        progressConflict = true;
      } else updateProgress(next);
    }
    serverSave.clear();
    for (const [k,v] of next) serverSave.set(k,v);
    revision = latest.revision;
    if (!pending.has('avatar')) {
      const value = getAccountSaveValue(next, 'avatar');
      setAccountSaveValue(cache, 'avatar', value);
      setAccountSaveValue(clientBase, 'avatar', value);
      profile.avatarUrl = value || '';
      refreshOwnAvatars();
    }
    needsRebase = false;
    return true;
  }
  let preferences = Object.create(null);
  let banScreen = false,
    checkTimer = 0,
    checking = false;
  let token = '',
    revision = 0,
    profile = null,
    timer = 0,
    inFlight = null,
    blocked = false,
    savePaused = false,
    status = 'signed-out',
    started = false,
    attempt = 0,
    renaming = false,
    renameBusy = false;
  const siteSession = window.siteSession;
  const guestMode = siteSession?.guest === true;
  let guestControl=null, guestRequest=0, guestXp=0;
  const guestPending=new Map();
  function guestCall(op,item) {
    if(!guestControl||guestControl.readyState!==WebSocket.OPEN)return Promise.reject(Error('guest_unavailable'));
    return new Promise((resolve,reject)=>{
      const request=++guestRequest,timeout=setTimeout(()=>{guestPending.delete(request);reject(Error('guest_timeout'))},8000);
      guestPending.set(request,{resolve,reject,timeout});
      guestControl.send(JSON.stringify({op,request,...(item===undefined?{}:{item})}));
    });
  }
  async function restoreGuest() {
    gate.dataset.restoring='true';login.disabled=true;
    let captchaToken='';
    try {
      captchaToken=siteSession.takeGuestCaptcha?.()||'';
      if(!captchaToken)throw Error('guest_verification_required');
      const response=await new Promise((resolve,reject)=>{
        const ws=guestControl=new WebSocket('wss://kubumix-server.onrender.com/ws');
        let ready=false;
        const timeout=setTimeout(()=>{ws.close();reject(Error('guest_timeout'))},20000);
        ws.onopen=()=>{
          if(!captchaToken){ws.close();reject(Error('guest_verification_required'));return}
          const proof=captchaToken;captchaToken='';
          ws.send(JSON.stringify({op:'guestStart782',release:GAME_VERSION,accepted16:true,captchaToken:proof}));
        };
        ws.onmessage=event=>{
          let m;try{m=JSON.parse(event.data)}catch{return}
          if(!ready&&m.op==='guestStarted782'){ready=true;clearTimeout(timeout);resolve(m);return}
          if(m.op==='guestResult782'){const p=guestPending.get(m.request);if(p){guestPending.delete(m.request);clearTimeout(p.timeout);p.resolve(m.result)}}
          if(m.op==='guestProgress782'&&Number.isSafeInteger(m.xp)&&m.xp>=guestXp) {
            const old=guestXp;guestXp=m.xp;
            if(typeof xp!=='undefined'){
              xp=guestXp;cache.set('xp',String(guestXp));
              if(typeof battleExperience!=='undefined')battleExperience+=guestXp-old;
              if(typeof showKillXp==='function'&&guestXp>old)showKillXp(guestXp-old);
              if(profile)profile.level=progression.info(xp).level;
              window.refreshProfile?.();
              if(typeof shopEconomy!=='undefined')void shopEconomy.refresh(true);
            }
          }
          if(!ready&&m.op==='error'){clearTimeout(timeout);reject(Error('guest_unavailable'));ws.close()}
        };
        ws.onclose=()=>{clearTimeout(timeout);for(const p of guestPending.values()){clearTimeout(p.timeout);p.reject(Error('guest_closed'))}guestPending.clear();if(!ready)reject(Error('guest_closed'));else if(!blocked){blocked=true;token='';siteSession.goToSite(false)}};
        ws.onerror=()=>{if(!ready){clearTimeout(timeout);reject(Error('guest_unavailable'))}};
      });
      hydrate(response);
      await launch();
    }catch(e){fail(e)}
    finally{captchaToken='';delete gate.dataset.restoring;document.documentElement.removeAttribute('data-session-start')}
  }
  // Старі ключі з ID використовуємо лише для перенесення даних поточного профілю.
  function preferenceName(k) {
    if (preferenceFields.has(k)) return k;
    if (!profile) return null;
    const id = String(profile.playerId);
    if (k === 'collections404:' + id) return 'collection_selection';
    if (k === 'battle_card:' + id) return 'battle_card';
    const base = 'character_skin:' + id;
    if (k === base) return 'character_skin';
    for (const role of skinRoles) if (k === base + ':' + role) return 'character_skin:' + role;
    return null;
  }
  function decodePreferences(raw) {
    const result = Object.create(null);
    try {
      const value = JSON.parse(raw || '{}');
      if (!value || typeof value !== 'object' || Array.isArray(value)) return result;
      for (const [key, item] of Object.entries(value))
        if (validPreference(key) && typeof item === 'string' && item.length <= 32768) result[key] = item;
    } catch {}
    return result;
  }
  function hydratePreferences() {
    // Сервер є єдиним джерелом даних. Старі локальні вибори не імпортуємо.
    const existing = cache.get('player_preferences');
    preferences = decodePreferences(existing);
    let retired = false;
    try { retired = Object.keys(JSON.parse(existing || '{}')).some(k => retiredCatalogFields.has(k)); } catch {}
    if (!existing || retired) change('player_preferences', JSON.stringify(preferences));
  }
  // Прибираємо тільки відомі ключі KUBUMIX, а не сховище інших сайтів або ігор.
  try {
    const obsolete = new Set([...retiredCatalogFields, ...preferenceFields, ...keys, 'custom_maps', 'workshop_identity',
      'offline_battle_options', 'relay_url', 'server_endpoint', 'show_online_indicator', 'mouse_bindings',
      'safe_graphics', 'kubumix:last-ui-language', 'kubumix:last-successful-boot', 'kubumix.maintenance.v230']);
    const prefixes = ['collections404:', 'character_skin:', 'battle_card:', 'notifications_inbox_', 'premium_pending_'];
    for (let i = guestMode ? -1 : localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      if (obsolete.has(key) || prefixes.some(prefix => key?.startsWith(prefix))) localStorage.removeItem(key);
    }
    if(!guestMode)sessionStorage.removeItem('kubumix.desktop-display');
  } catch {}
  function reservedNickname(name) {
    const n = String(name ?? '')
      .trim()
      .toLowerCase();
    return /^player_?[0-9]+$/.test(n) && (!profile || n !== 'player_' + String(profile.playerId));
  }
  const readSession = () => siteSession?.read() || '';
  const saveSession = (t) => siteSession?.save(t) === true;
  const root = String(window.ACCOUNT_SERVICE_URL || '').replace(/\/+$/, '');
  const configured = !!siteSession && (
    /^https:\/\/[^/]+(?:\/[^?#]*)?$/.test(root) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(root));
  const tr = (en, uk) => (document.documentElement.lang === 'uk' ? uk : en);

  function setStatus(s) {
    status = s;
  }
  function schedule(delay = 500) {
    if (guestMode || !token || blocked || savePaused || renaming || (!needsRebase && !writable())) return;
    clearTimeout(timer);
    timer = setTimeout(() => flush(), delay);
  }
  function change(k, v) {
    k = String(k);
    if (token && k === 'nickname') return;
    const pref = preferenceName(k);
    if (pref) {
      if (!token || !profile || blocked) return;
      const before = preferences[pref] ?? null;
      if (before === v) return;
      if (v === null) delete preferences[pref];
      else preferences[pref] = v;
      change('player_preferences', JSON.stringify(preferences));
      return;
    }
    const store = keys.has(k) ? cache : temporary;
    const before = store.get(k) ?? null;
    if (before === v) return;
    if (v === null) store.delete(k);
    else store.set(k, v);
    if (!guestMode && token && keys.has(k)) {
      pending.set(k, v);
      if (status !== 'conflict') savePaused = false;
      setStatus(blocked || savePaused ? status : writable() ? 'saving' : 'conflict');
      schedule();
    }
  }
  window.accountStore = Object.freeze({
    getItem: (k) => {
      k = String(k);
      const pref = preferenceName(k);
      if (pref) return preferences[pref] ?? null;
      return (keys.has(k) ? cache : temporary).get(k) ?? null;
    },
    setItem: (k, v) => change(k, String(v)),
    removeItem: (k) => change(k, null),
    // Нормалізовані стандартні параметри на старті є базою локального вигляду,
    // а не явним вибором користувача. Не надсилаємо їх замість чужих параметрів.
    seedAccountSettingsView: (raw) => {
      if (!token || blocked || pending.has('settings') || typeof raw !== 'string') return;
      try { jsonObject(raw); } catch { return; }
      cache.set('settings', raw);
      clientBase.set('settings', raw);
    }
  });

  window.runtimeStore = Object.freeze({
    getItem: (k) => temporary.get(String(k)) ?? null,
    setItem: (k, v) => temporary.set(String(k), String(v)),
    removeItem: (k) => temporary.delete(String(k))
  });
  async function api(path, data = {}, auth = '', keepalive = false, serviceRoot = root) {
    if(guestMode){
      if(serviceRoot===root&&path==='/api/status')return {isOwner:false};
      if(serviceRoot===root.replace(/account$/,'shop')&&path===''){
        // Статус і покупки магазину недоступні гостям; решта потрапляє в sign_in_required.
        if(data.action==='gift_list')return {gifts:[]};
      }
      // All other account, presence, premium and ranking services are forbidden
      // even if a guest invokes their client functions directly.
      throw Object.assign(Error('sign_in_required'),{code:403});
    }
    const headers = { 'Content-Type': 'application/json' };
    if (auth) headers.Authorization = 'Bearer ' + auth;
    const body = JSON.stringify(data);
    try {
      const r = await fetch(serviceRoot + path, {
        method: 'POST',
        headers,
        body,
        cache: 'no-store',
        credentials: 'omit',
        keepalive: keepalive && new TextEncoder().encode(body).length < 60000,
        signal: typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(30000) : undefined
      });
      let v;
      try {
        v = await r.json();
      } catch (e) {
        if (!r.ok) throw Object.assign(Error('Request failed'), { code: r.status });
        throw e;
      }
      if (!r.ok) throw Object.assign(Error(v?.error || 'Request failed'), { code: r.status, details: v });
      return v;
    } catch (e) {
      throw e;
    }
  }
  // Відкликання підтверджене сервером: завершити клієнтський сеанс, а не
  // дозволити продовжувати гру під старим токеном. Жодних нових localStorage-даних.
  function expireAccount(session) {
    if (!session || token !== session || blocked) return;
    blocked = true;
    token = '';
    attempt++;
    clearTimeout(timer);
    clearInterval(checkTimer);
    if (readSession() === session) saveSession('');
    setStatus('expired');
    // Перезапуск зупиняє всі бойові/мережеві модулі й відкриває звичайний вхід.
    // Серверні дані лишаються; незбережені дані відкликаної сесії не можна записати.
    siteSession.goToSite(!readSession());
  }
  function saveError(e, session) {
    if (token !== session || blocked) return;
    if (e.details?.error === 'blocked') {
      showBan(e.details, { mode: 'session', proof: session });
      return;
    }
    if (e.code === 401) {
      expireAccount(session);
      return;
    }
    if ([400, 413].includes(e.code)) {
      savePaused = true;
      setStatus('error');
    } else {
      setStatus('error');
      schedule(5000);
    }
  }
  async function flush(keepalive = false) {
    clearTimeout(timer);
    if(guestMode)return !!token&&!blocked;
    if (inFlight) return inFlight;
    if (!token || blocked || savePaused || renaming) return false;
    if (!needsRebase && !writable()) {
      if (progressConflict && pending.size) setStatus('conflict');
      return !pending.size;
    }
    const saveToken = token;
    // Обмежений цикл CAS: не блокуємо чергу через 409 і не крутимо її без меж.
    inFlight = Promise.resolve().then(async () => {
      try {
        for (let tries = 0; tries < 3; tries++) {
          if (token !== saveToken || blocked) return false;
          if (needsRebase && !await rebase(saveToken)) return false;
          const submitted = Object.fromEntries([...pending].filter(([k]) => !progressConflict || !progressKeys.has(k))),
            changes = Object.create(null), saveRevision = revision;
          for (const [k, v] of Object.entries(submitted)) {
            const base = getAccountSaveValue(clientBase,k), remote = getAccountSaveValue(serverSave,k);
            const merged = mergedValue(k, v, base, remote);
            if (sameSave(k, merged, remote)) finishLocal(k, v, remote);
            else changes[k] = merged;
          }
          if (!Object.keys(changes).length) break;
          let result;
          try {
            result = await api('/api/save', { revision: saveRevision, changes }, saveToken, keepalive);
          } catch (e) {
            if (e.code !== 409 || e.details?.error === 'blocked') throw e;
            if (token !== saveToken || blocked) return false;
            needsRebase = true;
            // Не готуємо нових запитів у момент закриття вкладки.
            if (keepalive) return false;
            if (tries < 2) continue;
            setStatus('error');
            schedule(5000);
            return false;
          }
          if (token !== saveToken || blocked) return false;
          if (!Number.isSafeInteger(result?.revision) || result.revision <= saveRevision) throw Error('Invalid save revision');
          revision = result.revision;
          if(profile&&Number.isSafeInteger(Number(result.level))&&Number(result.level)>0&&profile.level!==Number(result.level)){profile.level=Number(result.level);window.KUBUMIXBrowserSession?.invalidateProfile()}
          for (const [k, v] of Object.entries(changes)) {
            if (k === 'xp' && result.xp != null && Number.isFinite(Number(result.xp))) {
              const desired = Number(submitted.xp), confirmed = Number(result.xp), current = Number(cache.get('xp') ?? desired);
              if (Number.isFinite(desired) && Number.isFinite(current) && confirmed >= 0 && confirmed <= desired) {
                const corrected = String(Math.max(0, confirmed + Math.max(0, current - desired)));
                setAccountSaveValue(serverSave, k, String(confirmed));
                setAccountSaveValue(clientBase, k, String(confirmed));
                cache.set(k, corrected);
                if (current > desired) pending.set(k, corrected);
                else pending.delete(k);
                if (typeof xp !== 'undefined') xp = Number(corrected);
                window.refreshProfile?.();
                continue;
              }
            }
            finishLocal(k, submitted[k], v);
          }
          break;
        }
        setStatus(writable() ? 'saving' : pending.size ? 'conflict' : 'saved');
        return !pending.size;
      } catch (e) {
        saveError(e, saveToken);
        return false;
      } finally {
        inFlight = null;
        if (writable() && !blocked && status === 'saving') schedule(50);
      }
    });
    return inFlight;
  }
  function hydrate(v) {
    if (!v || !/^[A-Za-z0-9_-]{43}$/.test(v.token || '') || !v.profile || !v.profile.playerId || !v.save || !Number.isInteger(v.revision))
      throw Error('Invalid account response');
    savePaused = false;
    needsRebase = progressConflict = false;
    cache.clear(); pending.clear(); serverSave.clear(); clientBase.clear();
    token = v.token;
    revision = v.revision;
    profile = {
      playerId: v.profile.playerId,
      level: Number(v.profile.level)||1,
      createdAt: v.profile.createdAt,
      avatarUrl: v.profile.avatarUrl || '',
      isOwner: v.profile.isOwner === true
    };
    // Відновлюємо тільки підтверджений сервером сеанс; прогрес не зберігається локально.
    saveSession(token);
    for (const [k, value] of Object.entries(v.save))
      if (keys.has(k) && typeof value === 'string') cache.set(k, value);
    for (const [k,value] of cache) { serverSave.set(k,value); clientBase.set(k,value); }
    hydratePreferences();
    if (!cache.get('nickname')?.trim() || reservedNickname(cache.get('nickname')))
      cache.set('nickname', 'PLAYER_' + String(profile.playerId));
    setStatus(pending.size ? 'saving' : 'saved');
    if(!guestMode)startAccountCheck();
  }
  const gate = document.getElementById('accountGate'),
    info = document.getElementById('accountInfo'),
    login = document.getElementById('accountLogin'),
    link = document.getElementById('accountLink');

  // Вхід не створює окремого футера: очікування відображається в самій кнопці.
  const signInLabel = () => tr("RETURN TO SITE", "ПОВЕРНУТИСЯ НА САЙТ");
  function resetAccountButton() {
    delete login.dataset.authLoading;
    login.removeAttribute('aria-busy');
    login.textContent = signInLabel();
  }
  function accountNotice(kind, text) {
    info.dataset.kind = kind;
    if (kind === 'loading') {
      info.classList.remove('inlineState');
      info.textContent = text;
      login.dataset.authLoading = 'true';
      login.setAttribute('aria-busy', 'true');
      const label = signInLabel();
      if (window.gameLoading?.icon) login.replaceChildren(window.gameLoading.icon(true), document.createTextNode(label));
      else login.textContent = label;
      return;
    }
    resetAccountButton();
    window.inlineState(info, kind, text);
  }
  function showAppeal(details, card, trigger, proof) {
    if (gate.querySelector('.accAppealBackdrop')) return;
    const node = (tag, text = '', cls = '') => {
      const e = document.createElement(tag);
      e.textContent = text;
      e.className = cls || 'account' + tag[0].toUpperCase() + tag.slice(1);
      return e;
    };
    const backdrop = node('div', '', "accAppealBackdrop"),
      panel = node('section', '', "accAppealPanel"),
      title = node(
        'h2',
        tr("APPEAL ACCOUNT BLOCK", "ОСКАРЖЕННЯ БЛОКУВАННЯ"),
        "accAppealTitle"
      ),
      close = node('button', tr("CLOSE", "ЗАКРИТИ"), "accAppealClose");
    title.id = 'accAppealTitle';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-labelledby', title.id);
    close.type = 'button';
    const header = node('header', '', "accAppealHeader"),
      content = node('div', '', "accAppealContent"),
      notice = node('p', '', "accAppealNotice");
    notice.setAttribute('role', 'status');
    header.append(title, close);
    panel.append(header, content);
    backdrop.append(panel);
    card.inert = true;
    gate.append(backdrop);
    let busy = false,
      live = true;
    function dismiss() {
      if (busy) return;
      live = false;
      backdrop.remove();
      card.inert = false;
      trigger.focus();
    }
    close.onclick = dismiss;
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) dismiss();
    });
    backdrop.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        dismiss();
      }
      if (e.key === 'Tab') {
        const f = [...panel.querySelectorAll('button:not(:disabled),textarea:not(:disabled)')];
        if (
          f.length &&
          ((e.shiftKey && document.activeElement === f[0]) ||
            (!e.shiftKey && document.activeElement === f.at(-1)))
        ) {
          e.preventDefault();
          (e.shiftKey ? f.at(-1) : f[0]).focus();
        }
      }
    });
    let ticket = details.appealTicket,
      draft = '';
    const valid = (t) => /^[A-Za-z0-9_-]{43}$/.test(t || '');
    async function ensureTicket(force = false) {
      if (!force && valid(ticket)) return;
      if (!proof || !valid(proof.proof))
        throw Object.assign(Error('missing_appeal_proof'), {
          code: 401,
          details: { error: 'missing_appeal_proof' }
        });
      let r;
      try {
        r = await api('/api/appeal/session', proof);
      } catch (e) {
        if (e.code !== 401 && e.code !== 404) throw e;

        try {
          await (proof.mode === 'poll'
            ? api('/api/auth/poll', { poll: proof.proof })
            : api('/api/status', {}, proof.proof));
        } catch (retry) {
          if (retry.details?.error === 'blocked' && valid(retry.details.appealTicket))
            r = { ticket: retry.details.appealTicket };
          else throw e;
        }
      }
      if (!valid(r?.ticket))
        throw Object.assign(Error('unauthorized'), { code: 401, details: { error: 'unauthorized' } });
      ticket = details.appealTicket = r.ticket;
    }
    async function appealRequest(action, message = '') {
      await ensureTicket();
      try {
        return await api('/api/appeal', { action, ticket, message });
      } catch (e) {
        if (e.code !== 401 || !proof) throw e;
        await ensureTicket(true);
        return api('/api/appeal', { action, ticket, message });
      }
    }
    function explain(e) {
      return e?.details?.error === 'missing_appeal_proof'
        ? tr(
            "NO VALID SIGN-IN PROOF WAS RECEIVED. SIGN IN AGAIN",
            "НЕ ОТРИМАНО ЧИННОГО ПІДТВЕРДЖЕННЯ ВХОДУ. УВІЙДІТЬ ПОВТОРНО"
          )
        : e?.details?.error === 'unauthorized'
          ? tr(
              "THE APPEAL SERVER REJECTED THE VERIFIED SESSION. RETRY THE STATUS CHECK; IF IT PERSISTS, CONTACT THE ADMINISTRATOR",
              "СЕРВЕР ОСКАРЖЕНЬ ВІДХИЛИВ ПІДТВЕРДЖЕНИЙ СЕАНС. ПОВТОРІТЬ ПЕРЕВІРКУ СТАТУСУ; ЯКЩО НЕ ДОПОМОЖЕ, ЗВЕРНІТЬСЯ ДО АДМІНІСТРАТОРА"
            )
          : e?.details?.error === 'inactive_ban'
            ? tr(
                "THIS BLOCK IS NO LONGER ACTIVE. SIGN IN AGAIN",
                "ЦЕ БЛОКУВАННЯ ВЖЕ НЕАКТИВНЕ. УВІЙДІТЬ ЗНОВУ"
              )
            : tr(
                "COULD NOT CONTACT THE SERVER. PLEASE TRY AGAIN",
                "НЕ ВДАЛОСЯ ЗВ’ЯЗАТИСЯ ІЗ СЕРВЕРОМ. СПРОБУЙТЕ ЩЕ РАЗ"
              );
    }
    function renderStatus(a) {
      const pending = a.status === 'pending',
        accepted = a.status === 'accepted';
      const state = node('div', '', 'accAppealState ' + (pending ? 'pending' : accepted ? 'accepted' : 'rejected'));
      state.append(
        node(
          'strong',
          pending
            ? tr("AWAITING REVIEW", "ОЧІКУЄ РОЗГЛЯДУ")
            : accepted
              ? tr("APPEAL ACCEPTED", "ОСКАРЖЕННЯ ПРИЙНЯТО")
              : tr("APPEAL REJECTED", "ОСКАРЖЕННЯ ВІДХИЛЕНО"),
          "UI-ACCOUNT-RENDERSTATUS-STATE-STRONG"
        ),
        node(
          'p',
          tr("APPEAL #", "ЗАЯВКА №") +
            a.id +
            ', ' +
            new Date(a.createdAt).toLocaleDateString(
              document.documentElement.lang === 'uk' ? 'uk-UA' : 'en-GB'
            ),
          "UI-ACCOUNT-RENDERSTATUS-STATE-P"
        )
      );
      content.replaceChildren(state, node('p', a.message, "accAppealMessage"));
      if (a.comment) {
        content.append(
          node(
            'strong',
            tr("ADMINISTRATOR COMMENT", "КОМЕНТАР АДМІНІСТРАТОРА"),
            "UI-ACCOUNT-RENDERSTATUS-CONTENT-STRONG"
          ),
          node('p', a.comment, "accAppealMessage")
        );
      }
      if (pending)
        content.append(
          node(
            'p',
            tr(
              "YOUR APPEAL WAS SENT TO THE ADMINISTRATOR. SIGN IN AGAIN LATER TO CHECK THE DECISION",
              "ВАШЕ ОСКАРЖЕННЯ НАДІСЛАНО АДМІНІСТРАТОРУ. УВІЙДІТЬ ЗНОВУ ПІЗНІШЕ, ЩОБ ПЕРЕВІРИТИ РІШЕННЯ"
            ),
            "UI-ACCOUNT-RENDERSTATUS-CONTENT-P"
          )
        );
      if (accepted) {
        const b = node('button', tr("SIGN IN AGAIN", "УВІЙТИ ЗНОВУ"), "accAppealSend");
        b.onclick = () => location.reload();
        content.append(b);
      }
    }
    function renderForm(initialError = null) {
      const form = node('form', '', 'accAppealForm'),
        label = node(
          'label',
          tr("EXPLAIN WHY THE BLOCK SHOULD BE REVIEWED", "ПОЯСНІТЬ, ЧОМУ БЛОКУВАННЯ СЛІД ПЕРЕГЛЯНУТИ"),
          "UI-ACCOUNT-RENDERFORM-LABEL"
        ),
        area = node('textarea', undefined, "UI-ACCOUNT-RENDERFORM-AREA-TEXTAREA"),
        counter = node('small', '0/2000', "accAppealCounter"),
        send = node('button', tr("SEND APPEAL", "НАДІСЛАТИ ОСКАРЖЕННЯ"), "accAppealSend");
      area.rows = 5;
      area.minLength = 10;
      area.maxLength = 2000;
      area.required = true;
      area.placeholder = tr("DESCRIBE THE SITUATION IN DETAIL", "ОПИШІТЬ СИТУАЦІЮ ДЕТАЛЬНІШЕ");
      label.append(area, counter);
      send.type = 'submit';
      area.value = draft;
      area.oninput = () => {
        draft = area.value;
        counter.textContent = area.value.length + '/2000';
        send.disabled = !!initialError || area.value.trim().length < 10;
      };
      area.oninput();
      content.replaceChildren(
        node(
          'p',
          tr(
            "YOUR APPEAL IS LINKED TO YOUR ACCOUNT. ONLY ONE APPEAL CAN BE SENT PER BLOCK",
            "ОСКАРЖЕННЯ ПРИВ’ЯЗАНЕ ДО ВАШОГО АКАУНТА. ДЛЯ КОЖНОГО БЛОКУВАННЯ МОЖНА НАДІСЛАТИ ОДНУ ЗАЯВКУ"
          ),
          "UI-ACCOUNT-RENDERFORM-CONTENT-P"
        ),
        form
      );
      form.append(label, notice, send);
      form.onsubmit = async (e) => {
        e.preventDefault();
        if (busy || initialError || area.value.trim().length < 10) return;
        busy = true;
        send.disabled = close.disabled = true;
        area.disabled = true;
        notice.textContent = tr("SENDING", "НАДСИЛАННЯ");
        try {
          const r = await appealRequest('submit', area.value.trim());
          if (live && r.appeal) renderStatus(r.appeal);
        } catch (e) {
          notice.textContent = explain(e);
          notice.classList.add('error');
        } finally {
          busy = false;
          close.disabled = false;
          area.disabled = false;
          send.disabled = area.value.trim().length < 10;
        }
      };
      notice.textContent = initialError ? explain(initialError) : '';
      notice.classList.toggle('error', !!initialError);
      area.focus();
    }
    async function load() {
      content.replaceChildren(window.gameLoading.panel(tr("LOADING", "ЗАВАНТАЖЕННЯ")));
      close.focus();
      try {
        const r = await appealRequest('status');
        if (live) {
          if (r.appeal) renderStatus(r.appeal);
          else renderForm();
        }
      } catch (e) {
        if (!live) return;
        renderForm(e);
        const retry = node('button', tr("REFRESH STATUS", "ОНОВИТИ СТАТУС"), "UI-ACCOUNT-LOAD-RETRY-BUTTON");
        retry.type = 'button';
        retry.onclick = load;
        content.append(retry);
        if (e.code === 401 || e.details?.error === 'inactive_ban') {
          const signin = node('button', tr("SIGN IN AGAIN", "УВІЙТИ ЗНОВУ"), "UI-ACCOUNT-LOAD-SIGNIN-BUTTON");
          signin.onclick = () => location.reload();
          content.append(signin);
        }
      }
    }
    load();
  }
  function showBan(details, proof = null) {
    if (banScreen) return;
    details = { ...details };
    if (!started) {
      document.documentElement.lang = siteSession?.language() || 'en';
      window.activateStartupTranslations?.(document.documentElement.lang);
    }
    banScreen = true;
    blocked = true;
    attempt++;
    clearTimeout(timer);
    clearInterval(checkTimer);
    saveSession('');
    token = '';
    pending.clear();
    try {
      if (started && typeof menu === 'function') menu();
    } catch {}
    const card = gate.querySelector('.accCard');
    if (!card) return;
    showBanWallpaper(gate);
    gate.hidden = false;
    delete gate.dataset.restoring;
    card.classList.add('accBanCard');
    const body = card.querySelector('.accBody');
    card.classList.add('accountBanOuterCard');
    card.querySelector('.accBrand').hidden = true;
    window.accountBanUI.render(body, {
      playerId: details.playerId,
      reason: details.reason,
      until: details.until,
      appeal: (trigger) => showAppeal(details, card, trigger, proof),
      back: () => location.reload()
    });
  }
  async function validateAccount() {
    if (guestMode || !token || checking || banScreen || navigator.onLine === false) return;
    const session = token;
    checking = true;
    try {
      const result = await api('/api/status', {}, session);
      if (token === session && profile) profile.isOwner = result?.isOwner === true;
    } catch (e) {
      if (token === session && e.details?.error === 'blocked')
        showBan(e.details, { mode: 'session', proof: session });
      else if (token === session && e.code === 401) expireAccount(session);
    } finally {
      checking = false;
    }
  }
  function startAccountCheck() {
    clearInterval(checkTimer);
    checkTimer = setInterval(validateAccount, 30000);
  }
  window.addEventListener('online', validateAccount);
  function canAdmin() {
    return !!token && !blocked && profile?.isOwner === true;
  }
  async function reportTicket(payload) {
    return api('/api/report/ticket', payload, token);
  }
  async function submitReport(payload) {
    return api('/api/report/submit', payload);
  }

  // До й після підтвердження профілю джерелом мови залишається тільки сайт.
  const siteLanguage = siteSession?.language() || 'en';
  if(document.documentElement.lang !== siteLanguage)
    window.activateStartupTranslations?.(siteLanguage);
  resetAccountButton();
  const intro = gate.querySelector('.ui-accBody-p');
  if (intro) intro.textContent = "SIGN IN ON THE OFFICIAL KUBUMIX WEBSITE TO PLAY.";
  info.textContent = '';
  delete info.dataset.kind;

  async function launch() {
    if (started) return;
    // Без підтвердженого сеансу модулі гри не запускаються.
    if (!token || !profile || blocked || banScreen) throw Error("Sign-in required");
    started = true;
    attempt++;
    window.startupTimestamp = Date.now();
    // Застосовуємо мову сайту до завантаження модулів.
    window.initializeAccountLocale?.();
    const boot = document.getElementById('bootScreen');
    // Під час завантаження модулів cfg ще не існує: читаємо ті ж збережені
    // налаштування профілю, що й settings-state.js, не змінюючи їх.
    let effectsOff = false;
    try {
      const saved = JSON.parse(window.accountStore.getItem('settings') || '{}');
      effectsOff = saved?.effects === false;
    } catch {}
    document.documentElement.toggleAttribute('data-wallpaper-effects-off', effectsOff);
    const items = Array.from(document.querySelectorAll('script[data-game-module]:not([data-load-group])')),
      total = items.length,
      entry = items.pop();
    if (!entry || !entry.dataset.gameModule.split('/').pop().startsWith('startup.js?'))
      throw Error('Missing startup entry point');
    let count = 0,
      progressTimer = 0,
      deadline = 0,
      finished = false,
      aborted = false,
      activeScript = null,
      activeModule = '';
    const downloads = new Set();
    let nativeModulesOnly = false;
    function progress() {
      if (finished || window.startupError) return;
      boot.dataset.phase = 'loading';
      const pct = Math.floor((count / Math.max(1, total - 1)) * 65);
      setLoadingHeading();
      setLoadingPercent(pct);
      window.startupLoadPercent = pct;
    }
    // Завантажуємо окремо від виконання: невдалий HTTP-запит можна повторити, не виконуючи класичний сценарій двічі. Зберігаємо порядок маніфесту.
    async function downloadModule(item) {
      const url = new URL(item.dataset.gameModule, document.baseURI);
      if (
        nativeModulesOnly ||
        !/^https?:$/.test(url.protocol) ||
        url.origin !== location.origin ||
        typeof fetch !== 'function' ||
        typeof AbortController !== 'function' ||
        typeof Blob !== 'function' ||
        typeof URL.createObjectURL !== 'function'
      )
        return null;
      const budgets = [15000, 30000, 45000];
      for (let i = 0; i < budgets.length && !aborted && !window.startupError; i++) {
        const controller = new AbortController();
        downloads.add(controller);
        const timer = setTimeout(() => controller.abort(), budgets[i]);
        try {
          const response = await fetch(url.href, {
            signal: controller.signal,
            credentials: 'same-origin',
            cache: i ? 'reload' : 'default'
          });
          if (!response.ok) throw Error('HTTP ' + response.status);
          const source = await response.text();
          if (!source.trim() || /^\s*<!doctype html|^\s*<html[\s>]/i.test(source))
            throw Error('Expected JavaScript');
          return source + '\n//# sourceURL=' + url.href + '\n';
        } catch (error) {
          if (aborted || window.startupError) throw error;
          if (i + 1 === budgets.length) return null; // Нативний шлях сценарію працює також при обмеженні connect-src.
        } finally {
          clearTimeout(timer);
          downloads.delete(controller);
        }
      }
      throw Error('Module initialization stopped');
    }
    function executeModule(item, source = null, retry = false) {
      return new Promise((resolve, reject) => {
        if (aborted || window.startupError) {
          reject(Error('Module initialization stopped'));
          return;
        }
        const script = document.createElement('script');
        activeScript = script;
        script.async = true;
        script.dataset.managedGameModule = 'true';
        const objectURL =
          source === null ? null : URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
        script.src = objectURL || item.dataset.gameModule + (retry ? '&retry=1' : '');
        let settled = false;
        function finish(error) {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          if (activeScript === script) activeScript = null;
          script.onload = script.onerror = null;
          if (objectURL) URL.revokeObjectURL(objectURL);
          if (error) {
            script.remove();
            reject(error);
          } else resolve();
        }
        const timer = setTimeout(() => {
          // Виконання могло уже початися; неоднозначний тайм-аут виконання не повторюємо.
          aborted = true;
          finish(
            Error(tr("MODULE INITIALIZATION TIMED OUT: ", "ЧАС ЗАПУСКУ МОДУЛЯ ВИЧЕРПАНО: ") + activeModule)
          );
        }, 90000);
        script.onload = () =>
          finish(
            aborted || window.startupError ? Error('Module initialization failed: ' + activeModule) : null
          );
        script.onerror = () =>
          finish(
            Object.assign(Error('Unable to load ' + item.dataset.gameModule.split('?')[0]), {
              networkModule: true
            })
          );
        document.body.append(script);
      });
    }
    async function loadModule(item, source) {
      if (aborted || window.startupError) throw Error('Module initialization stopped');
      activeModule = item.dataset.gameModule.split('?')[0].split('/').pop();
      progress();
      if (nativeModulesOnly) source = null;
      try {
        await executeModule(item, source);
      } catch (error) {
        if (!error.networkModule || aborted || window.startupError) throw error;
        if (source !== null) nativeModulesOnly = true;
        // Політика може забороняти сценарії blob:. За підтвердженої помилки завантаження код не виконувався, тому використовуємо оригінальний версійний URL того самого джерела.
        try {
          await executeModule(item, null, true);
        } catch (e) {
          if (!e.networkModule || aborted || window.startupError) throw e;
          await executeModule(item, null, true);
        }
      }
      // Ігровий реєстр запускає завантаження об'єктів після готовності рушія.
      if (activeModule === 'mesh-primitives.js') await startGamePrimitiveModels();
      count++;
      progress();
    }
    async function loadDependencies() {
      // Завантаження й виконання розділено: підтримуємо обмежене вікно запитів,
      // але виконуємо модулі строго в порядку маніфесту, без повторної ініціалізації.
      const lookahead = /2g/i.test(navigator.connection?.effectiveType || '') ? 6 : 12;
      const pendingSources = new Map();
      let nextDownload = 0;
      function fillWindow() {
        while (!aborted && !window.startupError && nextDownload < items.length && pendingSources.size < lookahead) {
          const index = nextDownload++;
          pendingSources.set(index, downloadModule(items[index]).then(source => ({source}), error => ({error})));
        }
      }
      fillWindow();
      for (let i = 0; i < items.length; i++) {
        if (aborted || window.startupError) throw Error('Module initialization stopped');
        activeModule = items[i].dataset.gameModule.split('?')[0].split('/').pop();
        if (i % 4 === 0)
          window.loadingStages.setStage(window.loadingStages.moduleBatchStage(items.slice(i, i + 4).map(item => item.dataset.gameModule)));
        progress();
        const downloaded = await pendingSources.get(i);
        pendingSources.delete(i);
        if (downloaded.error) throw downloaded.error;
        fillWindow();
        await loadModule(items[i], downloaded.source);
      }
    }
    function timeoutModule(ms, message) {
      return new Promise((_, reject) => {
        deadline = setTimeout(() => {
          aborted = true;
          for (const controller of downloads) controller.abort();
          activeScript?.remove();
          reject(Error(message()));
        }, ms);
      });
    }
    boot.hidden = false;
    gate.hidden = true;
    document.documentElement.removeAttribute('data-session-start');
    try {
      await window.playStartupIntro?.();
      if (window.startupError) return;
      // Новий цикл початкового завантаження: статус і пауза відлічуються
      // від фактичного початку, а не від прихованого екрана авторизації.
      window.loadingStages.begin('engine');
      progress();
      await Promise.race([
        loadDependencies(),
        timeoutModule(
          420000,
          () =>
            tr("GAME MODULES TIMED OUT: ", "ЧАС ЗАВАНТАЖЕННЯ МОДУЛІВ ВИЧЕРПАНО: ") +
            count +
            '/' +
            (total - 1) +
            ' — ' +
            activeModule
        )
      ]);
      if (window.startupError) return;
      finished = true;
      clearTimeout(progressTimer);
      clearTimeout(deadline);
      await Promise.race([
        (async () => {
          activeModule = 'startup.js';
          await loadModule(entry, await downloadModule(entry));
        })(),
        timeoutModule(210000, () => 'Startup module timed out. Please reload.')
      ]);
    } finally {
      finished = true;
      aborted = true;
      for (const controller of downloads) controller.abort();
      downloads.clear();
      clearTimeout(progressTimer);
      clearTimeout(deadline);
    }
  }
  function fail(e) {
    if (!window.startupError) window.reportStartupFailure(e.message || String(e));
  }
  let nicknameChangeCoinCost = 0,
    nicknameFreeChangesRemaining = null;
  async function checkNickname(value) {
    if(guestMode)throw Error('sign_in_required');
    const name = String(value).trim();
    if (
      reservedNickname(name) ||
      Array.from(name).length < 3 ||
      Array.from(name).length > 12 ||
      /[\u0000-\u001f\u007f]/.test(name)
    )
      throw Error('invalid_nickname');
    if (!token || blocked) throw Error('Sign-in required');
    const session = token;
    try {
      const result = await api('/api/nickname/check', { nickname: name }, session);
      if (token !== session || blocked) throw Error('Sign-in required');
      nicknameChangeCoinCost = Number(result.cost) || 0;
      nicknameFreeChangesRemaining = Number.isInteger(result.free_remaining) ? result.free_remaining : null;
      return result.available === true;
    } catch (e) {
      if (token === session && e.details?.error === 'blocked') showBan(e.details, { mode: 'session', proof: session });
      else if (e.code === 401) expireAccount(session);
      throw e;
    }
  }
  function avatarURL() {
    return cache.get('avatar') || profile?.avatarUrl || '';
  }

  async function setAvatar(value) {
    if(guestMode)throw Error('sign_in_required');
    if (!token || blocked || renameBusy) throw Error('sync_unavailable');
    if (
      value !== null &&
      (typeof value !== 'string' ||
        value.length > 60000 ||
        !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value))
    )
      throw Error('invalid_avatar');
    renameBusy = true;
    try {
      for (let i = 0; i < 4 && (pending.size || inFlight || needsRebase); i++) {
        if (inFlight) await inFlight;
        else await flush();
      }
      if (pending.size || inFlight || needsRebase || blocked) throw Error('sync_unavailable');
      renaming = true;
      clearTimeout(timer);
      const session = token, previousRevision = revision;
      const result = await api('/api/save', { revision, changes: { avatar: value } }, session);
      if (token !== session || blocked || !Number.isSafeInteger(result.revision) || result.revision <= previousRevision) throw Error('sync_unavailable');
      revision = result.revision;
      setAccountSaveValue(cache, 'avatar', value);
      profile.avatarUrl = value || '';
      finishLocal('avatar', value, value);
      window.KUBUMIXBrowserSession?.invalidateProfile();
      setStatus(pending.size ? 'saving' : 'saved');
      refreshOwnAvatars();
    } catch (e) {
      if (e.details?.error === 'blocked') showBan(e.details, { mode: 'session', proof: token });
      if (e.code === 401) expireAccount(token);
      else if (e.code === 409) {
        needsRebase = true;
        setStatus('saving');
      }
      // Передає помилку e.
      throw e;
    } finally {
      renaming = false;
      renameBusy = false;
      if ((pending.size || needsRebase) && !blocked) schedule();
    }
  }
  async function rename(value, approvedCost = 0) {
    if(guestMode)throw Error('sign_in_required');
    const name = String(value).trim();
    if (
      reservedNickname(name) ||
      Array.from(name).length < 3 ||
      Array.from(name).length > 12 ||
      /[\u0000-\u001f\u007f]/.test(name)
    )
      throw Error('invalid_nickname');
    if (!token || blocked || renameBusy) throw Error('sync_unavailable');
    if (cache.get('nickname') === name) return name;
    renameBusy = true;
    try {
      if (!(await checkNickname(name))) throw Error('nickname_taken');
      if (nicknameChangeCoinCost !== approvedCost) throw Error('price_changed');
      for (let i = 0; i < 4 && (pending.size || inFlight || needsRebase); i++) {
        if (inFlight) await inFlight;
        else await flush();
      }
      if (pending.size || inFlight || needsRebase || blocked) throw Error('sync_unavailable');
      renaming = true;
      clearTimeout(timer);
      const session = token, previousRevision = revision;
      const result = await api('/api/save', { revision, changes: { nickname: name } }, session);
      if (token !== session || blocked || !Number.isSafeInteger(result.revision) || result.revision <= previousRevision) throw Error('sync_unavailable');
      revision = result.revision;
      cache.set('nickname', name);
      finishLocal('nickname', name, name);
      window.KUBUMIXBrowserSession?.invalidateProfile();
      if (nicknameChangeCoinCost) void shopEconomy.refresh(true);
      setStatus(pending.size ? 'saving' : 'saved');
      return name;
    } catch (e) {
      if (e.details?.error === 'blocked') showBan(e.details, { mode: 'session', proof: token });
      else if (e.code === 401) expireAccount(token);
      else if (e.code === 409) {
        needsRebase = true;
        setStatus('saving');
      }
      throw e;
    } finally {
      renaming = false;
      renameBusy = false;
      if ((pending.size || needsRebase) && !blocked) schedule();
    }
  }
  // Вхід відбувається тільки на офіційному сайті.
  login.onclick = () => siteSession?.goToSite();
  async function restoreSession() {
    const previous = readSession();
    if (!configured || !previous) {
      document.documentElement.removeAttribute('data-session-start');
      return;
    }
    const id = ++attempt;
    gate.dataset.restoring = 'true';
    login.disabled = true;
    accountNotice('loading', tr("RESTORING YOUR SESSION", "ВІДНОВЛЮЮ ВАШ СЕАНС"));
    try {
      const v = await api('/api/session', {}, previous);
      if (id !== attempt) return;
      // Запит міг завершитися вже після входу в інший акаунт або виходу.
      // Не відновлюємо старий токен поверх поточного сеансу браузера.
      if (readSession() !== previous) { siteSession.goToSite(!readSession()); return; }
      hydrate({ ...v, token: previous });
      await launch();
    } catch (e) {
      if (id !== attempt) {
        if (started && id + 1 === attempt && !banScreen) fail(e);
        return;
      }
      if (readSession() !== previous) { siteSession.goToSite(!readSession()); return; }
      if (e.details?.error === 'blocked') {
        showBan(e.details, { mode: 'session', proof: previous });
        return;
      }
      if (started) {
        fail(e);
        return;
      }
      if (e.code === 401 || e.code === 403) {
        saveSession('');
        siteSession.goToSite();
        return;
      }
      fail(e);
    } finally {
      delete gate.dataset.restoring;
      document.documentElement.removeAttribute('data-session-start');
    }
  }
  // Відновлюємо тільки раніше підтверджений сеанс.
  if (configured && !readSession()) login.disabled = false;
  if (configured) {
    if (guestMode) void restoreGuest();
    else if (readSession()) void restoreSession();
    else {
      document.documentElement.removeAttribute('data-session-start');
      siteSession.goToSite();
    }
  }
  if (!configured) {
    login.disabled = true;
    fail(Error('Account service unavailable'));
  }

  window.addEventListener('pagehide', () => {
    if(guestMode){blocked=true;if(guestControl?.readyState===WebSocket.OPEN){guestControl.send(JSON.stringify({op:'guestEnd782'}));guestControl.close()}return}
    if (pending.size && !inFlight) flush(true);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && pending.size && !inFlight) flush(true);
    else if (!document.hidden) validateAccount();
  });
  window.addEventListener('online', () => {
    if (pending.size && !blocked) schedule(0);
  });
  window.addEventListener('beforeunload', (e) => {
    if (token && pending.size) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

  const avatarCache = new Map(),
    avatarQueue = new Map();
  let avatarTimer = 0,
    avatarFetching = false,
    avatarIdentity = token,
    avatarSweepPending = false;
  // Обмежений кеш аватарів: повторний запис переміщується в кінець, прострочені записи видаляються першими.
  function rememberAvatar(name, url, expires) {
    avatarCache.delete(name);
    avatarCache.set(name, { url, expires });
    if (avatarCache.size <= 500) return;
    const now = Date.now();
    for (const [key, value] of avatarCache) if (value.expires <= now) avatarCache.delete(key);
    while (avatarCache.size > 500) avatarCache.delete(avatarCache.keys().next().value);
  }
  const normName = (name) =>
    String(name || '')
      .trim()
      .toLowerCase();
  const ownName = (name) => !!token && !!name && name === normName(cache.get('nickname'));
  // Спільні портрети дозволені тільки за перевіреним медіа-форматом.
  const validAvatar = url => typeof url==='string' && url.length<=60000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(url);
  function addAvatarImage(node, url) {
    if (!validAvatar(url)) {
      if (node._avatarUrl) {
        node._avatarUrl = '';
        node.replaceChildren();
      }
      return;
    }
    if (node._avatarUrl === url) return;
    // Do not retain the replaced custom image while the new one decodes.
    node.replaceChildren();
    node._avatarUrl = url;
    const img = uiElement('img', 'ui-account-addAvatarImage-img');
    img.alt = '';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      if (node._avatarUrl === url) node.replaceChildren(img);
    };
    img.decoding = 'async';
    img.onerror = () => {
      if (node._avatarUrl !== url) return;
      node._avatarUrl = '';
      node.replaceChildren();
    };
    img.src = url;
  }
  function syncAvatarIdentity() {
    if (avatarIdentity === token) return;
    avatarIdentity = token;
    avatarCache.clear();
    avatarQueue.clear();
  }
  function pruneAvatarQueue() {
    for (const [name, nodes] of avatarQueue) {
      for (const node of nodes) if (!node.isConnected) nodes.delete(node);
      if (!nodes.size) avatarQueue.delete(name);
    }
  }
  function enqueueAvatar(name, node) {
    syncAvatarIdentity();
    if (!avatarQueue.has(name)) avatarQueue.set(name, new Set());
    avatarQueue.get(name).add(node);
    // Поточний рендер додає вузли до очищення від'єднаних.
    if (!avatarSweepPending) {
      avatarSweepPending = true;
      Promise.resolve().then(() => {
        avatarSweepPending = false;
        pruneAvatarQueue();
      });
    }
    if (!avatarTimer && !avatarFetching) avatarTimer = setTimeout(fetchAvatars, 100);
  }
  function refreshOwnAvatars() {
    syncAvatarIdentity();
    const name = normName(cache.get('nickname')),
      url = avatarURL();
    if (token && name) rememberAvatar(name, url, Date.now() + 60000);
    for (const node of document.querySelectorAll('.playerAvatar'))
      if (node._avatarSelf || ownName(node._avatarName)) addAvatarImage(node, url);
  }
  async function fetchAvatars() {
    avatarTimer = 0;
    syncAvatarIdentity();
    if (avatarFetching) return;
    if (!token || blocked) {
      avatarQueue.clear();
      return;
    }
    const session = token;
    pruneAvatarQueue();
    const names = [...avatarQueue.keys()].slice(0, 48);
    if (!names.length) return;
    avatarFetching = true;
    try {
      const result = await api('/api/avatars', { names }, session);
      if (token !== session || blocked) return;
      for (const name of names) {
        const url = ownName(name)
          ? avatarURL()
          : Object.hasOwn(result?.avatars || {}, name)
            ? result.avatars[name]
            : '';
        rememberAvatar(name, validAvatar(url) ? url : '', Date.now() + 60000);
        for (const node of avatarQueue.get(name) || []) if (node.isConnected) addAvatarImage(node, url);
        avatarQueue.delete(name);
      }
    } catch {
      if (token !== session || blocked) return;
      for (const name of names) {
        const old = avatarCache.get(name);
        rememberAvatar(name, old?.url || '', Date.now() + 10000);
        avatarQueue.delete(name);
      }
    } finally {
      avatarFetching = false;
      if (!token || blocked) avatarQueue.clear();
      else if (avatarQueue.size && !avatarTimer) avatarTimer = setTimeout(fetchAvatars, 100);
    }
  }
  function refreshAvatars() {
    syncAvatarIdentity();
    pruneAvatarQueue();
    if (document.hidden) return;
    for (const node of document.querySelectorAll('.playerAvatar')) {
      if (node._avatarSelf || ownName(node._avatarName)) {
        addAvatarImage(node, avatarURL());
        continue;
      }
      if (node._matchActor) {
        const u = window.matchAvatarFor?.(node._matchActor);
        if (validAvatar(u)) addAvatarImage(node, u);
        else if (node._avatarUrl) addAvatarImage(node, '');
        continue;
      }
      const n = node._avatarName;
      if (!token || blocked || !n) continue;
      const cached = avatarCache.get(n);
      if (cached && cached.expires > Date.now()) addAvatarImage(node, cached.url);
      else if (node.getClientRects().length) enqueueAvatar(n, node);
    }
  }
  window.makePlayerAvatar = (name, self = false, bot = false, localOnly = false, actor = null, seed = '') => {
    const node = document.createElement('span');
    node.className = bot ? 'playerAvatar playerAvatarBot' : 'playerAvatar';
    if (bot) node.textContent = gameLanguage === 'uk' ? 'БОТ' : 'BOT';
    node.setAttribute('aria-hidden', 'true');
    if (self) {
      node._avatarSelf = true;
      addAvatarImage(node, avatarURL());
      return node;
    }
    if (actor && !bot && !localOnly) {
      node._matchActor = { id: actor.id, name: String(name || ''), reportProof: actor.reportProof };
      addAvatarImage(node, window.matchAvatarFor?.(node._matchActor));
      return node;
    }
    syncAvatarIdentity();
    const normalized = normName(name);
    if (bot || localOnly || !token || blocked || !normalized) {
      if (!bot && !localOnly) addAvatarImage(node, seed);
      return node;
    }
    node._avatarName = normalized;
    if (ownName(normalized)) {
      addAvatarImage(node, avatarURL());
      return node;
    }
    const cached = avatarCache.get(normalized);
    if (cached && cached.expires > Date.now()) {
      addAvatarImage(node, cached.url);
      return node;
    }
    addAvatarImage(node, cached?.url || seed);
    enqueueAvatar(normalized, node);
    return node;
  };
  window.refreshMatchAvatars = refreshAvatars;
  window.refreshPlayerAvatars = refreshAvatars;
  setInterval(refreshAvatars, 10000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refreshAvatars();
  });
  let progressRefresh = null;
  async function refreshTrustedProgress() {
    if (guestMode || !token || blocked) return;
    const session = token;
    if (progressRefresh?.session === session) {
      // Подія, що надійшла після початку читання, може містити новішу ревізію.
      progressRefresh.pending = true;
      return progressRefresh.promise;
    }
    const cycle = {session, pending:true, promise:null};
    progressRefresh = cycle;
    cycle.promise = (async () => {
      try {
        while (cycle.pending && token === session && !blocked) {
          if (inFlight) await inFlight;
          if (token !== session || blocked) return;
          // Усі події до початку запиту об'єднуємо в один запит.
          cycle.pending = false;
          needsRebase = true;
          await flush();
        }
      } finally {
        if (progressRefresh === cycle) progressRefresh = null;
      }
    })();
    return cycle.promise;
  }

  const presenceRoot = root.replace(/account$/, 'presence');
  const presenceClient = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  let presenceBusy = false,
    lastPresenceAt = -Infinity,
    lastPresenceMode = '';
  let presenceRetryDelay = 0;
  function currentPresenceMode() {
    try {
      if (window.studioRangeSession) return 'range';
      if (state === 'menu') return 'menu';
      if (netActive) return 'online';
      return 'menu';
    } catch {
      return 'menu';
    }
  }
  async function presenceTick() {
    if (
      guestMode ||
      !started ||
      !profile ||
      blocked ||
      banScreen ||
      !configured ||
      presenceRoot === root ||
      navigator.onLine === false ||
      presenceBusy
    )
      return;
    const mode = currentPresenceMode(),
      battle_mode = mode === 'online' && typeof modeIndex === 'number' ? modeIndex : null,
      modeKey = mode + ':' + battle_mode,
      now = Date.now(),
      elapsed = now - lastPresenceAt;
    if (
      presenceRetryDelay
        ? elapsed < presenceRetryDelay
        : elapsed < 30000 && (modeKey === lastPresenceMode || elapsed < 5000)
    )
      return;
    presenceBusy = true;
    lastPresenceAt = now;
    lastPresenceMode = modeKey;
    try {
      await api(
        '',
        {
          action: 'ping',
          client: presenceClient,
          mode,
          battle_mode
        },
        token,
        false,
        presenceRoot
      );
      presenceRetryDelay = 0;
    } catch {
      presenceRetryDelay = Math.min(30000, presenceRetryDelay ? presenceRetryDelay * 2 : 5000);
    } finally {
      presenceBusy = false;
    }
  }
  setInterval(presenceTick, 2000);
  window.addEventListener('online', () => {
    lastPresenceAt = -Infinity;
    presenceTick();
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) presenceTick();
  });
  // Bearer доступний лише в замиканні акаунта. Передаємо його безпосередньо
  // через WSS на точну, довірену адресу офіційного relay; ніколи через приватний хост.
  function registerOfficialRelay(ws, id) {
    if (!(ws instanceof WebSocket) || ws.url !== 'wss://kubumix-server.onrender.com/ws' ||
      ws.readyState !== WebSocket.OPEN || !token || !profile || blocked || banScreen)
      return false;
    WebSocket.prototype.send.call(ws, JSON.stringify({ op: 'register', id, release: GAME_VERSION, ...(guestMode?{guestSession782:token}:{accountSession326:token}) }));
    return true;
  }
  window.accountService = Object.freeze({
    registerOfficialRelay,
    get isGuest(){return guestMode},
    refreshTrustedProgress,
    collection: async (payload) => {
      if (!token || blocked || banScreen) throw Error('unauthorized');
      return api('', payload, token, false, root.replace(/account$/, 'collection'));
    },
    adminSkinTicket501: async (peer) => {
      if (!canAdmin()) return '';
      try {
        return (
          (await api('', { action: 'issue', peer }, token, false, root.replace(/account$/, 'admin-skin')))
            .ticket || ''
        );
      } catch {
        return '';
      }
    },
    shop: async (payload) => {
      if (guestMode && payload?.action !== 'gift_list') throw Object.assign(Error('sign_in_required'), {code:403});
      if (String(payload?.action).startsWith('gift_admin_')) throw Error('forbidden');
      if (!token || blocked || banScreen) throw Error('unauthorized');
      const saved =
        payload.action === 'status' ||
        payload.action === 'premium_issue' ||
        payload.action === 'gift_list' ||
        payload.item?.startsWith('equipment:use:')
          ? true
          : await flush();
      if (payload.action === 'buy' && !saved) throw Error('progress_not_saved');
      return api('', payload, token, false, root.replace(/account$/, 'shop'));
    },
    clans: (data) => {
      if (!token || blocked || banScreen) return Promise.reject(Error('unauthorized'));
      return api('/api/clans', data, token, false, root.replace(/account$/, 'ranking')).then(result=>{if(!result?.error&&!['mine','list','ranking','detail','check'].includes(data?.action))window.KUBUMIXBrowserSession?.invalidateProfile();return result});
    },
    leaderboard: (sort, offset) =>
      api('/api/leaderboard', { sort, offset }, token, false, root.replace(/account$/, 'ranking')),
    adminRoles: (room, proofs) =>
      api('/api/admin-roles', { room, proofs }, '', false, root.replace(/account$/, 'ranking')),
    get signedIn() {
      return !!token && !!profile && !blocked && !banScreen;
    },
    get canAdmin() {
      return canAdmin();
    },
    reportTicket,
    submitReport,
    get profile() {
      return profile ? { ...profile } : null;
    },
    get status() {
      return status;
    },
    get progressSyncBlocked() {
      return progressConflict;
    },
    flush,
    rename,
    checkNickname,
    get renameCost() {
      return nicknameChangeCoinCost;
    },
    get renameFree() {
      return nicknameFreeChangesRemaining;
    },
    avatarURL,
    setAvatar
  });
})();
