// Центр повідомлень та його інтерфейс.

'use strict';
(() => {
  const tr = (en, uk) => gameText(en, uk),
    el = (tag, cls = '', txt = '') => {
      const e = document.createElement(tag);
      e.className = cls || 'notificationNode';
      e.textContent = txt;
      return e;
    };
  const button = (txt, fn, cls = 'notificationButton') => {
    const b = el('button', cls, txt);
    b.type = 'button';
    b.onclick = fn;
    return b;
  };
  const verified = () => {
    const b = el('span', 'notificationVerified');
    b.append(
      window.createGameIcon('notificationVerified', tr("VERIFIED KUBUMIX CHANNEL", "ПЕРЕВІРЕНИЙ КАНАЛ KUBUMIX"))
    );
    return b;
  };
  const identity = () => String(window.accountService?.profile?.playerId || 'signed-out');
  let owner = '',



    latest = 0,
    remote = [],
    unread = 0,
    more = false,
    busy = false,
    hasLoaded = false,
    problem = false,
    last = 0,
    epoch = 0,
    trigger = null,
    markBusy = false,
    officialMenu = null, selectedSender = null, systemItems = [];
  const positive = (n) => Number.isSafeInteger(n) && n > 0;
  const visible = () => remote;
  function syncIdentity() {
    const id = identity();
    if (owner === id) return;
    owner = id;
    selectedSender = null;
    systemItems = [];
    officialMenu = null;
    epoch++;
    busy = markBusy = false;
    last = 0;
    hasLoaded = false;
    problem = false;


    latest = 0;
    remote = [];
    unread = 0;
    more = false;
  }
  function paintBadge() {
    if (!trigger) return;
    syncIdentity();
    const count =
        unread + systemItems.filter(n => !n.read).length,
      badge = trigger.querySelector('.notificationBadge');
    badge.hidden = !count;
    badge.textContent = count > 99 ? '99+' : String(count);
    trigger.title = trigger.ariaLabel = tr("NOTIFICATIONS", "СПОВІЩЕННЯ") + (count ? ' (' + count + ')' : '');
  }
  const isRead = (n) => !!n.read;
  const api = (payload) => window.accountService.notifications(payload);
  function pageValid(v) {
    if (!Array.isArray(v?.items) || v.error) throw Error('invalid_inbox');
    return v;
  }
  function applyPage(v, older = false) {
    pageValid(v);
    if (hasLoaded && !older && v.items.some((n) => positive(n.id) && n.id > latest))
      incomingSound();
    hasLoaded = true;
    const map = new Map((older ? remote : []).map((n) => [n.id, n]));
    for (const n of v.items) if (positive(n.id)) map.set(n.id, { ...n, sender: 'game', source: 'remote' });
    remote = [...map.values()].sort((a, b) => b.id - a.id);
    latest = Math.max(latest, positive(v.latest_id) ? v.latest_id : 0, ...remote.map((n) => n.id));
    unread = Math.max(0, Number(v.unread) || 0);
    more = !!v.more;
  }
  async function collectPages(first, target, older = false) {
    let page = pageValid(first),
      items = page.items.filter((n) => positive(n.id)),
      seen = new Set(items.map((n) => n.id)),
      remaining = !!page.more;
    let count = 0;
    while (remaining && items.length && count++ < 12) {
      const before = Math.min(...items.map((n) => n.id));
      if (items.length >= target) break;
      const next = pageValid(await api({ action: 'list', before })),
        olderItems = next.items.filter((n) => positive(n.id) && n.id < before && !seen.has(n.id));
      if (!olderItems.length) {
        remaining = false;
        break;
      }
      for (const n of olderItems) {
        seen.add(n.id);
        items.push(n);
      }
      remaining = !!next.more;
    }
    return { ...page, items, more: remaining };
  }
  async function refresh(force = false, older = false) {
    syncIdentity();
    if (
      busy ||
      markBusy ||
      (!force &&
        Date.now() - last <
          (document.getElementById('notificationInbox') && !$('modal').hidden ? 5000 : 60000)) ||
      (older && !more)
    )
      return;
    const e = epoch,
      before = JSON.stringify([remote, unread, more, problem, hasLoaded]),
      showLoading = !hasLoaded && !remote.length;
    busy = true;
    last = Date.now();
    const target = older ? 50 : Math.max(50, remote.length);
    if (force || showLoading) renderIfOpen();
    try {
      const payload = { action: 'list' };
      if (older && remote.length) payload.before = Math.min(...remote.map((n) => n.id));
      const first = await api(payload);
      if (e !== epoch || owner !== identity()) return;
      const v = await collectPages(first, target, older);
      if (e !== epoch || owner !== identity()) return;
      applyPage(v, older);
      problem = false;
    } catch {
      if (e === epoch) problem = true;
    } finally {
      if (e === epoch) {
        busy = false;
        paintBadge();
        if (
          force ||
          older ||
          showLoading ||
          before !== JSON.stringify([remote, unread, more, problem, hasLoaded])
        )
          renderIfOpen();
        readSelected();
      }
    }
  }
  async function readItems(items) {
    syncIdentity();
    if (markBusy || busy) return;
    const ids = items.filter((n) => !isRead(n)).map((n) => n.id);
    if (!ids.length) return;
    const e = epoch;
    markBusy = true;
    renderIfOpen();
    try {
      for (let i = 0; i < ids.length; i += 100) {
        const chunk = ids.slice(i, i + 100),
          v = await api({ action: 'read', ids: chunk });
        if (e !== epoch || owner !== identity()) return;
        if (v.error) throw Error('read_failed');
        for (const n of remote) if (chunk.includes(n.id)) n.read = true;
        unread = Number(v.unread) || 0;
      }
      problem = false;
    } catch {
      if (e === epoch) problem = true;
    } finally {
      if (e === epoch) markBusy = false;
    }
    if (e === epoch) {
        paintBadge();
      renderIfOpen();
      if (!problem) readSelected();
    }
  }
  function notificationTimestamp(n, cls) {
    const d = new Date(n.created_at);
    const stamp = el('time', cls + ' notificationTimestamp');
    if (!n.created_at || !Number.isFinite(d.getTime())) return stamp;
    stamp.dateTime = d.toISOString();
    stamp.append(
      el('span', 'notificationTimestampDate', formatGameDate(d, gameLanguage)),
      el('span', 'notificationTimestampTime', formatGameTime(d, gameLanguage))
    );
    return stamp;
  }
  // Оголошення показується обраною мовою; старі записи залишаються сумісними.
  function announcementText(n, key) {
    const value = n.translations?.[gameLanguage]?.[key];
    if (typeof value === 'string' && value.trim()) return value;
    return gameLanguage === 'uk' ? n[key] : n[key + '_en'] || n[key];
  }
  const title = (n) => announcementText(n, 'title'),
    body = (n) => announcementText(n, 'body');
  // Короткий м’який двотоновий дзвін із природним згасанням, без різкого електронного піку.
  // Один буфер на аудіоконтекст; не змінюємо загальну гучність гри.
  let notificationBuffer = null,
    notificationContext = null,
    notificationAt = -Infinity;
  function incomingSound() {
    try {
      if (typeof audio === 'undefined' || !audio || audio.state !== 'running' || !master || !cfg.volume)
        return;
      if (notificationContext !== audio) {
        notificationContext = audio;
        notificationAt = -Infinity;
        const rate = audio.sampleRate;
        notificationBuffer = audio.createBuffer(1, Math.ceil(rate * 0.6), rate);
        const data = notificationBuffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) {
          const t = i / rate;
          let value = 0;
          for (const [hz, delay, amp] of [
            [523.25, 0, 0.18],
            [659.25, 0.095, 0.14]
          ]) {
            const age = t - delay;
            if (age < 0) continue;
            const attack = Math.min(1, age / 0.021),
              fade = Math.min(1, (0.6 - t) / 0.055);
            const wave =
              Math.sin(2 * Math.PI * hz * age) +
              0.23 * Math.sin(2 * Math.PI * hz * 2 * age) * Math.exp(-age * 14) +
              0.07 * Math.sin(2 * Math.PI * hz * 3 * age) * Math.exp(-age * 20);
            value += amp * attack * fade * Math.exp(-age * 9) * wave;
          }
          data[i] = value;
        }
      }
      if (audio.currentTime - notificationAt < 0.55) return;
      notificationAt = audio.currentTime;
      const source = audio.createBufferSource();
      source.buffer = notificationBuffer;
      source.connect(master);
      source.onended = () => source.disconnect();
      source.start();
    } catch {}
  }
  const senders = {game: ['KUBUMIX', 'KUBUMIX', 'bell'], system: ['SYSTEM', 'СИСТЕМА', 'warning']};
  const systemCodes = {
    offline: ["CONNECTION LOST", "З’ЄДНАННЯ ВТРАЧЕНО", "THE NETWORK CONNECTION IS UNAVAILABLE. PLEASE CHECK YOUR INTERNET CONNECTION.", "МЕРЕЖЕВЕ З’ЄДНАННЯ НЕДОСТУПНЕ. ПЕРЕВІРТЕ ВАШЕ ПІДКЛЮЧЕННЯ ДО ІНТЕРНЕТУ.", 'warning'],
    online: ["CONNECTION RESTORED", "З’ЄДНАННЯ ВІДНОВЛЕНО", "YOUR DEVICE IS CONNECTED TO THE INTERNET AGAIN.", "ВАШ ПРИСТРІЙ ЗНОВУ ПІДКЛЮЧЕНО ДО ІНТЕРНЕТУ.", 'success'],
    game: ["GAME ERROR", "ПОМИЛКА ГРИ", "AN OPERATION COULD NOT BE COMPLETED. PLEASE RETRY FROM THE GAME MENU.", "НЕ ВДАЛОСЯ ЗАВЕРШИТИ ОПЕРАЦІЮ. ПОВТОРІТЬ СПРОБУ З МЕНЮ ГРИ.", 'warning'],
    sync: ["SYNCHRONIZATION FAILED", "ПОМИЛКА СИНХРОНІЗАЦІЇ", "YOUR GAME DATA COULD NOT BE SYNCHRONIZED.", "НЕ ВДАЛОСЯ СИНХРОНІЗУВАТИ ВАШІ ІГРОВІ ДАНІ.", 'warning'],
    sync_conflict: ["SAVE CONFLICT", "КОНФЛІКТ ЗБЕРЕЖЕННЯ", "PROGRESS CHANGED ON ANOTHER DEVICE. SETTINGS CAN STILL BE SAVED, BUT THE CONFLICTING PROGRESS REMAINS UNSAVED. SIGN IN AGAIN BEFORE CONTINUING.", "ПРОГРЕС ЗМІНЕНО НА ІНШОМУ ПРИСТРОЇ. НАЛАШТУВАННЯ МОЖНА ЗБЕРІГАТИ, АЛЕ КОНФЛІКТНИЙ ПРОГРЕС ЗАЛИШАЄТЬСЯ НЕЗБЕРЕЖЕНИМ. УВІЙДІТЬ ДО АКАУНТА ПОВТОРНО.", 'warning'],
    sync_restored: ["PROGRESS SYNCHRONIZED", "ПРОГРЕС СИНХРОНІЗОВАНО", "YOUR PENDING GAME DATA WAS SAVED SUCCESSFULLY.", "ВАШІ НЕЗБЕРЕЖЕНІ ІГРОВІ ДАНІ УСПІШНО СИНХРОНІЗОВАНО.", 'success'],
    server_connection: ["SERVER CONNECTION ERROR", "ПОМИЛКА ПІДКЛЮЧЕННЯ ДО СЕРВЕРА", "COULD NOT CONNECT TO THE GAME SERVER. PLEASE TRY AGAIN.", "НЕ ВДАЛОСЯ ПІДКЛЮЧИТИСЯ ДО ІГРОВОГО СЕРВЕРА. СПРОБУЙТЕ ЩЕ РАЗ.", 'warning'],
    server_disconnect: ["DISCONNECTED FROM SERVER", "З’ЄДНАННЯ ІЗ СЕРВЕРОМ ВТРАЧЕНО", "YOUR CONNECTION TO THE GAME SERVER ENDED. PLEASE TRY JOINING AGAIN.", "ВАШЕ З’ЄДНАННЯ З ІГРОВИМ СЕРВЕРОМ ПЕРЕРВАНО. СПРОБУЙТЕ ПІДКЛЮЧИТИСЯ ПОВТОРНО.", 'warning'],
    server_removed: ["REMOVED FROM SERVER", "ВІДКЛЮЧЕНО ВІД СЕРВЕРА", "THE SERVER OWNER REMOVED YOU FROM THE MATCH.", "ВЛАСНИК СЕРВЕРА ВІДКЛЮЧИВ ВАС ВІД БОЮ.", 'warning'],
    battle_load: ["BATTLE LOADING ERROR", "ПОМИЛКА ЗАВАНТАЖЕННЯ БОЮ", "COULD NOT PREPARE THE BATTLE. PLEASE TRY AGAIN.", "НЕ ВДАЛОСЯ ПІДГОТУВАТИ БІЙ. СПРОБУЙТЕ ЩЕ РАЗ.", 'warning'],
    map_download: ["MAP DOWNLOAD INTERRUPTED", "ЗАВАНТАЖЕННЯ КАРТИ ПЕРЕРВАНО", "COULD NOT DOWNLOAD THE MAP RESOURCES. PLEASE CHECK YOUR CONNECTION AND TRY AGAIN.", "НЕ ВДАЛОСЯ ЗАВАНТАЖИТИ РЕСУРСИ КАРТИ. ПЕРЕВІРТЕ ВАШЕ З’ЄДНАННЯ ТА СПРОБУЙТЕ ЩЕ РАЗ.", 'warning'],
    fullscreen: ["FULLSCREEN UNAVAILABLE", "ПОВНОЕКРАННИЙ РЕЖИМ НЕДОСТУПНИЙ", "COULD NOT CHANGE FULLSCREEN MODE. PLEASE USE YOUR BROWSER CONTROLS.", "НЕ ВДАЛОСЯ ЗМІНИТИ ПОВНОЕКРАННИЙ РЕЖИМ. СКОРИСТАЙТЕСЯ НАЛАШТУВАННЯМИ ВАШОГО БРАУЗЕРА.", 'warning']
  };
  const errorCategories = [
    ['server_disconnect', "CONNECTION LOST", "З’ЄДНАННЯ ВТРАЧЕНО", "CONNECTION CLOSED", "З’ЄДНАННЯ ЗАКРИТО"],
    ['server_removed', "DISCONNECTED", "ВІДКЛЮЧЕНО"],
    ['server_connection', "CONNECTION ERROR", "ПОМИЛКА З’ЄДНАННЯ", "NETWORK UNAVAILABLE", "МЕРЕЖА НЕДОСТУПНА"],
    ['battle_load', "LOADING ERROR", "ПОМИЛКА ЗАВАНТАЖЕННЯ", "TRAINING RANGE LOADING ERROR", "ПОМИЛКА ЗАВАНТАЖЕННЯ ПОЛІГОНА"],
    ['map_download', "DOWNLOAD INTERRUPTED", "ЗАВАНТАЖЕННЯ ПЕРЕРВАНО"],
    ['offline', "NO INTERNET CONNECTION", "НЕМАЄ ІНТЕРНЕТ-З’ЄДНАННЯ"],
    ['fullscreen', "FULLSCREEN", "ПОВНОЕКРАННИЙ РЕЖИМ"]
  ];
  function reportError(title) {
    for (const [code, ...labels] of errorCategories)
      for (let i = 0;i < labels.length;i += 2)
        if ([labels[i], labels[i + 1], tr(labels[i], labels[i + 1])].includes(title)) return report(code);
    report('game');
  }
  function report(code) {
    // Початковий діалог помилки з'єднання уже пропонує повтор. Не архівуємо його.
    if (code === 'server_connection' || !systemCodes[code]) return;
    syncIdentity();
    const now = Date.now();
    if (systemItems.some(n => n.code === code && now - Date.parse(n.created_at) < 600000)) return;
    systemItems.unshift({id: now + '-' + code, code, created_at: new Date(now).toISOString(), read: false});
    systemItems = systemItems.slice(0, 40);
    paintBadge();
    renderIfOpen();
    readSelected();
  }
  function allRows() {
    return [...visible().map(n => ({key: 'game:' + n.id, type: 'game', n, title: title(n), body: body(n), read: isRead(n)})),
      ...systemItems.filter(n => systemCodes[n.code]).map(n => ({
        key: 'system:' + n.id,
        type: 'system',
        n,
        title: tr(...systemCodes[n.code].slice(0, 2)),
        body: tr(...systemCodes[n.code].slice(2, 4)),
        read: n.read,
        tone: systemCodes[n.code][4]
      }))
    ].sort((a, b) => Date.parse(b.n.created_at) - Date.parse(a.n.created_at));
  }
  // Одна розмова на відправника; повідомлення зберігають власні дати й стан прочитання.
  function conversations() {
    const grouped = new Map();
    for (const row of allRows()) {
      if (!grouped.has(row.type)) grouped.set(row.type, { type: row.type, rows: [] });
      grouped.get(row.type).rows.push(row);
    }
    return [...grouped.values()].map(thread => ({
      ...thread,
      latest: thread.rows[0],
      unread: thread.rows.filter(row => !row.read).length
    }));
  }
  function readSelected() {
    if (!document.getElementById('notificationInbox') || $('modal').hidden) return;
    const rows = allRows().filter(row => row.type === selectedSender && !row.read);
    if (selectedSender === 'system' && rows.length) {
      for (const row of rows) row.n.read = true;
        paintBadge();
      renderIfOpen();
    } else if (selectedSender === 'game' && rows.length && !problem) {
      return readItems(rows.map(row => row.n));
    }
  }
  function renderIfOpen() {
    const root = document.getElementById('notificationInbox');
    if (root && !$('modal').hidden) render(root);
  }
  function selectConversation(type) {
    const changed = selectedSender !== type;
    if (changed) {
      const detail = document.querySelector('#notificationInbox .notificationDetailBody');
      if (detail) detail.scrollTop = 0;
    }
    selectedSender = type;
    renderIfOpen();
    if (changed) window.menuUiMotion?.enter(document.querySelector('#notificationInbox .notificationDetailBody'));
    readSelected();
  }
  function senderAvatar(type) {
    const avatar = el('span', 'notificationSenderAvatar sender-' + type);
    avatar.setAttribute('aria-hidden', 'true');
    if (type === 'game') {
      const logo = el('img');
      // Фірмовий знак гри читається навіть у невеликому аватарі відправника.
      logo.src = 'game/assets/ui/game-head.webp?v=2.0.540-v366';
      logo.alt = '';
      avatar.append(logo);
    } else {
      avatar.append(window.createGameIcon('notificationSystem'));
    }
    return avatar;
  }
  function render(root) {
    const previousScroll = root.querySelector('.notificationList')?.scrollTop || 0;
    const detailScroll = root.querySelector('.notificationDetailBody')?.scrollTop || 0;
    const expanded = new Set([...root.querySelectorAll('.notificationArticle[open]')].map(n => n.dataset.key));
    const threads = conversations();
    if (!threads.length && !hasLoaded && busy) {
      if (!root.querySelector(':scope > .uiStateBrandLoading'))
        root.replaceChildren(window.uiState('loading', tr("LOADING", "ЗАВАНТАЖЕННЯ")));
      return;
    }
    const selected = threads.find(thread => thread.type === selectedSender);
    const split = el('div', 'notificationSplit'),
      left = el('section', 'notificationSide'),
      list = el('div', 'notificationList'),
      inboxLabel = el('div', 'notificationSideLabel', tr("INBOX", "ВХІДНІ"));
    if (problem) list.append(el('p', 'notificationStatus', tr("SOME NOTIFICATIONS ARE UNAVAILABLE", "ДЕЯКІ СПОВІЩЕННЯ НЕДОСТУПНІ")));
    if (!threads.length) {
      list.append(problem
        ? window.uiState('error', tr("COULD NOT LOAD NOTIFICATIONS", "НЕ ВДАЛОСЯ ЗАВАНТАЖИТИ СПОВІЩЕННЯ"), '', {
            compact: true, action: () => refresh(true), actionLabel: tr("RETRY", "ПОВТОРИТИ")
          })
        : window.uiState('empty', tr("NO NOTIFICATIONS", "НЕМАЄ СПОВІЩЕНЬ"), '', {icon: 'bell', compact: true}));
    }
    for (const thread of threads) {
      const { type, latest, unread } = thread;
      const active = type === selectedSender;
      const b = button('', () => selectConversation(type),
        'notificationRow sender-' + type + (unread ? ' unread' : '') + (active ? ' selected' : ''));
      const text = el('span', 'notificationRowText');
      text.append(
        el('small', 'notificationRowSender', tr(...senders[type].slice(0, 2))),
        el('strong', 'notificationRowTitle', latest.title || ''),
        notificationTimestamp(latest.n, 'notificationRowMeta')
      );
      b.setAttribute('aria-pressed', String(active));
      b.append(senderAvatar(type), text);
      if (unread) {
        const count = el('span', 'notificationThreadUnread', unread > 99 ? '99+' : String(unread));
        count.setAttribute('aria-label', unread + ' ' + tr("UNREAD", "НЕПРОЧИТАНИХ"));
        b.append(count);
      }
      list.append(b);
    }
    if (more && !threads.some(thread => thread.type === 'game')) {
      const earlier = button(tr("EARLIER ANNOUNCEMENTS", "РАНІШІ ОГОЛОШЕННЯ"), () => refresh(true, true));
      earlier.disabled = busy || markBusy;
      list.append(earlier);
    }
    const contact = button(tr("CONTACT DEVELOPER", "ЗВЕРНУТИСЯ ДО РОЗРОБНИКА"), openFeedback, 'notificationButton notificationFeedbackButton');
    left.append(inboxLabel, list, contact);
    const detail = el('section', 'notificationDetail');
    if (selected) {
      const { type, rows } = selected;
      const top = el('div', 'notificationDetailHead sender-' + type),
        summary = el('div', 'notificationDetailSummary'),
        content = el('div', 'notificationDetailBody');
      summary.append(el('div', 'notificationDetailSender', tr(...senders[type].slice(0, 2))));
      top.append(senderAvatar(type), summary);
      // Короткі сповіщення завжди видимі; згортати можна лише довгі тексти.
      const previewLimit = 200;
      for (const row of rows) {
        const message = String(row.body || '');
        const characters = Array.from(message.trim());
        const collapsible = characters.length > previewLimit;
        const article = el(collapsible ? 'details' : 'article', 'notificationArticle');
        article.dataset.key = row.key;
        const heading = el(collapsible ? 'summary' : 'header',
          collapsible ? 'notificationArticleSummary' : 'notificationArticleHeader');
        const text = el('div', 'notificationArticleHeading');
        text.append(notificationTimestamp(row.n, 'notificationDate'), el('h2', 'notificationDetailTitle', row.title || ''));
        heading.append(text);
        if (collapsible) {
          article.open = expanded.has(row.key);
          const previewText = characters.slice(0, previewLimit).join('').replace(/\s+/g, ' ').trimEnd();
          text.append(el('span', 'notificationArticlePreview', previewText + '…'));
          const arrow = window.createGameIcon('chevronRight');
          arrow.classList.add('notificationArticleArrow');
          heading.append(arrow);
        }
        const contentBody = el('div', 'notificationArticleContent');
        contentBody.append(el('p', 'notificationBody', message));
        article.append(heading, contentBody);
        content.append(article);
      }
      if (type === 'game' && more) {
        const earlier = button(tr("EARLIER ANNOUNCEMENTS", "РАНІШІ ОГОЛОШЕННЯ"), () => refresh(true, true));
        earlier.disabled = busy || markBusy;
        content.append(earlier);
      }
      detail.append(top, content);
    } else {
      detail.append(window.uiState('select', tr("SELECT A CONVERSATION", "ОБЕРІТЬ ДІАЛОГ"), '', {icon: 'documents'}));
    }
    split.append(left, detail);
    root.replaceChildren(split);
    list.scrollTop = previousScroll;
    const d = root.querySelector('.notificationDetailBody');
    if (d) d.scrollTop = detailScroll;
  }
  const feedbackCategories = {
    bug: ["REPORT A BUG", "ПОВІДОМИТИ ПРО ПОМИЛКУ"],
    idea: ["SUGGEST AN IDEA", "ЗАПРОПОНУВАТИ ІДЕЮ"],
    question: ["ASK A QUESTION", "ПОСТАВИТИ ЗАПИТАННЯ"],
    other: ["OTHER REQUEST", "ІНШЕ ЗВЕРНЕННЯ"]
  };
  function openFeedback() {
    const back = [[tr("BACK", "НАЗАД"), open, false]];
    modal(tr("CONTACT DEVELOPER", "ЗВЕРНУТИСЯ ДО РОЗРОБНИКА"), '<div id="notificationFeedback"></div>', back, '');
    const root = $('notificationFeedback');
    if (!window.accountService?.signedIn) {
      root.textContent = tr("PLEASE SIGN IN TO YOUR ACCOUNT TO CONTACT THE DEVELOPER.", "УВІЙДІТЬ ДО ВАШОГО АКАУНТА, ЩОБ НАДІСЛАТИ ЗВЕРНЕННЯ РОЗРОБНИКУ.");
      return;
    }
    const form = el('form', 'notificationFeedbackForm');
    function field(label, input) {
      const wrap = el('label', 'notificationFeedbackField');
      wrap.append(el('span', 'notificationFeedbackLabel', label), input);
      form.append(wrap);
    }
    const category = el('select', 'notificationFeedbackInput');
    for (const [value, labels] of Object.entries(feedbackCategories)) {
      const opt = el('option', '', tr(...labels));
      opt.value = value;
      category.append(opt);
    }
    field(tr("CATEGORY", "КАТЕГОРІЯ"), category);
    const subject = el('input', 'notificationFeedbackInput');
    subject.maxLength = 100;
    subject.required = true;
    field(tr("TITLE", "ЗАГОЛОВОК"), subject);
    const message = el('textarea', 'notificationFeedbackInput');
    message.minLength = 10;
    message.maxLength = 2000;
    message.required = true;
    message.rows = 5;
    field(tr("MESSAGE", "ТЕКСТ ЗВЕРНЕННЯ"), message);
    const status = el('p', 'notificationStatus');
    status.setAttribute('role', 'status');
    const send = button(tr("SEND", "НАДІСЛАТИ"), () => {}, 'primary');
    send.type = 'submit';
    form.append(el('small', 'notificationDate', tr("DO NOT INCLUDE PASSWORDS OR CONFIDENTIAL DATA.", "НЕ ВКАЗУЙТЕ ПАРОЛІ ЧИ КОНФІДЕНЦІЙНІ ДАНІ.")), send, status);
    let pending = false, requestId = null;
    form.oninput = () => {
      requestId = null;
    };
    form.onsubmit = async e => {
      e.preventDefault();
      if (pending) return;
      const title = subject.value.trim(), body = message.value.trim();
      if (!title || body.length < 10) {
        status.textContent = tr("ENTER A TITLE AND AT LEAST 10 CHARACTERS OF TEXT.", "ВВЕДІТЬ ЗАГОЛОВОК І ЩОНАЙМЕНШЕ 10 СИМВОЛІВ ТЕКСТУ.");
        return;
      }
      pending = true;
      requestId = requestId || crypto.randomUUID();
      for (const f of [category, subject, message, send])f.disabled = true;
      status.textContent = tr("SENDING…", "НАДСИЛАННЯ…");
      try {
        const v = await api({action: 'feedback_send', category: category.value, title, body, request_id: requestId});
        if (!v.ok) throw Error(v.error || 'send_failed');
        root.replaceChildren(window.uiState('success', tr("REQUEST SENT", "ЗВЕРНЕННЯ НАДІСЛАНО"), tr("THE DEVELOPER CAN NOW VIEW YOUR REQUEST.", "РОЗРОБНИК МОЖЕ ПЕРЕГЛЯНУТИ ВАШЕ ЗВЕРНЕННЯ.")));
      } catch (e) {
        status.textContent = e.code === 429 || e.message === 'rate_limit'?tr("TOO MANY REQUESTS. PLEASE TRY AGAIN LATER.", "ЗАБАГАТО ЗВЕРНЕНЬ. СПРОБУЙТЕ ПІЗНІШЕ."): tr("COULD NOT SEND. PLEASE TRY AGAIN.", "НЕ ВДАЛОСЯ НАДІСЛАТИ ЗВЕРНЕННЯ. СПРОБУЙТЕ ЩЕ РАЗ.");
      } finally {
        pending = false;
        for (const f of [category, subject, message, send])f.disabled = false;
      }
    };
    root.append(form);
  }
  function open() {
    syncIdentity();
    officialMenu = null;
    selectedSender = null;
    modal(tr("NOTIFICATIONS", "СПОВІЩЕННЯ"), '<div id="notificationInbox" class="notificationInbox"></div>', [[tr("CLOSE", "ЗАКРИТИ"), () => {
      closeModal();
      trigger?.focus();
    }, false]], '');
    renderIfOpen();
    refresh(true);
  }
  function attach(b) {
    trigger = b;
    trigger.append(window.menuIcon('bell'));
    const badge = el('span', 'notificationBadge');
    badge.hidden = true;
    badge.setAttribute('aria-hidden', 'true');
    trigger.append(badge);
    trigger.onclick = () => open();
    paintBadge();
  }
  function tick() {
    if (typeof state === 'undefined' || state !== 'menu' || document.hidden) return;
    syncIdentity();
    paintBadge();
    refresh();
    window.refreshGiftAlerts?.();
  }
  window.notificationsCenter = { attach, tick, refresh, paintBadge, report, reportError };
  let wasOffline = false;
  window.addEventListener("offline", () => {
    wasOffline = true;
    report("offline");
  });
  setInterval(tick, 1500);
  window.addEventListener('online', () => {
    if (wasOffline) {
      wasOffline = false;
      report('online');
    }
    last = 0;
    tick();
  });
})();
