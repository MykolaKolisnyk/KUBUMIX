// Спільні таблиці, повідомлення та картки кланів
'use strict';
(() => {
  const core = window.clanCore;
  const { emblems, tr, el, btn, api, account, num, clanThreshold, valid, emblemUrl, emblem,
    identityChanged, refreshOwn, beginRequest, cancelRequest } = core;
  const roleName = r => r === 'leader' ? tr("LEADER", "ЛІДЕР") : tr("MEMBER", "УЧАСНИК");
  function status(root, msg, warning = false) {
    const feedback = [...root.children].find(n => n.classList.contains('clanFeedback')) || el('div', 'clanFeedback');
    feedback.setAttribute('role', 'status');
    window.inlineState(feedback, warning ? 'warning' : 'error', msg);
    root.append(feedback);
  }
  function actions(...buttons) {
    const row = el('div', 'clanActions');
    row.append(...buttons);
    return row;
  }
  function state(root, heading, description = '', options = {}, ...buttons) {
    const card = window.uiState(options.kind || 'empty', heading, description, {
      icon: options.icon || 'navClan'
    });
    card.classList.add('clanEmptyState');
    if (buttons.length) card.append(actions(...buttons));
    root.append(card);
  }
  function sectionHeader(heading, count) {
    const head = el('div', 'clanSectionHeader');
    head.append(el('h3', '', heading));
    if (count !== undefined) head.append(el('span', 'clanCount', num(count)));
    return head;
  }
  function tablePanel(t, heading, count) {
    const panel = el('section', 'clanTablePanel');
    const scroll = el('div', 'clanTableScroll');
    scroll.append(t);
    if (heading) panel.append(sectionHeader(heading, count));
    panel.append(scroll);
    return panel;
  }
  // Зберігаємо навігацію видимою й не блимаємо станом завантаження за швидких запитів.
  function pendingState(root, current = () => root.isConnected) {
    const timer = setTimeout(() => {
      if (!current()) return;
      const indicator = window.uiState('loading', tr("LOADING", "ЗАВАНТАЖЕННЯ"));
      indicator.setAttribute('aria-label', tr("LOADING", "ЗАВАНТАЖЕННЯ"));
      indicator.classList.add('clanLoading');
      root.append(indicator);
    }, 180);
    return () => clearTimeout(timer);
  }
  const messages = () => ({
    offline: tr("NO INTERNET CONNECTION", "НЕМАЄ ІНТЕРНЕТ-З’ЄДНАННЯ"),
    unauthorized: tr("SIGN IN FIRST", "УВІЙДІТЬ В АКАУНТ"),
    insufficient_funds: tr("NOT ENOUGH KUBCOINS", "НЕДОСТАТНЬО КУБКОЇНІВ"),
    level_required: tr("LEVEL 10 REQUIRED", "ПОТРІБЕН 10-Й РІВЕНЬ"),
    name_taken: tr("NAME OR TAG ALREADY EXISTS", "НАЗВА АБО ТЕГ ВЖЕ ЗАЙНЯТІ"),
    invalid_details: tr("CHECK CLAN DETAILS", "ПЕРЕВІРТЕ ДАНІ КЛАНУ"),
    clan_full: tr("CLAN IS FULL", "КЛАН ЗАПОВНЕНИЙ"),
    already_member: tr("PLAYER IS ALREADY IN A CLAN", "ГРАВЕЦЬ УЖЕ В КЛАНІ"),
    capacity_limit: tr("MAXIMUM CAPACITY REACHED", "ДОСЯГНУТО МАКСИМАЛЬНОЇ МІСТКОСТІ"),
    transfer_required: tr("TRANSFER LEADERSHIP FIRST", "СПОЧАТКУ ПЕРЕДАЙТЕ ЛІДЕРСТВО"),
    confirmation_required: tr("CONFIRM THE CURRENT CLAN NAME BEFORE DELETING", "ПІДТВЕРДЬТЕ ПОТОЧНУ НАЗВУ КЛАНУ ПЕРЕД ВИДАЛЕННЯМ"),
    forbidden: tr("NO PERMISSION", "НЕДОСТАТНЬО ПРАВ")
  });
  const warningCodes = new Set(['unauthorized', 'insufficient_funds', 'level_required', 'name_taken', 'invalid_details', 'clan_full', 'already_member', 'capacity_limit', 'transfer_required', 'confirmation_required', 'forbidden']);
  function errorText(e) {
    return messages()[e?.message] || tr("UNABLE TO COMPLETE REQUEST. TRY AGAIN.", "НЕ ВДАЛОСЯ ВИКОНАТИ ЗАПИТ. СПРОБУЙТЕ ЩЕ РАЗ.");
  }
  function title(c) {
    const n = el('div', 'clanTitle');
    const t = el('div', 'clanTitleText');
    const meta = el('small');
    meta.append(el('span', 'clanUserTag', '[' + c.tag + ']'), ' ' + c.members + '/' + c.capacity);
    t.append(el('h3', 'clanUserName', c.name + ' [' + c.level + ']'), meta);
    n.append(emblem(c), t);
    return n;
  }
  function table(headers) {
    const t = el('table', 'clanTable');
    const r = t.createTHead().insertRow();
    for (const h of headers)r.append(el('th', '', h));
    return t;
  }
  function input(label, value, max, root, area = false) {
    const l = el('label', 'clanField'), i = el(area ? 'textarea' : 'input');
    l.append(el('span', 'clanFieldLabel', label));
    i.value = value || '';
    i.maxLength = max;
    l.append(i);
    root.append(l);
    return i;
  }
  const CLAN_RANK_PAGE = 100;
  function clanCatalogIdentity(c, action = null) {
    const node = action ? btn('', action, 'clanLink') : el('div', 'clanRankIdentity');
    const identity = el('div', 'clanTitleText');
    identity.append(el('strong', 'clanUserName', c.name), el('small', 'clanUserTag', '[' + c.tag + ']'));
    node.append(emblem(c), identity);
    return node;
  }
  function clanCatalogTable(withActions = false) {
    const headers = ['№', tr("CLAN", "КЛАН"), tr("LEVEL", "РІВЕНЬ"), tr("MEMBERS", "УЧАСНИКИ"), tr("EXPERIENCE", "ДОСВІД")];
    if (withActions) headers.push(tr("ACTIONS", "ДІЇ"));
    const t = table(headers);
    t.classList.add('clanCatalogTable');
    return t;
  }
  function clanCatalogRow(b, c, place, action = null) {
    const r = b.insertRow();
    r.insertCell().textContent = num(place);
    r.insertCell().append(clanCatalogIdentity(c, action));
    [c.level, c.members + '/' + c.capacity, num(c.xp)].forEach(v => r.insertCell().textContent = v);
    return r;
  }
  function clanCatalogPages(root, offset, total, onPage) {
    const pages = actions();
    if (offset > 0) pages.append(btn(tr("PREVIOUS", "НАЗАД"), () => onPage(Math.max(0, offset - CLAN_RANK_PAGE))));
    if (offset + CLAN_RANK_PAGE < total) pages.append(btn(tr("NEXT", "ДАЛІ"), () => onPage(offset + CLAN_RANK_PAGE)));
    if (pages.children.length) root.append(pages);
  }

  window.clanWidgets = Object.freeze({
    roleName, status, actions, state, sectionHeader, tablePanel, pendingState, warningCodes, errorText,
    title, table, input, CLAN_RANK_PAGE, clanCatalogIdentity, clanCatalogTable, clanCatalogRow, clanCatalogPages
  });
})();
