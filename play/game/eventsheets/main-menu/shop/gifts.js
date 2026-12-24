// Подарунки та їх отримання.

'use strict';
(() => {
  const tr = (en, uk) => gameText(en, uk);
  const el = (tag, cls = '', txt = '') => {
    const n = document.createElement(tag);
    n.className = cls || 'gift' + tag[0].toUpperCase() + tag.slice(1);
    n.textContent = txt;
    return n;
  };
  const button = (label, fn, cls = '') => {
    const b = el('button', cls, label);
    b.type = 'button';
    b.onclick = fn;
    return b;
  };
  const art = (cls = 'giftArt', src = 'game/assets/gifts/standard.webp') => {
    const img = el('img', cls);
    img.src = src;
    img.alt = '';
    img.draggable = false;
    return img;
  };
  const themes = Object.freeze({
    standard: [
      "CLASSIC GIFT",
      "ЗВИЧАЙНИЙ ПОДАРУНОК",
      "A SMALL GIFT FROM KUBUMIX. ENJOY THE GAME!",
      "НЕВЕЛИКИЙ ПОДАРУНОК ВІД KUBUMIX. ПРИЄМНОЇ ГРИ!"
    ],
    new_year: [
      "NEW YEAR GIFT",
      "НОВОРІЧНИЙ ПОДАРУНОК",
      "HAPPY NEW YEAR! WISHING YOU EXCITING BATTLES AND NEW VICTORIES.",
      "З НОВИМ РОКОМ! БАЖАЄМО ЦІКАВИХ БОЇВ ТА НОВИХ ПЕРЕМОГ."
    ],
    christmas: [
      "CHRISTMAS GIFT",
      "РІЗДВЯНИЙ ПОДАРУНОК",
      "MERRY CHRISTMAS! MAY YOUR HOLIDAYS BE FILLED WITH WARMTH AND JOY.",
      "З РІЗДВОМ! НЕХАЙ СВЯТА ПРИНЕСУТЬ ТЕПЛО ТА РАДІСТЬ."
    ],
    halloween: [
      "HALLOWEEN GIFT",
      "ПОДАРУНОК НА ГЕЛЛОВІН",
      "HAPPY HALLOWEEN! HERE IS A TREAT FOR YOUR NEXT ADVENTURE.",
      "З ГЕЛЛОВІНОМ! ТРИМАЙТЕ ГОСТИНЕЦЬ ДЛЯ НОВИХ ПРИГОД."
    ],
    easter: [
      "EASTER GIFT",
      "ВЕЛИКОДНІЙ ПОДАРУНОК",
      "HAPPY EASTER! WISHING YOU A JOYFUL AND PEACEFUL HOLIDAY.",
      "З ВЕЛИКОДНЕМ! БАЖАЄМО РАДОСТІ ТА МИРНИХ СВЯТ."
    ],
    birthday: [
      "CELEBRATION GIFT",
      "СВЯТКОВИЙ ПОДАРУНОК",
      "A LITTLE SOMETHING TO CELEBRATE A SPECIAL OCCASION!",
      "НЕВЕЛИКИЙ ПОДАРУНОК З НАГОДИ СВЯТА!"
    ],
    independence: [
      "INDEPENDENCE DAY GIFT",
      "ПОДАРУНОК ДО ДНЯ НЕЗАЛЕЖНОСТІ",
      "HAPPY INDEPENDENCE DAY OF UKRAINE! GLORY TO UKRAINE!",
      "З ДНЕМ НЕЗАЛЕЖНОСТІ УКРАЇНИ! СЛАВА УКРАЇНІ!"
    ],
    special: [
      "SPECIAL GIFT",
      "ОСОБЛИВИЙ ПОДАРУНОК",
      "A SPECIAL REWARD JUST FOR YOU. ENJOY!",
      "ОСОБЛИВА НАГОРОДА ДЛЯ ВАС. ПРИЄМНОЇ ГРИ!"
    ],
    nicholas: [
      "ST NICHOLAS GIFT",
      "ПОДАРУНОК ДО ДНЯ СВЯТОГО МИКОЛАЯ",
      "HAPPY ST NICHOLAS DAY! ENJOY THIS LITTLE HOLIDAY SURPRISE.",
      "З ДНЕМ СВЯТОГО МИКОЛАЯ! ПРИЙМІТЬ ЦЕЙ СВЯТКОВИЙ СЮРПРИЗ."
    ],
    defenders: [
      "DEFENDERS DAY GIFT",
      "ПОДАРУНОК ДО ДНЯ ЗАХИСНИКІВ УКРАЇНИ",
      "WITH GRATITUDE AND RESPECT FOR UKRAINE’S DEFENDERS.",
      "З ВДЯЧНІСТЮ ТА ПОВАГОЮ ДО ЗАХИСНИКІВ І ЗАХИСНИЦЬ УКРАЇНИ."
    ],
    anniversary: [
      "KUBUMIX ANNIVERSARY",
      "РІЧНИЦЯ KUBUMIX",
      "CELEBRATE ANOTHER YEAR OF KUBUMIX WITH US. THANK YOU FOR PLAYING!",
      "СВЯТКУЙТЕ РІЧНИЦЮ KUBUMIX РАЗОМ ІЗ НАМИ. ДЯКУЄМО, ЩО ГРАЄТЕ!"
    ],
    summer: [
      "SUMMER GIFT",
      "ЛІТНІЙ ПОДАРУНОК",
      "ENJOY THE SUMMER AND HEAT UP THE BATTLEFIELD!",
      "НАСОЛОДЖУЙТЕСЯ ЛІТОМ І ГАРЯЧИМИ БОЯМИ!"
    ],
    valentine: [
      "VALENTINE GIFT",
      "ПОДАРУНОК ДО ДНЯ ЗАКОХАНИХ",
      "HAPPY VALENTINE’S DAY! A LITTLE GIFT WITH LOVE FROM KUBUMIX.",
      "З ДНЕМ ЗАКОХАНИХ! ПОДАРУНОК ІЗ ЛЮБОВ’Ю ВІД KUBUMIX."
    ],
    winter: [
      "WINTER GIFT",
      "ЗИМОВИЙ ПОДАРУНОК",
      "STAY WARM THIS WINTER AND ENJOY THE GAME!",
      "ЗАТИШНОЇ ЗИМИ ТА ПРИЄМНОЇ ГРИ!"
    ],
    spring: [
      "SPRING GIFT",
      "ВЕСНЯНИЙ ПОДАРУНОК",
      "WELCOME SPRING WITH NEW ENERGY AND FRESH VICTORIES.",
      "ЗУСТРІЧАЙТЕ ВЕСНУ З НОВИМИ СИЛАМИ ТА ПЕРЕМОГАМИ."
    ],
    autumn: [
      "AUTUMN GIFT",
      "ОСІННІЙ ПОДАРУНОК",
      "CELEBRATE AUTUMN WITH A LITTLE REWARD FOR YOUR NEXT BATTLE.",
      "ОСІННІЙ БОНУС ДЛЯ ВАШОГО НАСТУПНОГО БОЮ."
    ],
    update: [
      "UPDATE GIFT",
      "ПОДАРУНОК ДО ОНОВЛЕННЯ",
      "A BONUS TO CELEBRATE THE LATEST KUBUMIX UPDATE.",
      "БОНУС З НАГОДИ НОВОГО ОНОВЛЕННЯ KUBUMIX."
    ],
    compensation: [
      "COMPENSATION GIFT",
      "КОМПЕНСАЦІЙНИЙ ПОДАРУНОК",
      "PLEASE ACCEPT THIS GIFT AS COMPENSATION FOR THE INCONVENIENCE.",
      "ПРИЙМІТЬ ЦЕЙ ПОДАРУНОК ЯК КОМПЕНСАЦІЮ ЗА НЕЗРУЧНОСТІ."
    ],
    tournament: [
      "TOURNAMENT GIFT",
      "ТУРНІРНИЙ ПОДАРУНОК",
      "THANK YOU FOR TAKING PART IN THE TOURNAMENT. KEEP UP THE GREAT WORK!",
      "ДЯКУЄМО ЗА УЧАСТЬ У ТУРНІРІ. БАЖАЄМО НОВИХ ПЕРЕМОГ!"
    ],
    community: [
      "COMMUNITY GIFT",
      "ПОДАРУНОК СПІЛЬНОТІ",
      "THANK YOU FOR BEING PART OF THE KUBUMIX COMMUNITY.",
      "ДЯКУЄМО, ЩО ВИ Є ЧАСТИНОЮ СПІЛЬНОТИ KUBUMIX."
    ],
    legendary: [
      "LEGENDARY GIFT",
      "ЛЕГЕНДАРНИЙ ПОДАРУНОК",
      "A LEGENDARY GIFT SELECTED ESPECIALLY FOR YOU BY KUBUMIX.",
      "ЛЕГЕНДАРНИЙ ПОДАРУНОК, ОБРАНИЙ ДЛЯ ВАС ВІД KUBUMIX."
    ],
    mystery: [
      "MYSTERY GIFT",
      "ТАЄМНИЧИЙ ПОДАРУНОК",
      "A MYSTERIOUS SURPRISE FROM KUBUMIX. OPEN IT TO DISCOVER YOUR REWARD!",
      "ТАЄМНИЧИЙ СЮРПРИЗ ВІД KUBUMIX. ВІДКРИЙТЕ Й ОТРИМАЙТЕ НАГОРОДУ!"
    ],
    player_birthday: [
      "BIRTHDAY GIFT",
      "ПОДАРУНОК ДО ДНЯ НАРОДЖЕННЯ",
      "HAPPY BIRTHDAY! WISHING YOU HAPPINESS AND UNFORGETTABLE ADVENTURES.",
      "З ДНЕМ НАРОДЖЕННЯ! БАЖАЄМО ЩАСТЯ ТА НЕЗАБУТНІХ ПРИГОД."
    ],
    playtester: [
      "PLAYTESTER GIFT",
      "ПОДАРУНОК ТЕСТУВАЛЬНИКУ",
      "THANK YOU FOR TESTING THE GAME AND HELPING US IMPROVE IT.",
      "ДЯКУЄМО ЗА ТЕСТУВАННЯ ГРИ ТА ДОПОМОГУ В ЇЇ ПОКРАЩЕННІ."
    ],
    event: [
      "EVENT GIFT",
      "ПОДАРУНОК ЗА ПОДІЮ",
      "THANK YOU FOR JOINING THE KUBUMIX EVENT. ENJOY YOUR REWARD!",
      "ДЯКУЄМО ЗА УЧАСТЬ У ПОДІЇ KUBUMIX. ОТРИМАЙТЕ НАГОРОДУ!"
    ],
    elite: [
      "ELITE GIFT",
      "ЕЛІТНИЙ ПОДАРУНОК",
      "A SPECIAL ELITE GIFT FROM THE KUBUMIX ADMINISTRATION.",
      "ОСОБЛИВИЙ ЕЛІТНИЙ ПОДАРУНОК ВІД АДМІНІСТРАЦІЇ KUBUMIX."
    ]
  });
  const themeArt = (g, cls = 'giftArt') =>
    art(
      cls,
      'game/assets/gifts/' + (g.theme && Object.hasOwn(themes, g.theme) ? g.theme : 'standard') + '.webp?v=2.0.540-v337'
    );
  // Перекладаємо лише стандартний текст обраної теми; авторські назви та описи не підміняємо.
  const giftText = (g, enKey, ukKey, index) => {
    const localized = g.translations?.[gameLanguage]?.[index === 0 ? 'title' : 'description'];
    if (typeof localized === 'string' && localized.trim()) return localized;
    const en = g[enKey],
      uk = g[ukKey],
      preset = Object.hasOwn(themes, g.theme) ? themes[g.theme] : null;
    if (preset && en === preset[index] && uk === preset[index + 1]) return localizedGameText(en, uk);
    return gameLanguage === 'uk' ? uk : en || uk;
  };
  const name = (g) => giftText(g, 'title_en', 'title', 0);
  const desc = (g) => {
    const value = String(giftText(g, 'description_en', 'description', 2) || '')
      .replace(/монетами/gi, 'кубкоїнами')
      .replace(/монети/gi, 'кубкоїни')
      .replace(/монет(?![а-яіїє])/gi, 'кубкоїнів')
      .replace(/\b(?:KUBU Coins|coins)\b/gi, 'Kubcoins');
    return g.id === 'registration' ? value.replace(/^Дякуємо за реєстрацію/, 'Дякую за реєстрацію') : value;
  };
  const coin = (g) => {
    const n = el('span', 'giftAmount');
    n.append(
      art('giftCoin', 'game/assets/ui/kubcoin.webp'),
      el('strong', 'ui-gifts-coin-n-strong', String(g.amount))
    );
    return n;
  };
  const gearIds = [
    'grenade:gx01',
    'grenade:gx02',
    'grenade:gx03',
    'grenade:gx04',
    'special:qx01',
    'special:qx02',
    'special:qx03',
    'special:lx10',
    'special:lx60',
    'special:lx80'
  ];
  const rewardCatalog = () => [...shopEconomy.catalog.values()].filter(i => i.price > 0 && !i.retired && !i.disabled && !retiredCollectionIds.has(i.id)).concat(
    [1, 3, 7, 30].map(n => ({id: 'premium:' + n, kind: 'premium', en: "PREMIUM — " + n + " D", uk: "ПРЕМІУМ — " + n + " ДН."}))
  );
  const gearName = (id) => {
    const i = shopEconomy.catalog.get(id);
    if (id.startsWith('premium:')) return tr("PREMIUM", "ПРЕМІУМ") + ' — ' + id.split(':')[1] + ' ' + tr("DAYS", "ДН.");
    try {
      return shopView.rewardName(id);
    } catch {
      return i?.en || id;
    }
  };
  const gearEntries = (g) => Object.entries(g?.equipment || {}).filter(([id, n]) => Number.isInteger(n) && n > 0);
  const giftApi = (payload) => account().shop({ ...payload, gift_equipment_api: 1, gift_catalog_api: 1 });
  const rewardText = (g) =>
    [
      ...(g.amount > 0 ? [g.amount + ' ' + tr("KUBCOINS", "КУБКОЇНІВ")] : []),
      ...gearEntries(g).map(([id, n]) => gearName(id) + ' x' + n)
    ].join(', ');
  function fillReward(root, g, received = false) {
    root.replaceChildren(
      el(
        'span',
        'giftDetailLabel',
        received ? tr("REWARD RECEIVED", "ОТРИМАНА НАГОРОДА") : tr("GIFT CONTENTS", "ВМІСТ ПОДАРУНКА")
      )
    );
    if (g.amount > 0) {
      const n = coin(g);
      if (received) n.querySelector('strong').textContent = '+' + g.amount;
      root.append(n);
    }
    const list = el('div', 'giftEquipmentList');
    list.classList.toggle('giftManyItems', gearEntries(g).length >= 4);
    for (const [id, n] of gearEntries(g)) {
      const row = el('div', 'giftEquipmentRow');
      row.append(el('span', 'giftEquipmentName', gearName(id)), el('strong', 'giftEquipmentQty', "X" + n));
      list.append(row);
    }
    if (gearEntries(g).length) root.append(list);
  }
  const date = (x) =>
    x && Number.isFinite(Date.parse(x))
      ? new Date(x).toLocaleString(
          gameLanguage === 'uk' ? 'uk-UA' : gameLanguage === 'en' ? 'en-GB' : gameLanguage,
          { dateStyle: 'medium', timeStyle: 'short' }
        )
      : '—';
  const period = (g) =>
    g.ends_at
      ? tr("VALID UNTIL ", "ДІЙСНИЙ ДО ") + date(g.ends_at)
      : tr("NO EXPIRY", "БЕЗ ОБМЕЖЕННЯ ТЕРМІНУ");
  const account = () => window.accountService;
  const err = (e) =>
    ({
      stock_limit: tr(
        "NOT ENOUGH INVENTORY SPACE. USE SOME EQUIPMENT AND TRY AGAIN",
        "НЕДОСТАТНЬО МІСЦЯ В ЗАПАСІ. ВИКОРИСТАЙТЕ ЧАСТИНУ СПОРЯДЖЕННЯ ТА СПРОБУЙТЕ ЩЕ РАЗ"
      ),
      invalid_equipment: tr("CHECK EQUIPMENT QUANTITIES", "ПЕРЕВІРТЕ КІЛЬКІСТЬ СПОРЯДЖЕННЯ"),
      update_required: tr("UPDATE THE GAME TO CLAIM THIS GIFT", "ОНОВІТЬ ГРУ, ЩОБ ОТРИМАТИ ПОДАРУНОК"),
      invalid_gift: tr(
        "CHECK THE TITLE, DESCRIPTION AND AMOUNT",
        "ПЕРЕВІРТЕ НАЗВУ, ОПИС І КІЛЬКІСТЬ КУБКОЇНІВ"
      ),
      invalid_period: tr(
        "THE END MUST BE LATER THAN THE START AND THE CURRENT TIME",
        "ДАТА ЗАВЕРШЕННЯ МАЄ БУТИ ПІЗНІШОЮ ЗА ПОЧАТОК І ПОТОЧНИЙ ЧАС"
      ),
      invalid_recipient: tr("ENTER A VALID PLAYER ID", "ВКАЖІТЬ КОРЕКТНИЙ ID ГРАВЦЯ"),
      recipient_not_found: tr("NO PLAYER WITH THIS ID EXISTS", "ГРАВЦЯ З ТАКИМ ID НЕ ЗНАЙДЕНО"),
      unavailable_gift: tr("THIS GIFT IS NO LONGER AVAILABLE", "ЦЕЙ ПОДАРУНОК БІЛЬШЕ НЕДОСТУПНИЙ"),
      forbidden: tr("ACCESS DENIED", "ДОСТУП ЗАБОРОНЕНО"),
      unauthorized: tr("SIGN IN AGAIN", "УВІЙДІТЬ В АКАУНТ ПОВТОРНО"),
      unavailable: tr("GIFT SERVER IS UNAVAILABLE", "СЕРВЕР ПОДАРУНКІВ НЕДОСТУПНИЙ"),
      invalid_request: tr(
        "GIFT SERVER IS OUTDATED OR REQUEST IS INVALID",
        "СЕРВЕР ПОДАРУНКІВ ЗАСТАРІВ АБО ЗАПИТ НЕКОРЕКТНИЙ"
      )
    })[e?.message] || tr("REQUEST FAILED. PLEASE TRY AGAIN", "НЕ ВДАЛОСЯ ВИКОНАТИ ЗАПИТ. СПРОБУЙТЕ ЩЕ РАЗ");
  let container = null,
    identity = '',
    items = [],
    loading = false,
    error = '',
    lastLoad = 0,
    epoch = 0,
    busy = false,
    lastSig = '',
    clockOffset = 0,
    receivedIds = new Set();
  const time = () => Date.now() + clockOffset;
  const syncClock = (v) => {
    if (v?.server_now && Number.isFinite(Date.parse(v.server_now)))
      clockOffset = Date.parse(v.server_now) - Date.now();
  };
  const available = (g) =>
    !g.claimed_at &&
    (!g.starts_at || Date.parse(g.starts_at) <= time()) &&
    (!g.ends_at || Date.parse(g.ends_at) > time());
  const status = (g) =>
    g.claimed_at
      ? 'claimed'
      : available(g)
        ? 'available'
        : g.starts_at && Date.parse(g.starts_at) > time()
          ? 'scheduled'
          : 'expired';
  const statusText = (g) =>
    ({
      claimed: tr("CLAIMED", "ОТРИМАНО"),
      available: tr("AVAILABLE", "ДОСТУПНИЙ"),
      scheduled: tr("NOT YET AVAILABLE", "ЩЕ НЕДОСТУПНИЙ"),
      expired: tr("EXPIRED", "ТЕРМІН МИНУВ")
    })[status(g)];
  let giftLoad = null, giftLoadAccount = '';
  function load(force = false) {
    const id = String(account()?.profile?.playerId || '');
    if (giftLoad && giftLoadAccount === id) return giftLoad;
    const task = loadNow(force);
    giftLoad = task;
    giftLoadAccount = id;
    task.finally(() => { if (giftLoad === task) giftLoad = null; }).catch(() => {});
    return task;
  }
  async function loadNow(force = false) {
    if (!account()?.signedIn || loading || busy || (!force && Date.now() - lastLoad < 15000)) return;
    const seq = ++epoch;
    loading = true;
    error = '';
    render();
    try {
      const v = await giftApi({ action: 'gift_list' });
      if (seq !== epoch) return;
      syncClock(v);
      if (!Array.isArray(v.gifts)) throw Error('invalid_gift_response');
      items = v.gifts;
      lastLoad = Date.now();
    } catch {
      if (seq === epoch) {
        error = tr("COULD NOT LOAD GIFTS", "НЕ ВДАЛОСЯ ЗАВАНТАЖИТИ ПОДАРУНКИ");
        lastLoad = Date.now();
      }
    } finally {
      if (seq === epoch) {
        loading = false;
        render();
        window.refreshInventoryGiftCards?.();
      }
    }
  }
  function render() {
    if (!container?.isConnected) return;
    const unavailable = !account()?.signedIn,
      list = unavailable ? [] : unclaimedGifts();
    const sig = JSON.stringify([gameLanguage, unavailable, list, list.map(status), loading, error, busy]);
    if (sig === lastSig) return;
    lastSig = sig;
    container.replaceChildren();
    window.refreshMenuSectionState?.();
    if (unavailable) {
      container.append(
        window.uiState('empty', tr("SIGN IN TO RECEIVE GIFTS", "УВІЙДІТЬ, ЩОБ ОТРИМУВАТИ ПОДАРУНКИ"), '', {
          icon: 'gift'
        })
      );
      return;
    }
    if (error) {
      container.append(
        window.uiState('error', error, '', {
          action: () => load(true),
          actionLabel: tr("RETRY", "СПРОБУВАТИ ЩЕ РАЗ")
        })
      );
      if (!list.length) return;
    }
    // Порожній список під час запиту: індикатор показує спільний шар меню.
    if ((loading || !lastLoad) && !list.length) return;
    if (!list.length) {
      container.append(window.uiState('empty', tr("NO GIFTS", "ПОДАРУНКІВ НЕМАЄ"), '', { icon: 'gift' }));
      return;
    }
    const grid = el('div', 'giftGrid');
    for (const g of list) {
      const card = button('', () => openGift(g), 'giftCard');
      card.append(
        themeArt(g),
        el('strong', 'giftTitle', name(g)),
        el('span', 'giftValidity', period(g)),
        el('span', 'giftStatus ' + status(g), statusText(g))
      );
      grid.append(card);
    }
    container.append(grid);
  }
  async function claimReward(id) {
    const g = items.find(x => x.id === id);
    if (!g || busy || loading || !account()?.signedIn || !available(g) || receivedIds.has(id)) return false;
    const who = identity;
    busy = true;
    try {
      const result = await giftApi({action: 'gift_claim', item: id});
      if (who !== identity || String(account()?.profile?.playerId || 'signed-out') !== who || !account()?.signedIn) return false;
      receivedIds.add(id);
      syncClock(result);
      items = Array.isArray(result.gifts)?result.gifts: items;
      if (!items.some(x => x.id === id)) items.push({...g, claimed_at: new Date().toISOString()});
      lastLoad = Date.now();
      if (Number.isSafeInteger(result.balance)) shopEconomy.applyGiftReward(result);
      await shopEconomy.refresh(true);
      return true;
    } finally {
      if (who === identity) {
        busy = false;
        lastSig = '';
        render();
        window.refreshInventoryGiftCards?.();
      }
    }
  }
  function openGift(g) {
    modal(name(g), '<div class="giftDialogContent"></div>', [], '');
    const root = $('modalBody').querySelector('.giftDialogContent');
    if (!root) return;
    const hero = el('div', 'giftDialogHero'), visual = el('div', 'giftDialogVisual'), summary = el('div', 'giftDialogSummary');
    visual.append(themeArt(g, 'giftDialogArt'), el('span', 'giftDialogStatus ' + status(g), statusText(g)));
    const reward = el('div', 'giftReward');
    fillReward(reward, g, !!g.claimed_at);
    summary.append(el('p', 'giftMessage', desc(g)), reward);
    hero.append(visual, summary);
    const actions = el('div', 'giftDialogActions'), msg = el('p', 'giftMessage');
    msg.hidden = true;
    msg.setAttribute('role', 'status');
    const close = button(tr("CLOSE", "ЗАКРИТИ"), () => closeModal(), 'giftClose');
    const claim = button(tr("CLAIM GIFT", "ЗАБРАТИ ПОДАРУНОК"), async() => {
      if (claim.disabled) return;
      claim.disabled = true;
      msg.hidden = true;
      try {
        if (!await claimReward(g.id)) throw Error('unavailable_gift');
        if (root.isConnected && !$('modal').hidden) {
          msg.hidden = false;
          msg.textContent = tr("GIFT RECEIVED", "ПОДАРУНОК ОТРИМАНО");
          claim.textContent = tr("RECEIVED", "ОТРИМАНО");
        }
      } catch (e) {
        if (root.isConnected && !$('modal').hidden) {
          msg.hidden = false;
          msg.textContent = err(e);
          claim.disabled = !available(g);
        }
      }
    }, 'giftClaim');
    claim.disabled = busy || loading || !available(g);
    actions.append(close, claim);
    root.append(hero, msg, actions);
  }
  // Стан запиту подарунків для спільного індикатора.
  function unclaimedGifts() {
    return items
      .filter((g) => !g.claimed_at && !receivedIds.has(g.id))
      .sort(
        (a, b) =>
          (Date.parse(a.starts_at || a.created_at) || 0) - (Date.parse(b.starts_at || b.created_at) || 0)
      );
  }
  function inventoryGifts() {
    if (!account()?.signedIn) return [];
    if (identity !== String(account()?.profile?.playerId || 'signed-out') || !lastLoad || error) return null;
    return unclaimedGifts();
  }
  window.inventoryGiftCount = () => inventoryGifts()?.length ?? null;
  window.inventoryGiftRenderSignature = () => inventoryGifts()?.map((g) => [g.id, g.theme]) ?? null;
  window.giftSectionLoading = () =>
    !!account()?.signedIn &&
    !error &&
    (loading || !lastLoad) &&
    !items.some((g) => !g.claimed_at && !receivedIds.has(g.id));
  window.refreshGiftAlerts = () => {
    const id = String(account()?.profile?.playerId || 'signed-out');
    if (identity !== id) {
      identity = id;
      items = [];
      receivedIds = new Set();
      busy = false;
      loading = false;
      error = '';
      lastLoad = 0;
      lastSig = '';
      clockOffset = 0;
      epoch++;
    }
    if (account()?.signedIn && (loading || Date.now() - lastLoad >= 60000)) return load();
  };
  // Оновлення подарунків працює незалежно від колишнього центру сповіщень.
  const tickGiftInventory = () => {
    if (typeof state === 'undefined' || state !== 'menu' || document.hidden) return;
    window.refreshGiftAlerts();
  };
  setInterval(tickGiftInventory, 1500);
  window.addEventListener('online', tickGiftInventory);
  window.renderGiftPage = (target) => {
    const id = String(account()?.profile?.playerId || 'signed-out');
    if (container !== target) {
      container = target;
      lastSig = '';
    }
    if (identity !== id) {
      identity = id;
      items = [];
      receivedIds = new Set();
      busy = false;
      loading = false;
      error = '';
      lastLoad = 0;
      lastSig = '';
      clockOffset = 0;
      epoch++;
    }
    render();
    if (account()?.signedIn && !loading && Date.now() - lastLoad >= 15000) load();
  };
})();
