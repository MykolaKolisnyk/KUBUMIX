// Бойові картки, початкові сторінки магазину й інвентарю, фільтри та навігація.

'use strict';

Object.assign(shopViewContext, ((shared) => {
  const { button, coin, el, openShopCategory, groups, name, names, renderFlatCatalog, resetShopCategoryScroll, skinPortraitCanvas, subs, tr } = shared;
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
  function shopCategoryKeys(inventory) {
    const all = ['weapons', 'equipment', 'blocks', 'skins', 'battlecards', 'sprays'];
    if (!inventory) return [...all, 'premium'];
    const owned = all.filter(k => inventoryCategoryEntries(k).length > 0);
    if (window.accountService?.signedIn && !window.accountService?.isGuest) owned.push('gifts');
    return owned;
  }
  function renderCategoryTabs(bar, container, s, inventory, categories) {
    const nav = el('nav', 'shopCategoryTabs');
    nav.setAttribute('aria-label', inventory ? tr("INVENTORY", "ІНВЕНТАР") : tr("SHOP", "МАГАЗИН"));
    for (const k of categories) {
      const label = collectionText(...names[k]);
      const b = button(label, () => openShopCategory(container, inventory, s, k), 'shopCategoryTab');
      b.dataset.category = k;
      b.classList.toggle('active', s.category === k);
      b.setAttribute('aria-pressed', String(s.category === k));
      nav.append(b);
    }
    bar.append(nav);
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
  function renderCategoryHeader(container, s, inventory, categories) {
    const bar = el('div', 'shopCategoryHeader menuSectionToolbar');
    renderCategoryTabs(bar, container, s, inventory, categories);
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
  return { battleCardArt, battleCardPreview, renderBattleCards, inventoryCategoryEntries, shopCategoryKeys, renderCategoryHeader };
})(shopViewContext));
