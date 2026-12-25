// Керування кланами, вступ, запрошення та налаштування
'use strict';
(() => {
  const core = window.clanCore;
  const { emblems, tr, el, btn, api, account, num, clanThreshold, valid, emblemUrl, emblem,
    identityChanged, refreshOwn, beginRequest, cancelRequest } = core;
  const { roleName, status, actions, state, sectionHeader, tablePanel, pendingState, warningCodes, errorText,
    title, table, input, CLAN_RANK_PAGE, clanCatalogIdentity, clanCatalogTable, clanCatalogRow, clanCatalogPages } = window.clanWidgets;
  let tab = 'mine', loading = false, serial = 0;
  const minCreateLevel = 10;
  const canCreateClan = () => Number(core.own?.playerLevel ?? window.accountService?.profile?.level ?? 0) >= minCreateLevel;
  const creationRequirement = () => tr("CLAN CREATION UNLOCKS AT LEVEL 10", "СТВОРЕННЯ КЛАНУ ДОСТУПНЕ З 10-ГО РІВНЯ");
  let catalogSearch = '', catalogSearchAccount = '';
  // Кеш стартових сторінок прив’язаний до акаунта. Після зміни клану дані оновлюються із сервера.
  const clanPages = new Map();
  let clanPagesEpoch = -1;
  function clanRead(action, args = {}) {
    identityChanged();
    const epoch = core.identityEpoch;
    if (clanPagesEpoch !== epoch) { clanPagesEpoch = epoch; clanPages.clear(); }
    const key = JSON.stringify([action, args]);
    const saved = clanPages.get(key);
    if (saved?.pending || (saved && saved.until > Date.now())) return saved.task;
    const entry = {pending: true, until: 0};
    entry.task = api({action, ...args}).then(value => {
      entry.until = Date.now() + 30000;
      return value;
    }).catch(error => { if (clanPages.get(key) === entry) clanPages.delete(key); throw error; })
      .finally(() => { entry.pending = false; });
    clanPages.set(key, entry);
    // Обмежуємо кеш пошуку: введення багатьох різних запитів не накопичує сторінки.
    if (clanPages.size > 48) {
      for (const [oldKey, saved] of clanPages) {
        if (!saved.pending && oldKey !== key) clanPages.delete(oldKey);
        if (clanPages.size <= 48) break;
      }
    }
    return entry.task;
  }
  function openTab(key, focus = '') {
    const next = key === 'list' ? 'list' : 'mine';
    if (next === tab && !focus) return;
    if (next !== tab) catalogSearch = '';
    tab = next;
    void render(false, false, focus);
  }
  async function mutate(data, root, after) {
    if (loading || !root.isConnected) return;
    loading = true;
    const a = identityChanged(), epoch = core.identityEpoch;
    const current = () => root.isConnected && !root.closest('[hidden]') &&
      identityChanged() === a && core.identityEpoch === epoch;
    const controls = [...root.querySelectorAll('button,input,textarea')].map(n => [n, n.disabled]);
    for (const [n] of controls) n.disabled = true;
    try {
      await api(data);
      clanPages.clear();
      if (identityChanged() !== a || core.identityEpoch !== epoch) return;
      core.invalidate();
      await refreshOwn(true);
      if (identityChanged() !== a || core.identityEpoch !== epoch) return;
      if (['create', 'expand'].includes(data.action)) void shopEconomy.refresh(true);
      if (!current()) return;
      if (after) await after(); else await render();
      return true;
    } catch (e) {
      if (current()) status(root, errorText(e), warningCodes.has(e?.message));
      return false;
    } finally {
      loading = false;
      for (const [n, disabled] of controls) n.disabled = disabled;
    }
  }
  function form(root, c = null) {
    if (!c && !canCreateClan()) {
      state(root, creationRequirement(), '', {}, btn(tr("FIND A CLAN", "ЗНАЙТИ КЛАН"), () => openTab('list'), 'mainMenuPrimary'));
      return;
    }
    const panel = el('section', 'clanPanel clanForm');
    panel.append(sectionHeader(c ? tr("CLAN SETTINGS", "НАЛАШТУВАННЯ КЛАНУ") : tr("CREATE A CLAN", "СТВОРИТИ КЛАН")));
    const columns = el('div', 'clanFormColumns');
    const fields = el('div', 'clanFormFields');
    const brand = el('div', 'clanFormBrand');
    columns.append(fields, brand);
    panel.append(columns);
    const name = input(tr("CLAN NAME", "НАЗВА КЛАНУ"), c?.name, 24, fields);
    const tag = input(tr("TAG", "ТЕГ"), c?.tag, 5, fields);
    tag.placeholder = 'ABC';
    tag.autocapitalize = 'characters';
    const nameStatus = el('small', 'clanAvailability');
    const tagStatus = el('small', 'clanAvailability');
    for (const [field, hint] of [[name, nameStatus], [tag, tagStatus]]) {
      hint.setAttribute('role', 'status');
      hint.setAttribute('aria-live', 'polite');
      field.parentElement.append(hint);
      field.autocomplete = 'off';
      field.spellcheck = false;
    }
    const desc = input(tr("DESCRIPTION", "ОПИС"), c?.description, 300, fields, true);
    let selected = c?.emblem || 'wolf';
    const grid = el('div', 'clanEmblemGrid');
    const preview = emblem({emblem: selected}, 'clanEmblemPreview');
    const previewCard = el('div', 'clanPreview');
    const previewCopy = el('div', 'clanPreviewCopy');
    const previewName = el('strong', '', name.value || tr("CLAN NAME", "НАЗВА КЛАНУ"));
    const previewTag = el('small', '', tag.value ? '[' + tag.value + ']' : '[TAG]');
    previewCopy.append(previewName, previewTag);
    previewCard.append(preview, previewCopy);
    function updatePreview() {
      previewName.classList.toggle('clanUserName', !!name.value.trim());
      previewTag.classList.toggle('clanUserTag', !!tag.value.trim());
      previewName.textContent = name.value.trim() || tr("CLAN NAME", "НАЗВА КЛАНУ");
      previewTag.textContent = tag.value.trim() ? '[' + tag.value.trim() + ']' : '[TAG]';
    }
    updatePreview();
    name.addEventListener('input', updatePreview);
    tag.addEventListener('input', updatePreview);
    const choose = e => {
      selected = e;
      preview.src = emblemUrl(e);
      [...grid.children].forEach((b, i) => {
        const active = emblems[i] === selected;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', String(active));
      });
    };
    const emblemNames = [
      ["WOLF", "ВОВК"], ["EAGLE", "ОРЕЛ"], ["BEAR", "ВЕДМІДЬ"], ["FOX", "ЛИСИЦЯ"],
      ["SKULL", "ЧЕРЕП"], ["LIGHTNING", "БЛИСКАВКА"], ["MOUNTAIN", "ГОРИ"], ["FORTRESS", "ФОРТЕЦЯ"],
      ["DRAGON", "ДРАКОН"], ["EYE", "ОКО"], ["HELMET", "ШОЛОМ"], ["SHOVELS", "ЛОПАТИ"]
    ];
    for (const [i, e] of emblems.entries()) {
      const b = btn('', () => choose(e));
      b.title = tr(...emblemNames[i]);
      b.setAttribute('aria-label', b.title);
      b.append(emblem({emblem: e}));
      grid.append(b);
    }
    brand.append(el('h4', 'clanFieldLabel', tr("CLAN EMBLEM", "ЕМБЛЕМА КЛАНУ")), previewCard, grid);
    const upload = el('input', 'clanUpload');
    upload.type = 'file';
    upload.accept = 'image/png,image/jpeg,image/webp';
    upload.hidden = true;
    const uploadBtn = btn(tr("UPLOAD EMBLEM", "ЗАВАНТАЖИТИ ЕМБЛЕМУ"), () => upload.click(), 'mainMenuSecondary');
    upload.onchange = async () => {
      const f = upload.files[0];
      if (!f) return;
      try {
        if (f.size > 8 * 1024 * 1024) throw Error();
        const bmp = await createImageBitmap(f);
        const cv = document.createElement('canvas');
        cv.width = cv.height = 128;
        const ctx = cv.getContext('2d');
        const scale = Math.min(128 / bmp.width, 128 / bmp.height);
        const w = bmp.width * scale, h = bmp.height * scale;
        ctx.drawImage(bmp, (128 - w) / 2, (128 - h) / 2, w, h);
        bmp.close();
        const url = cv.toDataURL('image/webp', .85);
        if (url.length > 65536) throw Error();
        choose(url);
      } catch {
        status(panel, tr("INVALID IMAGE", "НЕКОРЕКТНЕ ЗОБРАЖЕННЯ"), true);
      }
      upload.value = '';
    };
    brand.append(actions(uploadBtn), upload);
    choose(selected);
    const footer = el('div', 'clanFormFooter');
    if (!c) footer.append(el('span', 'clanHint', tr("LEVEL 10 REQUIRED, 20 MEMBER SLOTS INCLUDED", "ПОТРІБЕН 10-Й РІВЕНЬ, 20 МІСЦЬ ДЛЯ УЧАСНИКІВ")));
    const a = identityChanged(), epoch = core.identityEpoch;
    const current = () => panel.isConnected && !panel.closest('[hidden]') &&
      identityChanged() === a && core.identityEpoch === epoch;
    const values = () => [name.value.trim(), tag.value.trim().toUpperCase()];
    let sequence = 0, timer, checked = '', failed = false;
    const touched = new Set();
    function fieldStatus(field, hint, state, message = '') {
      hint.dataset.state = state;
      if (state === 'checking') window.gameLoading.inline(hint, message);
      else {
        hint.textContent = message;
        hint.classList.remove('inlineState');
        delete hint.dataset.kind;
      }
      hint.hidden = !message;
      field.setAttribute('aria-invalid', String(state === 'invalid'));
    }
    function validateAvailability() {
      clearTimeout(timer);
      const id = ++sequence, [cleanName, cleanTag] = values();
      checked = '';
      failed = false;
      submit.disabled = true;
      const initialName = c?.name || '', initialTag = c?.tag || '';
      const changedName = cleanName !== initialName, changedTag = cleanTag !== initialTag;
      const validName = Array.from(cleanName).length >= 3 && Array.from(cleanName).length <= 24 &&
        /^[\p{L}\p{N} _.-]+$/u.test(cleanName);
      const validTag = /^[A-Z0-9]{2,5}$/.test(cleanTag);
      const checkName = changedName && validName, checkTag = changedTag && validTag;
      const checking = tr("CHECKING AVAILABILITY…", "ПЕРЕВІРКА ДОСТУПНОСТІ…");
      function pending(field, hint, changed, valid, check, invalidMessage) {
        if (check) fieldStatus(field, hint, 'checking', checking);
        else if (!valid && (changed || touched.has(field))) fieldStatus(field, hint, 'invalid', invalidMessage);
        else fieldStatus(field, hint, 'idle');
      }
      pending(name, nameStatus, changedName, validName, checkName,
        tr("3–24 LETTERS, DIGITS, SPACES, _ . -", "3–24 СИМВОЛИ: ЛІТЕРИ, ЦИФРИ, ПРОБІЛИ, _ . -"));
      pending(tag, tagStatus, changedTag, validTag, checkTag,
        tr("2–5 LATIN LETTERS OR DIGITS", "2–5 ЛАТИНСЬКИХ ЛІТЕР АБО ЦИФР"));
      const approve = () => {
        checked = JSON.stringify([cleanName, cleanTag]);
        if (!loading) submit.disabled = false;
      };
      // Незмінний наявний ідентифікатор не потребує повідомлення про доступність чи додаткового запиту. Остаточну унікальність перевіряє RPC оновлення.
      if (!checkName && !checkTag) {
        if (validName && validTag && c && !changedName && !changedTag) approve();
        return;
      }
      // API перевіряє два коректні рядки незалежно. Для незавершеного поля використовуємо валідний заповнювач і ігноруємо його результат. Підтвердити можна лише точні введені коректні значення.
      const queryName = validName ? cleanName : (initialName || 'Clan');
      const queryTag = validTag ? cleanTag : (initialTag || 'ABC');
      timer = setTimeout(async () => {
        if (!current() || id !== sequence) return;
        try {
          const result = await api({action: 'check', name: queryName, tag: queryTag, ...(c ? {clanId: c.id} : {})});
          if (!current() || id !== sequence) return;
          if (typeof result?.nameAvailable !== 'boolean' || typeof result?.tagAvailable !== 'boolean') throw Error();
          if (checkName) fieldStatus(name, nameStatus, result.nameAvailable ? 'available' : 'invalid', result.nameAvailable
            ? tr("CLAN NAME IS AVAILABLE", "НАЗВА КЛАНУ ВІЛЬНА")
            : tr("CLAN NAME IS ALREADY TAKEN", "НАЗВА КЛАНУ ВЖЕ ЗАЙНЯТА"));
          if (checkTag) fieldStatus(tag, tagStatus, result.tagAvailable ? 'available' : 'invalid', result.tagAvailable
            ? tr("CLAN TAG IS AVAILABLE", "ТЕГ КЛАНУ ВІЛЬНИЙ")
            : tr("CLAN TAG IS ALREADY TAKEN", "ТЕГ КЛАНУ ВЖЕ ЗАЙНЯТИЙ"));
          if (validName && validTag && result.nameAvailable && result.tagAvailable) approve();
        } catch {
          if (!current() || id !== sequence) return;
          failed = true;
          const message = tr("COULD NOT CHECK AVAILABILITY. TRY AGAIN.", "НЕ ВДАЛОСЯ ПЕРЕВІРИТИ. СПРОБУЙТЕ ЩЕ РАЗ.");
          if (checkName) fieldStatus(name, nameStatus, 'invalid', message);
          if (checkTag) fieldStatus(tag, tagStatus, 'invalid', message);
        }
      }, 300);
    }
    const submit = btn(c ? tr("SAVE", "ЗБЕРЕГТИ") : tr("CREATE CLAN", "СТВОРИТИ КЛАН"), async () => {
      const [cleanName, cleanTag] = values();
      if (!c && !canCreateClan()) { status(panel, creationRequirement(), true); return; }
      if (!current() || loading || checked !== JSON.stringify([cleanName, cleanTag])) {
        if (current() && !loading) validateAvailability();
        return;
      }
      const ok = await mutate({
        action: c ? 'update' : 'create',
        name: cleanName,
        tag: cleanTag,
        description: desc.value,
        emblem: selected,
        requestId: crypto.randomUUID()
      }, panel, async () => {
        tab = 'mine';
        await render();
      });
      if (!ok && current()) validateAvailability();
    }, 'mainMenuPrimary');
    if (!c) submit.append(shopCoinPrice(75, 'clanPrice'));
    if (c && core.own?.role === 'leader' && String(core.own?.clan?.id) === String(c.id)) {
      const remove = btn(tr("DELETE CLAN", "ВИДАЛИТИ КЛАН"), async () => {
        if (!current() || loading || core.own?.role !== 'leader' || String(core.own?.clan?.id) !== String(c.id)) return;
        if (!confirm(tr(
          "DELETE CLAN \"" + c.name + "\"? ALL MEMBERS WILL LEAVE THE CLAN, CLAN XP AND REQUESTS WILL BE LOST. KUBCOINS WILL NOT BE REFUNDED. THIS CANNOT BE UNDONE.",
          "ВИДАЛИТИ КЛАН «" + c.name + "»? УСІ УЧАСНИКИ ПОКИНУТЬ КЛАН, ДОСВІД КЛАНУ ТА ЗАЯВКИ БУДЕ ВТРАЧЕНО. КУБКОЇНИ НЕ ПОВЕРТАЮТЬСЯ. ДІЮ НЕМОЖЛИВО СКАСУВАТИ."
        ))) return;
        const ok = await mutate({action: 'delete', clanId: c.id, confirmName: c.name}, panel, async () => {
          tab = 'mine';
          await render();
        });
        if (!ok && current()) validateAvailability();
      }, 'mainMenuSecondary clanDelete');
      footer.append(remove);
    }
    footer.append(actions(submit));
    panel.append(footer);
    root.append(panel);
    for (const field of [name, tag]) {
      field.addEventListener('input', () => { touched.add(field); validateAvailability(); });
      field.addEventListener('focus', () => { if (failed) validateAvailability(); });
    }
    validateAvailability();
  }
  // Стан заявки визначає сервер; запрошення не замінюємо повторною заявкою.
  function joinControl(c, root, after) {
    if (!core.own || core.own.clan) return null;
    const request = core.own.requests?.find(q => String(q.clan?.id) === String(c.id));
    if (request?.kind === 'application') {
      return el('span', 'clanJoinState', tr("APPLICATION SENT", "ЗАЯВКУ ПОДАНО"));
    }
    if (request?.kind === 'invitation') {
      return btn(tr("VIEW INVITATION", "ПЕРЕГЛЯНУТИ ЗАПРОШЕННЯ"), () => openTab('mine', 'requests'), 'clanJoinButton');
    }
    if (Number(c.members) >= Number(c.capacity)) {
      return el('span', 'clanJoinState', tr("CLAN IS FULL", "КЛАН ЗАПОВНЕНИЙ"));
    }
    return btn(tr("SUBMIT APPLICATION", "ПОДАТИ ЗАЯВКУ"), () => mutate({action: 'apply', clanId: c.id}, root, after), 'mainMenuPrimary clanJoinButton');
  }
  async function detail(root, id, manage = false) {
    const current = beginRequest(root);
    root.replaceChildren();
    const stopPending = pendingState(root, current);
    try {
      // Профіль клану не запускає опитування заявок; повторний перегляд використовує кеш.
      const d = await clanRead('detail', {clanId: id});
      stopPending();
      if (!current()) return;
      root.replaceChildren();
      if (!d.clan) {
        state(root, tr("CLAN NOT FOUND", "КЛАН НЕ ЗНАЙДЕНО"));
        return;
      }
      const c = d.clan, me = core.own?.role;
      const summary = el('div', 'clanPanel clanSummary');
      summary.append(title(c));
      if (c.description) summary.append(el('p', 'clanDescription', c.description));
      const xp = el('div', 'clanProgress');
      const progressLabel = el('div', 'clanProgressLabel');
      progressLabel.append(el('strong', '', tr("CLAN XP", "ДОСВІД КЛАНУ")), el('span', '', num(c.xp) + (c.level < 100 ? '/' + num(clanThreshold(c.level + 1)) : '')));
      const track = el('div', 'clanProgressTrack');
      const fill = el('div', 'clanProgressFill');
      const base = clanThreshold(c.level);
      const next = clanThreshold(c.level + 1);
      fill.style.width = (c.level >= 100 ? 100 : Math.max(0, Math.min(100, 100 * (c.xp - base) / (next - base)))) + '%';
      track.append(fill);
      xp.append(progressLabel, track);
      summary.append(xp);
      const controls = actions();
      summary.append(controls);
      if (manage && me === 'leader') {
        if (c.capacity < 50) {
          const price = 20 + (c.capacity - 20) * 2;
          const expand = btn(tr("EXPAND +5", "РОЗШИРИТИ +5"), () => mutate({action: 'expand', requestId: crypto.randomUUID()}, summary), 'mainMenuPrimary');
          expand.append(shopCoinPrice(price, 'clanPrice'));
          expand.setAttribute('aria-label', tr("EXPAND +5 FOR ", "РОЗШИРИТИ +5 ЗА ") + price + tr(" KUBCOINS", " КУБКОЇНІВ"));
          controls.append(expand);
        }
        controls.append(btn(tr("SETTINGS", "НАЛАШТУВАННЯ"), () => {
          root.replaceChildren();
          root.append(btn(tr("BACK", "НАЗАД"), () => detail(root, id, true), 'clanBack'));
          form(root, c);
        }));
      }
      if (manage && me !== 'leader')controls.append(btn(tr("LEAVE CLAN", "ВИЙТИ З КЛАНУ"), () => {
        if (confirm(tr("LEAVE THIS CLAN?", "ВИЙТИ З ЦЬОГО КЛАНУ?")))mutate({action: 'leave'}, summary);
      }));
      if (!manage) {
        const join = joinControl(c, summary, () => detail(root, id, String(core.own?.clan?.id) === String(id)));
        if (join) controls.append(join);
      }
      root.append(summary);
      const canManageMembers = manage && me === 'leader';
      const headers = [tr("PLAYER", "ГРАВЕЦЬ"), tr("LEVEL", "РІВЕНЬ"), tr("STATUS", "СТАТУС"), tr("CLAN XP", "ДОСВІД КЛАНУ")];
      if (canManageMembers) headers.push(tr("ACTIONS", "ДІЇ"));
      const t = table(headers);
      t.classList.add('clanMemberTable');
      const body = t.createTBody();
      for (const p of d.members) {
        const r = body.insertRow();
        const nick = r.insertCell();
        nick.dataset.preserveCase = '';
        nick.textContent = p.nickname;
        [p.level, roleName(p.role), num(p.xp)].forEach(v => r.insertCell().textContent = v);
        if (!canManageMembers) continue;
        const controls = r.insertCell();
        if (String(p.playerId) === account() || p.role === 'leader') continue;
        controls.append(btn(tr("REMOVE", "ВИКЛЮЧИТИ"), () => {
          if (confirm(tr("REMOVE PLAYER?", "ВИКЛЮЧИТИ ГРАВЦЯ?"))) mutate({action: 'kick', playerId: p.playerId}, root);
        }));
        if (me === 'leader') {
          controls.append(
            btn(tr("TRANSFER", "ПЕРЕДАТИ"), () => {
              if (confirm(tr("TRANSFER CLAN LEADERSHIP?", "ПЕРЕДАТИ ЛІДЕРСТВО КЛАНУ?"))) mutate({action: 'transfer', playerId: p.playerId}, root);
            })
          );
        }
      }
      if (canManageMembers && tab === 'mine') leaderRequests(root, id, d.requests || []);
      root.append(tablePanel(t, tr("MEMBERS", "УЧАСНИКИ")));

    } catch (e) {
      stopPending();
      if (!current()) return;
      root.replaceChildren();
      status(root, errorText(e), warningCodes.has(e?.message));
    }
  }
  // Заявки та запрошення лідера є частиною власного клану.
  function leaderRequests(root, id, initial) {
    const region = el('section', 'clanRequestsRegion');
    region.dataset.clanRequests = '';
    root.append(region);
    const current = beginRequest(region);
    const panel = el('div', 'clanPanel');
    const inviteRow = el('div', 'clanInviteRow');
    const idInput = input(tr("PLAYER ID", "ID ГРАВЦЯ"), '', 16, inviteRow);
    idInput.inputMode = 'numeric';
    inviteRow.append(btn(tr("INVITE", "ЗАПРОСИТИ"), () => mutate({action: 'invite', playerId: idInput.value.trim()}, root), 'mainMenuPrimary'));
    panel.append(inviteRow);
    region.append(panel);
    let signature = JSON.stringify(initial);
    function paintRequests(list) {
      // Форма запрошення доступна лідеру завжди, списки — лише коли є записи.
      for (const node of region.querySelectorAll('[data-clan-request-list]')) node.remove();
      for (const [kind, heading] of [
        ['application', tr("JOIN APPLICATIONS", "ЗАЯВКИ НА ВСТУП")],
        ['invitation', tr("SENT INVITATIONS", "НАДІСЛАНІ ЗАПРОШЕННЯ")]
      ]) {
        const items = list.filter(q => q.kind === kind);
        if (!items.length) continue;
        const requestList = el('section', 'clanPanel clanRequestList');
        requestList.dataset.clanRequestList = kind;
        requestList.append(sectionHeader(heading));
        for (const q of items) {
          const row = el('div', 'clanRequest');
          row.append(el('strong', 'clanUserName', q.nickname));
          const buttons = actions();
          if (kind === 'application') buttons.append(btn(tr("ACCEPT", "ПРИЙНЯТИ"), () => mutate({action: 'approve', playerId: q.playerId}, root), 'mainMenuPrimary'));
          buttons.append(btn(kind === 'application' ? tr("REJECT", "ВІДХИЛИТИ") : tr("CANCEL", "СКАСУВАТИ"), () => mutate({action: 'reject', playerId: q.playerId}, root), 'mainMenuSecondary'));
          row.append(buttons);
          requestList.append(row);
        }
        region.append(requestList);
      }
    }
    // Один послідовний запит раз на 30 с лише у видимій вкладці лідера.
    // Не перебудовуємо поле запрошення та не повторюємо запит після виходу.
    const active = () => current() && panel.isConnected && tab === 'mine' &&
      core.own?.role === 'leader' && String(core.own?.clan?.id) === String(id);
    async function refresh() {
      if (!active()) return;
      if (!document.hidden && !loading) {
        try {
          const result = await clanRead('detail', {clanId: id});
          if (active() && !loading) {
            const list = result.requests || [];
            const next = JSON.stringify(list);
            if (next !== signature) { signature = next; paintRequests(list); }
          }
        } catch {
          // За тимчасової помилки зберігаємо останній підтверджений список.
        }
      }
      if (active()) setTimeout(refresh, 30000);
    }
    paintRequests(initial);
    if (active()) setTimeout(refresh, 30000);
  }
  async function listing(root, offset = 0) {
    if (catalogSearchAccount !== account()) { catalogSearchAccount = account(); catalogSearch = ''; }
    root.replaceChildren();
    const searchPanel = el('div', 'clanCatalogSearch menuSectionToolbar');
    const field = el('input');
    field.value = catalogSearch;
    field.maxLength = 40;
    field.setAttribute('aria-label', tr("SEARCH CLANS", "ПОШУК КЛАНІВ"));
    const searchField = el('label', 'clanField menuToolbarSearch');
    searchField.append(field);
    searchPanel.append(searchField);
    field.type = 'search';
    field.placeholder = tr("NAME OR TAG", "НАЗВА АБО ТЕГ");
    field.autocomplete = 'off';
    field.spellcheck = false;
    const results = el('div', 'clanCatalogResults');
    const pageRoot = root.parentElement;
    pageRoot.querySelector(':scope > .clanCatalogSearch')?.remove();
    pageRoot.insertBefore(searchPanel, root);
    root.append(results);
    let timer, page = offset;
    const showPage = async (wanted = 0) => {
      page = wanted;
      const query = catalogSearch.trim();
      const current = beginRequest(results);
      results.replaceChildren();
      const stopPending = pendingState(results, current);
      try {
        const d = await clanRead('list', {offset: page, ...(query ? {search: query} : {})});
        stopPending();
        if (!current()) return;
        results.replaceChildren();
        if (!d.clans.length) {
          if (page > 0) return showPage(0);
          state(results, query ? tr("NO CLANS FOUND", "КЛАНІВ НЕ ЗНАЙДЕНО") : tr("NO CLANS YET", "ПОКИ НЕМАЄ КЛАНІВ"), '', {icon: 'navClan'},
            ...(query || core.own?.clan || !canCreateClan() ? [] : [btn(tr("CREATE CLAN", "СТВОРИТИ КЛАН"), () => openTab('mine', 'create'), 'mainMenuPrimary')]));
          return;
        }
        const canJoin = !!core.own && !core.own.clan;
        const t = clanCatalogTable(canJoin), b = t.createTBody();
        if (canJoin) t.classList.add('clanJoinCatalog');
        for (const [i, c] of d.clans.entries()) {
          const row = clanCatalogRow(b, c, page + i + 1, () => {
            clearTimeout(timer);
            cancelRequest(results);
            searchPanel.remove();
            root.replaceChildren();
            const back = btn(tr("BACK", "НАЗАД"), () => listing(root, page), 'clanBack');
            const body = el('div', 'clanDetail');
            root.append(back, body);
            detail(body, c.id, false);
          });
          if (canJoin) {
            const cell = row.insertCell();
            const join = joinControl(c, root, () => showPage(page));
            if (join) cell.append(join);
          }
        }
        results.append(tablePanel(t));
        clanCatalogPages(results, page, d.total, showPage);
      } catch (e) {
        stopPending();
        if (!current()) return;
        results.replaceChildren();
        state(results, errorText(e), '', {kind: navigator.onLine === false ? 'offline' : 'error', icon: 'warning'},
          btn(tr("RETRY", "ПОВТОРИТИ"), () => showPage(page), 'mainMenuSecondary'));
      }
    };
    field.addEventListener('input', () => {
      catalogSearch = field.value;
      cancelRequest(results);
      results.replaceChildren();
      clearTimeout(timer);
      timer = setTimeout(() => { if (results.isConnected && !root.closest('[hidden]')) void showPage(0); }, 250);
    });
    await showPage(offset);
  }
  function personalRequests(body, data) {
    body.querySelector(':scope > [data-personal-clan-requests]')?.remove();
    if (!data || data.clan) return;
    const list = Array.isArray(data.requests) ? data.requests.filter(q => q?.clan?.id != null) : [];
    const invitations = list.filter(q => q.kind === 'invitation');
    const applications = list.filter(q => q.kind === 'application');
    if (!invitations.length && !applications.length) return;
    const region = el('div', 'clanRequestsRegion');
    region.dataset.personalClanRequests = '';
    region.dataset.clanRequests = '';
    for (const [items, heading, invitation] of [
      [invitations, tr("CLAN INVITATIONS", "ЗАПРОШЕННЯ ДО КЛАНІВ"), true],
      [applications, tr("YOUR APPLICATIONS", "ВАШІ ЗАЯВКИ"), false]
    ]) {
      if (!items.length) continue;
      const panel = el('section', 'clanPanel clanPersonalRequests');
      panel.append(sectionHeader(heading));
      for (const q of items) {
        const row = el('div', 'clanInvitation');
        const identity = el('div', 'clanTitle');
        const copy = el('div', 'clanTitleText');
        const name = el('strong', 'clanRequestIdentity');
        name.dataset.noTranslate = '';
        name.textContent = q.clan.name + (q.clan.tag ? ' (' + q.clan.tag + ')' : '') +
          (Number.isInteger(q.clan.level) ? ' [' + q.clan.level + ']' : '');
        copy.append(name);
        if (!invitation) copy.append(el('small', 'clanJoinState', tr("AWAITING REVIEW", "ОЧІКУЄ РОЗГЛЯДУ")));
        identity.append(emblem(q.clan), copy);
        const buttons = actions();
        if (invitation) buttons.append(btn(tr("ACCEPT", "ПРИЙНЯТИ"), () => mutate({action: 'accept', clanId: q.clan.id}, region), 'mainMenuPrimary'));
        buttons.append(btn(invitation ? tr("REJECT", "ВІДХИЛИТИ") : tr("CANCEL", "СКАСУВАТИ"), () => mutate({action: 'cancel', clanId: q.clan.id}, region), 'mainMenuSecondary'));
        row.append(identity, buttons);
        panel.append(row);
      }
      region.append(panel);
    }
    // Без порожнього контейнера, перед формою створення або пошуку клану.
    body.prepend(region);
  }
  function invitationBadge(root, data) {
    const button = root.querySelector('[data-clan-mine-tab]');
    if (!button) return;
    button.querySelector('.clanInvitationBadge')?.remove();
    const count = data && !data.clan && Array.isArray(data.requests)
      ? data.requests.filter(q => q?.kind === 'invitation' && q?.clan?.id != null).length : 0;
    if (!count) return;
    const badge = el('span', 'clanInvitationBadge', String(count));
    badge.dataset.noTranslate = '';
    badge.title = tr("CLAN INVITATIONS", "ЗАПРОШЕННЯ ДО КЛАНІВ");
    button.append(badge);
  }
  // Використовуємо штатне оновлення mine, не додаючи опитування API.
  document.addEventListener('clan-own-requests-changed', () => {
    const root = document.getElementById('page-clans');
    if (!root || root.closest('[hidden]') || loading) return;
    invitationBadge(root, core.own);
    const body = root.querySelector(':scope > .clanBody');
    if (tab === 'mine' && body?.querySelector(':scope > .clanCreation')) {
      if (core.own?.clan) void render();
      else {
        const creation = body.querySelector(':scope > .clanCreation');
        if (creation?.dataset.canCreate !== String(canCreateClan())) void render();
        else personalRequests(body, core.own);
      }
    }
  });
  async function render(force = false, entering = false, focus = '') {
    const root = document.getElementById('page-clans');
    if (!root) return;
    identityChanged();
    if (force) clanPages.clear();
    const ticket = ++serial, a = account(), epoch = core.identityEpoch;
    const layout = document.getElementById('clans-content-template').content.cloneNode(true);
    const tabs = layout.querySelector('nav'), body = layout.querySelector('.clanBody');
    // Відрізняємо перехід між вкладками від оновлення членства/списку кланів.
    const changedTab = entering || (root.dataset.renderedClanTab && root.dataset.renderedClanTab !== tab);
    const previousBody = root.querySelector('.clanBody');
    const savedScroll = !changedTab && !focus && previousBody ?
      [root.scrollTop, root.scrollLeft, previousBody.scrollTop, previousBody.scrollLeft] : null;
    root.replaceChildren(layout);
    root.dataset.renderedClanTab = tab;
    if (changedTab) root.scrollTop = root.scrollLeft = body.scrollTop = body.scrollLeft = 0;
    const reveal = () => {
      if (ticket !== serial) return;
      if (changedTab) window.menuUiMotion?.enterMenuContent(body, 'clans');
      else if (savedScroll) [root.scrollTop, root.scrollLeft, body.scrollTop, body.scrollLeft] = savedScroll;
    };
    for (const [key, label] of [['mine', tr("MY CLAN", "МІЙ КЛАН")], ['list', tr("ALL CLANS", "УСІ КЛАНИ")]]) {
      const b = tabs.querySelector(key === 'mine' ? '[data-clan-mine-tab]' : '[data-clan-list-tab]');
      b.textContent = label;
      b.onclick = () => openTab(key);
      b.classList.toggle('active', tab === key);
    }
    if (!account()) {
      if(window.accountService?.isGuest)tabs.hidden=true;
      state(body, tr("SIGN IN TO JOIN CLANS", "УВІЙДІТЬ В АКАУНТ, ЩОБ ВСТУПАТИ ДО КЛАНІВ"));
      reveal();
      return;
    }
    if (navigator.onLine === false) {
      state(body, tr("NO INTERNET CONNECTION", "НЕМАЄ ІНТЕРНЕТ-З’ЄДНАННЯ"), '', {kind: 'offline', icon: 'warning'},
        btn(tr("RETRY", "ПОВТОРИТИ"), () => render(true), 'mainMenuSecondary'));
      reveal();
      return;
    }
    const stopPending = pendingState(body);
    const data = await refreshOwn(force);
    stopPending();
    if (ticket !== serial || !body.isConnected || body.closest('[hidden]') ||
        identityChanged() !== a || core.identityEpoch !== epoch) return;
    body.replaceChildren();
    if (!data) {
      state(body, tr("CLANS UNAVAILABLE", "КЛАНИ НЕДОСТУПНІ"), '', {kind: 'error', icon: 'warning'},
        btn(tr("RETRY", "ПОВТОРИТИ"), () => render(true), 'mainMenuSecondary'));
      reveal();
      return;
    }
    invitationBadge(root, data);
    if (tab === 'list') {
      await listing(body);
    } else if (data.clan) {
      await detail(body, data.clan.id, true);
    } else {
      const creation = el('section', 'clanCreation');
      creation.dataset.canCreate = String(canCreateClan());
      body.append(creation);
      const showCreate = () => {
        if (!canCreateClan()) { showIntro(); return; }
        creation.replaceChildren();
        creation.append(btn(tr("BACK", "НАЗАД"), showIntro, 'clanBack'));
        form(creation);
      };
      const showIntro = () => {
        creation.replaceChildren();
        const allowed = canCreateClan();
        state(creation, tr("YOU ARE NOT IN A CLAN YET", "ВИ ЩЕ НЕ ПЕРЕБУВАЄТЕ В КЛАНІ"), allowed ? '' : creationRequirement(), {},
          btn(tr("FIND A CLAN", "ЗНАЙТИ КЛАН"), () => openTab('list'), 'mainMenuPrimary'),
          ...(allowed ? [btn(tr("CREATE A CLAN", "СТВОРИТИ КЛАН"), showCreate, 'mainMenuSecondary')] : []));
      };
      if (focus === 'create') showCreate(); else showIntro();
      personalRequests(body, data);
    }
    if (focus === 'requests' && ticket === serial) body.querySelector('[data-clan-requests]')?.scrollIntoView({block: 'nearest'});
    reveal();
  }
  // Стан власного клану, включно із запрошеннями, готовий до входу у вкладку.
  window.preloadClanList = () => Promise.allSettled([
    clanRead('list', {offset: 0}),
    refreshOwn().then(data => data?.clan ? clanRead('detail', {clanId: data.clan.id}) : null)
  ]);
  window.paintClans = (entering = false) => {
    if (entering) { tab = 'mine'; catalogSearch = ''; }
    return render(false, entering);
  };
  // При зміні мережі оновлюємо лише відкритий розділ; поточні запити стають неактуальними.
  for (const event of ['offline', 'online']) window.addEventListener(event, () => {
    const root = document.getElementById('page-clans');
    if (root && !root.closest('[hidden]') && !loading) void render(event === 'online');
  });
  document.addEventListener('game-language-changed', () => {
    if (document.getElementById('page-clans')?.hidden === false)void render();
  });
})();
