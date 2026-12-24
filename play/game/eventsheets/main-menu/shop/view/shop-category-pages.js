// Бойові картки, початкові сторінки магазину й інвентарю, фільтри та навігація.

'use strict';

Object.assign(shopViewContext, ((shared) => {
  const { button, createCategoryAssetPreview, categoryDescriptions, createCategoryModelPreview, coin, el, openShopCategory, groups, name, names, renderFlatCatalog, resetShopCategoryScroll, skinPortraitCanvas, subs, tr } = shared;
  const getInventoryLoadout = (...args) => shared.getInventoryLoadout(...args);
  const label = (...args) => shared.label(...args);
  const purchaseDialog = (...args) => shared.purchaseDialog(...args);
  const render = (...args) => shared.render(...args);
  const selected = (...args) => shared.selected(...args);
  const storePriceRow = (...args) => shared.storePriceRow(...args);

  function battleCardArt(i) {
    const art = el('div', 'battleCardArt');
    const bg = battleCardBackground(i.cardIndex);
    if (bg) art.style.backgroundImage = bg;
    else art.classList.add('battleCardStandard');
    return art;
  }
  function battleCardPreview(i, team, d) {
    const wrap = el('div', 'battleCardPreview'),
      banner = el('div', 'battleCardPreviewHead', tr('HOW THEY WILL SEE YOU', 'ТАК ВАС ПОБАЧАТЬ')),
      art = battleCardArt(i),
      cv = el('canvas', 'battleCardPreviewCanvas');
    banner.style.background = teams[team].hex;
    art.style.backgroundImage = battleCardBackground(i.cardIndex, team);
    const nick = $('nickname').value.trim(),
      identity = el('div', 'combatCardPlayerIdentity'),
      label = el('strong', 'combatCardPlayerName', combatCardPlayerIdentity(nick, progression.info(xp).level));
    identity.append(label, el('span', 'watchClan'));
    window.paintOwnCombatCardIdentity?.(identity);
    art.append(cv, identity);
    wrap.append(banner, art);
    cv.dataset.skinFullDetail = '1';
    cv.setAttribute('aria-label', tr("YOUR EQUIPPED CHARACTER", "ВАШ ЕКІПІРОВАНИЙ ПЕРСОНАЖ"));
    mountCombatCard(cv, team, d, 'primary', 'collection');
    return wrap;
  }
  function renderBattleCards(container, content, s, inventory) {
    content.classList.add('storeCatalog', 'battleCardCatalog');
    const list = el('div', 'storeCatalogList'),
      grid = el('div', 'shop-item-grid storeItemGrid battleCardGrid'),
      panel = el('section', 'storeItemPanel battleCardDetail');
    grid.dataset.inventory = String(inventory);
    list.append(grid);
    content.append(list, panel);
    const items = battleCardCatalog
      .filter((i) => !inventory || shopEconomy.available(i.id, 'all'))
      .sort(
        (a, b) =>
          (inventory ? Number(b.cardIndex === 0) - Number(a.cardIndex === 0) : 0) ||
          (inventory ? inventoryAcquisitionCompare : shopPriceCompare)(a, b)
      );
    let picked =
      items.find((i) => i.id === s.selectedBattleCardId) ||
      (inventory && items.find((i) => i.id === equippedBattleCard().id)) ||
      items[0];
    if (!picked) {
      grid.append(window.uiState('empty', tr("NO ITEMS MATCH THE SELECTED FILTERS", "НЕМАЄ ПРЕДМЕТІВ ЗА ВИБРАНИМИ ФІЛЬТРАМИ"), '', {icon: 'empty'}));
      panel.hidden = true;
      return;
    }
    const cards = new Map();
    function show() {
      const changed = s.selectedBattleCardId !== picked.id;
      s.selectedBattleCardId = picked.id;
      for (const [id, b] of cards) {
        b.classList.toggle('active', id === picked.id);
        b.setAttribute('aria-pressed', String(id === picked.id));
      }
      const team = Number.isInteger(s.battleCardPreviewTeam) && teams[s.battleCardPreviewTeam] ? s.battleCardPreviewTeam : 0;
      const d = getInventoryLoadout();
      Object.assign(d, { team, outfit: characterOutfit(d.role), category: 'primary' });
      const teamButtons = el('div', 'skinSetTeams battleCardTeams');
      for (const [n, caption] of [
        ["BLUE", "СИНІ"],
        ["RED", "ЧЕРВОНІ"],
        ["GREEN", "ЗЕЛЕНІ"],
        ["YELLOW", "ЖОВТІ"]
      ].entries()) {
        const b = button(
          '',
          () => {
            if (team === n) return;
            s.battleCardPreviewTeam = n;
            show();
            panel.querySelector('[data-card-team="' + n + '"]')?.focus?.({ preventScroll: true });
          },
          'skinSetTeam teamSelectionChip'
        );
        b.dataset.cardTeam = String(n);
        b.style.setProperty('--sideDeploymentMenu', teams[n].hex);
        b.classList.toggle('selected', team === n);
        b.setAttribute('aria-pressed', String(team === n));
        b.append(el('strong', 'teamChipTitle', tr(...caption)));
        teamButtons.append(b);
      }
      const loadout = el('div', 'battleCardLoadout');
      loadout.append(
        el('small', '', tr("SELECTED CLASS", "ВИБРАНИЙ КЛАС") + ': ' + tr(...roleNames[d.role])),
        el('strong', '', tr("PRIMARY WEAPON", "ОСНОВНА ЗБРОЯ") + ': ' + primaryName(d.k))
      );
      panel.replaceChildren(
        battleCardPreview(picked, team, d),
        teamButtons,
        loadout,
        el('h3', 'storeItemName', name(picked)),
        el('p', 'storeItemDesc', tr(picked.desc, picked.ukdesc))
      );
      if (changed) panel.scrollTop = panel.scrollLeft = 0;
      shared.renderItemCharacteristics(panel, picked, { inventory });
      const owned = shopEconomy.available(picked.id, 'all'),
        equipped = equippedBattleCard().id === picked.id;
      if (inventory) {
        const b = button(
          equipped ? tr("EQUIPPED", "ЕКІПІРОВАНО") : tr("EQUIP", "ЕКІПІРУВАТИ"),
          () => {
            if (equipBattleCard(picked)) {
              delete container.dataset.shopSignature;
              render(container, true);
            }
          },
          'storeItemBuy shop-buy-button'
        );
        b.dataset.shopFocusKey = 'equip';
        b.disabled = equipped || !owned;
        panel.append(b);
      } else if (owned) {
        const b = button(tr("OWNED", "ПРИДБАНО"), () => {}, 'storeItemBuy shop-buy-button');
        b.disabled = true;
        panel.append(b);
      } else {
        const price = storePriceRow(picked);
        panel.append(price);
        const b = button(
          tr("BUY", "КУПИТИ"),
          () =>
            purchaseDialog(
              picked,
              () => {
                delete container.dataset.shopSignature;
                render(container, false);
              },
              battleCardArt(picked)
            ),
          'storeItemBuy shop-buy-button'
        );
        b.dataset.shopFocusKey = 'purchase';
        b.disabled = shopEconomy.spending || shopEconomy.balance === null;
        panel.append(b);
      }
    }
    renderFlatCatalog(
      grid,
      items,
      (i) => {
        const b = button(
          '',
          () => {
            if (picked.id === i.id) return;
            picked = i;
            show();
          },
          'shop-item-card storeItemTile battleCardTile'
        );
        b.dataset.card = i.id;
        b.dataset.shopItemKey = i.id;
        b.append(battleCardArt(i));
        const meta = el('div', 'battleCardMeta');
        meta.append(el('strong', '', name(i)));
        if (inventory) {
          if (i.id === equippedBattleCard().id)
            meta.append(el('small', 'equippedItemStatus', tr("EQUIPPED", "ЕКІПІРОВАНО")));
        } else if (shopEconomy.available(i.id, 'all'))
          meta.append(el('small', 'skinSetOwned', tr("OWNED", "ПРИДБАНО")));
        else meta.append(coin(i.price));
        b.append(meta);
        cards.set(i.id, b);
        return b;
      }
    );
    show();
  }
  function inventoryCategoryEntries(k) {
    if (k === 'battlecards')
      return battleCardCatalog.filter((i) => shopEconomy.available(i.id, 'all')).map((item) => ({ item }));
    if (k === 'skins')
      return Object.keys(combatClasses).flatMap((role) =>
        characterSkinCatalog
          .filter((i) => skinAllowed(i, role) && shopEconomy.available(i.id, role))
          .map((i) => ({ item: i, role }))
      );
    return shopCatalog
      .filter((i) => groups[k]?.includes(i.kind) && selected(i, 'all'))
      .map((item) => ({ item }));
  }
  // Фіксовані обкладинки категорій не читають володіння, кількість, екіпіровані скіни чи камуфляжі. Прибираємо нерівні прозорі поля лише обкладинок без розтягування зображень.
  const categoryCoverCache = new Map();
  function findCategoryCoverBounds(data, w, h) {
    let x0 = w,
      y0 = h,
      x1 = -1,
      y1 = -1;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (data[(y * w + x) * 4 + 3] < 8) continue;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    if (x1 < x0 || y1 < y0) return null;
    const width = x1 - x0 + 1,
      height = y1 - y0 + 1,
      pad = Math.max(2, Math.ceil(Math.max(width, height) * 0.02));
    return { x: x0, y: y0, width, height, pad };
  }
  function normalizeCategoryCover(im) {
    // Полотна персонажів уже мають кадрування за геометрією та звичайне спостереження за розміром.
    if (im.tagName !== 'IMG') return im;
    const crop = async () => {
      // Спочатку завершуємо спільний paintIcon. Зміна src у події load
      // перериває decode(), і готова обкладинка помилково стає «failed».
      const original = im.equipmentIconReady;
      if (original && !await original) return;
      const src = im.currentSrc || im.src,
        w = im.naturalWidth,
        h = im.naturalHeight;
      if (!src || !w || !h || w * h > 4194304 || im.equipmentIconReady !== original) return;
      let url = categoryCoverCache.get(src);
      if (!url) {
        try {
          const cv = document.createElement('canvas');
          cv.width = w;
          cv.height = h;
          const g = cv.getContext('2d', { willReadFrequently: true });
          g.drawImage(im, 0, 0);
          const box = findCategoryCoverBounds(g.getImageData(0, 0, w, h).data, w, h);
          if (!box) return;
          const { x, y, width, height, pad } = box,
            framed = document.createElement('canvas');
          framed.width = width + 2 * pad;
          framed.height = height + 2 * pad;
          framed.getContext('2d').drawImage(cv, x, y, width, height, pad, pad, width, height);
          url = framed.toDataURL('image/png');
          if (categoryCoverCache.size >= 18) categoryCoverCache.delete(categoryCoverCache.keys().next().value);
          categoryCoverCache.set(src, url);
        } catch { return; }
      }
      // Оригінал лишається видимим до готовності нового кадрування.
      // Не запускаємо другий paintIcon, який знову приховав би картку.
      if (await preloadEquipmentIcon(url) && im.equipmentIconReady === original &&
          (im.currentSrc || im.src) === src && url !== src) im.src = url;
    };
    if (im.equipmentIconReady || (im.complete && im.naturalWidth)) void crop();
    else im.addEventListener('load', () => void crop(), { once: true });
    return im;
  }
  function createCategoryCover(k, inventory) {
    if (k === 'gifts') {
      const im = el('img', 'shopCategoryAsset');
      im.src = 'game/assets/gifts/standard.webp';
      im.alt = '';
      im.draggable = false;
      return im;
    }
    if (k === 'battlecards') {
      const cover = el('div', 'battleCardCover');
      for (const key of ['forest', 'ridge', 'relay']) {
        const im = el('img', 'battleCardCoverLayer');
        im.src = 'game/assets/battlecards/' + key + '.webp';
        im.alt = '';
        im.draggable = false;
        cover.append(im);
      }
      return cover;
    }
    if (k === 'skins') {
      const id = inventory ? 'skin:standard' : 'skin:urban',
        skin = characterSkinCatalog.find((i) => i.id === id);
      const cv = skinPortraitCanvas(skin, 0, 'assault');
      cv.dataset.skinCoverBottom = '1';
      return cv;
    }
    if (k === 'sprays') return createCategoryAssetPreview('spray:target');
    if (k === 'premium') return createCategoryModelPreview('primary:vx91');
    return createCategoryModelPreview({ weapons: 'primary:kx07', equipment: 'vest:heavy', blocks: 'block:health' }[k]);
  }
  function renderInventoryHome(container, content, s) {
    content.classList.add('shopCategoryHome');
    window.refreshGiftAlerts?.();
    const grid = el('div', 'inventoryCategoryGrid');
    const labels = {
      weapons: ["ITEMS", "ПРЕДМЕТІВ"],
      equipment: ["ITEMS", "ПРЕДМЕТІВ"],
      blocks: ["TYPES", "ВИДІВ"],
      skins: ["SKINS", "СКІНІВ"],
      battlecards: ["CARDS", "КАРТОК"],
      sprays: ["TYPES", "ВИДІВ"],
      gifts: ["GIFTS", "ПОДАРУНКІВ"]
    };
    for (const k of ['weapons', 'equipment', 'blocks', 'skins', 'battlecards', 'sprays', 'gifts']) {
      const entries = k === 'gifts' ? [] : inventoryCategoryEntries(k);
      const count = k === 'gifts' ? (window.inventoryGiftCount?.() ?? null) : entries.length;
      // На головній інвентарю показуємо лише категорії з фактично придбаним вмістом.
      if (k === 'gifts' ? !window.accountService?.signedIn : !(count > 0)) continue;
      const tile = button(
        '',
        () => openShopCategory(container, true, s, k),
        'inventoryCategoryTile shopCategory-' + k
      );
      tile.dataset.category = k;
      const art = el('span', 'inventoryCategoryArt');
      art.setAttribute('aria-hidden', 'true');
      const cover = normalizeCategoryCover(createCategoryCover(k, true));
      cover.classList.remove('shopCategoryModel', 'shopCategoryAsset');
      cover.classList.add('inventoryCategoryModel');
      art.append(cover);
      const name = collectionText(...names[k]),
        summary = tr(...labels[k]) + ': ' + (count ?? '—');
      const copy = el('span', 'inventoryCategoryCopy');
      copy.append(
        el('strong', 'inventoryCategoryTitle', name),
        el('span', 'inventoryCategoryCount', String(count ?? '—'))
      );
      const arrow = el('span', 'inventoryCategoryArrow', tr("VIEW COLLECTION", "ПЕРЕГЛЯНУТИ"));
      arrow.append(window.createGameIcon('chevronRight'));
      arrow.setAttribute('aria-hidden', 'true');
      copy.append(arrow);
      tile.setAttribute('aria-label', name + ' — ' + summary);
      tile.append(copy, art);
      grid.append(tile);
    }
    if (!grid.childElementCount) {
      const loading = shopEconomy.loading || window.giftSectionLoading?.();
      content.append(
        window.uiState(
          loading ? 'loading' : 'empty',
          loading
            ? tr("LOADING INVENTORY", "ЗАВАНТАЖЕННЯ ІНВЕНТАРЮ")
            : tr("INVENTORY IS EMPTY", "ІНВЕНТАР ПОРОЖНІЙ"),
          '',
          { icon: 'empty' }
        )
      );
    } else content.append(grid);
    container.append(content);
  }
  function renderShopCategoryHome(container, content, s, inventory) {
    if (inventory) return renderInventoryHome(container, content, s);
    content.classList.add('shopCategoryHome');
    const grid = el('div', 'shopCategoryGrid');
    for (const k of ['weapons', 'equipment', 'blocks', 'skins', 'battlecards', 'sprays', 'premium']) {
      const tile = document.getElementById('shop-category-tile-template').content.firstElementChild.cloneNode(true);
      tile.classList.add('shopCategory-' + k);
      tile.onclick = () => openShopCategory(container, inventory, s, k);
      tile.dataset.category = k;
      tile.setAttribute('aria-label', collectionText(...names[k]));
      tile.querySelector('.shopCategoryArt').append(normalizeCategoryCover(createCategoryCover(k, false)));
      tile.querySelector('.shopCategoryTitle').textContent = collectionText(...names[k]);
      tile.querySelector('.shopCategoryDesc').textContent = collectionText(...categoryDescriptions[k]);
      tile.querySelector('.shopCategoryArrow').append(window.createGameIcon('chevronRight'));
      grid.append(tile);
    }
    content.append(grid);
    container.append(content);
  }
  function changeShopCategoryFilter(s, field, value) {
    if (s[field] === value) return false;
    s[field] = value;
    // Новий клас починається з усіх типів предметів; вибір іншого типу
    // не скидає клас. Стан екіпірування не належить тимчасовій формі.
    if (field === 'role') s.sub = 'all';
    s.itemPick = null;
    s.weapon = '';
    s.editorTab = 'finish';
    s.preview = null;
    s.camera = null;
    s.shelfScroll = {};
    if (field === 'skinRole') {
      s.skinPick = null;
      s.skinTeam = 0;
      delete s.skinCamera;
      delete s.skinCameraReady;
    }
    return true;
  }
  function renderCategoryHeader(container, s, inventory) {
    const bar = el('div', 'shopCategoryHeader menuSectionToolbar'),
      back = button(collectionText("BACK", "НАЗАД"), () => openShopCategory(container, inventory, s, 'home'), 'shopCategoryBack menuToolbarBack');
    bar.append(back, el('h2', 'shopCategoryHeading menuToolbarTitle', collectionText(...names[s.category])));
    // Ті самі доступні клавіатурі списки вибору, що й у налаштуваннях та перегляді серверів.
    const filters = el('div', 'shopCategoryFilters menuToolbarFilters');
    const addFilter = (field, title, choices) => {
      const choice = el('select', 'shopCategorySelect');
      choice.dataset.filter = field;
      choice.setAttribute('aria-label', title);
      for (const [value, caption] of choices) {
        const o = el('option', '', caption);
        o.value = value;
        choice.append(o);
      }
      choice.value =
        field === 'skinRole' ? (Object.hasOwn(combatClasses, s[field]) ? s[field] : 'all') : s[field];
      choice.addEventListener('change', () => {
        if (!changeShopCategoryFilter(s, field, choice.value)) return;
        render(container, inventory);
        resetShopCategoryScroll(container, inventory);
        const next = container.querySelector('.shopCategorySelect[data-filter="' + field + '"]');
        if (next)
          (next.parentElement?.querySelector('.gameDropdownButton') || next).focus?.({ preventScroll: true });
      });
      filters.append(choice);
    };
    if (groups[s.category].length > 1)
      addFilter(
        'sub',
        tr("ITEM TYPE", "ТИП ПРЕДМЕТА"),
        ['all', ...groups[s.category]].map((k) => [k, collectionText(...subs[k])])
      );
    if (['weapons', 'equipment'].includes(s.category))
      addFilter(
        'role',
        tr("CLASS", "КЛАС"),
        ['all', ...Object.keys(combatClasses)].map((k) => [
          k,
          k === 'all' ? tr("ALL CLASSES", "УСІ КЛАСИ") : tr(...roleNames[k])
        ])
      );
    if (s.category === 'skins')
      addFilter(
        'skinRole',
        tr("CLASS", "КЛАС"),
        ['all', ...Object.keys(combatClasses)].map((k) => [
          k,
          k === 'all' ? tr("ALL CLASSES", "УСІ КЛАСИ") : tr(...roleNames[k])
        ])
      );
    if (filters.childNodes.length) bar.append(filters);
    container.append(bar);
    for (const choice of filters.querySelectorAll('select')) window.menuStyledSelect?.(choice);
  }
  return { battleCardArt, battleCardPreview, renderBattleCards, inventoryCategoryEntries, categoryCoverCache, findCategoryCoverBounds, normalizeCategoryCover, createCategoryCover, renderInventoryHome, renderShopCategoryHome, renderCategoryHeader };
})(shopViewContext));
