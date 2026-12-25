// Координує відображення магазину, перемикання розділів і публічні методи.

'use strict';

const shopView = ((shared) => {
  const { battleCardArt, closeStudioScreen, coin, defaults, el, openShopCategory, groups, image, name, names, premiumViewSignature, renderBattleCards, renderCategoryHeader, renderShopCategoryHome, renderEditor, renderPremiumShop, renderSkinCatalog, renderSprayInventory, renderStoreCatalog, skinPortraitCanvas, state } = shared;

  // Один стан прокрутки, вибору й фокуса для повторних рендерів усіх каталогів.
  // Явна навігація (категорія, фільтр, редактор) не успадковує попередні координати.
  function catalogViewKey(s) {
    return JSON.stringify([s.category, s.sub, s.role, s.skinRole, s.weapon, s.weapon ? s.editorTab : '']);
  }
  const renderedCatalogState = new WeakMap(), studioReturnViews = new WeakMap();
  const catalogItemSelector = '[data-shop-item-key]';
  const catalogFocusAttributes = Object.freeze({
    shopItemKey: 'data-shop-item-key', shopFocusKey: 'data-shop-focus-key',
    category: 'data-category', slot: 'data-slot', team: 'data-team', cardTeam: 'data-card-team'
  });
  const keyedFocusSelector = Object.values(catalogFocusAttributes).map(attribute => '[' + attribute + ']').join(', ');
  function catalogScrollTargets(container, inventory) {
    return {
      root: container, content: container.querySelector('.shop-content'),
      list: container.querySelector('.storeCatalogList'), detail: container.querySelector('.storeItemPanel'),
      gifts: container.querySelector('.profileGifts'), profile: inventory ? container.closest('.profileContent') : null
    };
  }
  const selectedKey = container => container.querySelector(catalogItemSelector + '[aria-pressed="true"]')?.dataset.shopItemKey || null;
  function captureCatalogView(container, inventory) {
    const targets = catalogScrollTargets(container, inventory);
    const scroll = Object.fromEntries(Object.entries(targets).map(([key, node]) =>
      [key, node ? {top: node.scrollTop, left: node.scrollLeft} : null]));
    const list = targets.list || targets.content,
      anchor = list && window.gameUiScroll.captureAnchor(list, list.querySelectorAll(catalogItemSelector));
    const active = document.activeElement,
      modalReturn = typeof gameModalLifecycle !== 'undefined' ? gameModalLifecycle.returnTarget() : null,
      focused = container.contains(active) ? active : container.contains(modalReturn) ? modalReturn : null,
      fromModal = !!focused && focused === modalReturn && focused !== active;
    let focusKey = null;
    if (focused) {
      const keyed = focused.closest(keyedFocusSelector);
      const filter = focused.closest('.gameDropdown')?.querySelector('select[data-filter]') || focused.closest('select[data-filter]');
      if (filter) focusKey = ['filter', filter.dataset.filter];
      else if (keyed) {
        for (const key of Object.keys(catalogFocusAttributes))
          if (keyed.dataset[key] !== undefined) { focusKey = [key, keyed.dataset[key]]; break; }
      } else if (focused.closest('.shopCategoryBack')) focusKey = ['back', ''];
    }
    return {scroll, anchor, anchorKey: anchor?.node.dataset.shopItemKey, selected: selectedKey(container),
      focused, fromModal, focusKey};
  }
  function restoreCatalogView(container, inventory, saved, sameView) {
    if (!sameView || !container.isConnected) return;
    const targets = catalogScrollTargets(container, inventory);
    const sameItem = saved.selected === selectedKey(container);
    for (const [key, node] of Object.entries(targets)) {
      const position = saved.scroll[key];
      if (!node || !position || (key === 'detail' && !sameItem)) continue;
      node.scrollTop = position.top;
      node.scrollLeft = position.left;
    }
    const list = targets.list || targets.content;
    if (list && saved.anchorKey !== undefined) {
      const replacement = [...list.querySelectorAll(catalogItemSelector)].find(node => node.dataset.shopItemKey === saved.anchorKey);
      if (replacement) window.gameUiScroll.restoreAnchor(list, saved.anchor, replacement);
    }
    if (!saved.focused) return;
    if (!saved.fromModal && ((document.activeElement !== document.body && document.activeElement !== saved.focused) ||
        document.querySelector('#modal:not([hidden]), .gameQuestion:not([hidden]), #fatal:not([hidden])'))) return;
    const canFocus = node => node?.isConnected && !node.disabled && !node.closest('[hidden], [inert], [aria-hidden="true"]') &&
      node.getClientRects().length > 0 && getComputedStyle(node).visibility === 'visible';
    const restoreFocus = node => {
      if (saved.fromModal) gameModalLifecycle.replaceReturnTarget(saved.focused, node);
      else node.focus({preventScroll: true});
    };
    if (canFocus(saved.focused)) { restoreFocus(saved.focused); return; }
    const [kind, value] = saved.focusKey || [];
    let target = null;
    if (kind === 'filter') {
      const field = [...container.querySelectorAll('select[data-filter]')].find(node => node.dataset.filter === value);
      target = field?.parentElement?.querySelector('.gameDropdownButton') || field;
    } else if (kind === 'back') target = container.querySelector('.shopCategoryBack');
    else if (kind) {
      const attribute = catalogFocusAttributes[kind];
      if (attribute) target = [...container.querySelectorAll('[' + attribute + ']')].find(node => node.dataset[kind] === value);
    }
    if (!canFocus(target) && saved.selected) target = [...container.querySelectorAll(catalogItemSelector)]
      .find(node => node.dataset.shopItemKey === selectedKey(container));
    if (canFocus(target)) restoreFocus(target);
  }

  function render(container, inventory = false) {
    if (!container || window.studioRangeSession || (!inventory && window.accountService?.isGuest)) return;
    const s = state[inventory ? 'inventory' : 'store'];
    if (
      (s.category !== 'home' && !Object.hasOwn(names, s.category)) ||
      (inventory && s.category === 'premium') ||
      (!inventory && s.category === 'gifts')
    )
      s.category = 'home';
    if (s.weapon === 'primary:vx91') { s.weapon = ''; s.preview = null; }
    // Статичні обкладинки магазину не залежать від балансу, преміуму
    // чи таймерів. Не знищуємо вже декодовані зображення при кожному оновленні рахунку.
    const staticShopHome = !inventory && s.category === 'home' && !s.weapon;
    const sig = staticShopHome ? JSON.stringify(['storeHome', previewScale(), shared.resetSerial,
      gameLanguage, previewAtlasKey(), shopEconomy.equipmentReady]) : JSON.stringify([
      previewScale(),
      previewAtlasKey(),
      shared.resetSerial,
      equippedBattleCard().id,
      inventory && s.category === 'home' ? window.inventoryGiftRenderSignature?.() : null,
      Object.keys(combatClasses).map((r) => equippedCharacterSkin(r).id),
      shopAppearanceSignature(),
      s.category === 'battlecards' ? [selectedRole, equipped] : null,
      JSON.stringify(collectionSelection()),
      gameLanguage,
      {
        role: s.role,
        skinRole: s.skinRole,
        equipRole: s.equipRole496,
        category: s.category,
        sub: s.sub,
        weapon: s.weapon,
        editorTab: s.editorTab,
        preview: s.preview,
        spraySlot: s.spraySlot,
        sprayPick: s.sprayPick,
        supplyInventorySlot: s.supplyInventorySlot,
        supplyInventorySelection: s.supplyInventorySelection
      },
      shopEconomy.premium.active,
      premiumViewSignature(s),
      ['skins', 'battlecards'].includes(s.category) ? shopEconomy.balance !== null : shopEconomy.balance,
      shopEconomy.spending,
      shopEconomy.balance === null && shopEconomy.loading,
      shopEconomy.equipmentReady,
      ['skins', 'battlecards'].includes(s.category) && shopEconomy.balance !== null ? '' : shopEconomy.issue,
      progression.info(xp).level,
      [...shopEconomy.owned].sort(),
      shopEconomy.acquisitionOrder,
      shopCatalog.filter((i) => i.consumable).map((i) => shopEconomy.quantity(i.id))
    ]);
    if (container.dataset.shopSignature === sig) {
      if (inventory && s.category === 'gifts') {
        const pane = container.querySelector('.profileGifts');
        if (pane) window.renderGiftPage(pane);
      }
      return;
    }
    container.dataset.shopSignature = sig;
    const oldGiftPane = inventory && s.category === 'gifts' ? container.querySelector('.profileGifts') : null;
    const key = catalogViewKey(s), previousKey = container.dataset.shopViewKey,
      sameState = renderedCatalogState.get(container) === s;
    let sameView = previousKey === key && sameState;
    let saved = captureCatalogView(container, inventory);
    // Повернення з редактора відновлює саме той каталог, з якого його відкрили,
    // навіть якщо проміжний DOM було замінено порожньою панеллю.
    if (inventory && s.weapon && sameState && previousKey === catalogViewKey({...s, weapon: ''}))
      studioReturnViews.set(container, {state: s, key: previousKey, saved});
    else if (!s.weapon) {
      const prior = studioReturnViews.get(container);
      studioReturnViews.delete(container);
      if (prior?.state === s && prior.key === key) {
        saved = prior.saved;
        sameView = true;
      }
    } else if (!sameState) studioReturnViews.delete(container);
    container.dataset.shopViewKey = key;
    renderedCatalogState.set(container, s);
    if (saved.focused && !saved.fromModal && container.contains(document.activeElement)) window.closeGameDropdown?.();
    if (
      deploymentOrbitActive.get('inventory:skin')?.canvas &&
      container.contains(deploymentOrbitActive.get('inventory:skin').canvas)
    )
      deploymentOrbitActive.get('inventory:skin')?.dispose();
    const priorOrbit = deploymentOrbitActive.get('inventory:shopItemPreviewOrbit');
    if (priorOrbit && container.contains(priorOrbit.canvas)) priorOrbit.dispose();
    shared.disposeSkinPortraits(container);
    container.replaceChildren();
    container.classList.add('shop-panel');
    const content = el('div', 'shop-content');
    // Категорія й вкладка редактора — навігація. Баланс, вибір предмета й таймери — ні.
    const route = JSON.stringify([s.category, s.weapon, s.weapon ? s.editorTab : '', s.sub, s.role, s.skinRole]);
    const revealRoute = !s.weapon && container.dataset.shopRenderedRoute && container.dataset.shopRenderedRoute !== route;
    // Викликаємо після синхронної побудови плиток і відновлення прокрутки.
    if (revealRoute) queueMicrotask(() => {
      if (container.dataset.shopRenderedRoute === route && content.isConnected)
        window.menuUiMotion?.enterMenuContent(content, 'store');
    });
    container.dataset.shopRenderedRoute = route;
    try {
      if (inventory && s.weapon) {
        container.append(content);
        renderEditor(container, s, content);
        return;
      }
      // Магазин та інвентар мають спільну плиткову навігацію з окремими станами.
      if (s.category === 'home') {
        renderShopCategoryHome(container, content, s, inventory);
        return;
      }
      // Відкрита категорія має спільний заголовок і повернення до плиток.
      renderCategoryHeader(container, s, inventory);
      container.append(content);
      if (inventory && s.category === 'gifts') {
        const pane = oldGiftPane || el('section', 'profileGifts');
        content.append(pane);
        window.renderGiftPage(pane);
        return;
      }
      if (s.category === 'premium') {
        renderPremiumShop(container, content, s);
        return;
      }
      if (['skins', 'battlecards'].includes(s.category)) {
        if (s.category === 'skins') renderSkinCatalog(container, content, s, inventory);
        else renderBattleCards(container, content, s, inventory);
        return;
      }
      if (inventory && ['sprays', 'blocks'].includes(s.category)) {
        renderSprayInventory(container, content, s);
        return;
      }
      // Одна реалізація каталогу і панелі для магазину та інвентарю.
      renderStoreCatalog(container, content, s, inventory);
    } finally {
      if (!s.weapon) {
        if (sameView) restoreCatalogView(container, inventory, saved, true);
        else shared.resetShopCategoryScroll?.(container, inventory);
      }
    }
  }
  // Інші вкладки викликають єдиний маршрутизатор після завершення завантаження модулів.
  shared.render = render;
  return {
    coinPrice: coin,
    render,
    refreshPremium(container, inventory = false) {
      if (state[inventory ? 'inventory' : 'store'].category === 'premium') render(container, inventory);
    },
    openCategory(container, category, inventory = false) {
      if (!inventory && window.accountService?.isGuest) return;
      openShopCategory(container, inventory, state[inventory ? 'inventory' : 'store'], category);
    },
    inventoryRewardGroups: (catalog) => {
      const by = {
        ...groups,
        skins: ['skin'],
        premium: ['premium'],
        weapons: [...groups.weapons, 'finish', 'optic', 'upgrade']
      };
      return ['weapons', 'equipment', 'blocks', 'skins', 'battlecards', 'sprays', 'premium'].map(k => [k, collectionText(...names[k]), catalog.filter(i => by[k].includes(i.kind))]).filter(g => g[2].length);
    },
    refreshInventoryGiftCards(container) {
      if (state.inventory.category === 'home') render(container, true);
    },
    rewardName: (id) => {
      const i = shopEconomy.catalog.get(id);
      if (!i) return id;
      return (i.weapon ? name(shopEconomy.catalog.get(i.weapon)) + ' — ' : '')+name(i);
    },
    rewardArt: (id) => {
      if (id.startsWith('premium:')) return window.makePremiumCrown?.() || window.createGameIcon('gift');

      const i = shopEconomy.catalog.get(id);
      if (!i) return el('img', 'shop-item-art');
      if (i.kind === 'battlecard') return battleCardArt(i);
      if (i.kind === 'skin') return skinPortraitCanvas(i);
      if (i.kind === 'finish' || i.kind === 'optic' || i.kind === 'upgrade') {
        const w = shopEconomy.catalog.get(i.weapon);
        if (w) return image(w);
      }
      const im = el('img', 'shop-item-art');
      im.alt = '';
      try {
        const mesh =
          i.kind === 'grenade' ? grenadeModel(i.key) : i.kind === 'special' ? specialMesh(i.key) : null;
        if (!mesh?.length) return image(i);
        paintIcon(im, () => weaponIcon(mesh, 'dailyRewardModelIcon:' + id, null, null, false, 0, true));
      } catch {
        return image(i);
      }
      return im;
    },
    reset(inventory = false) {
      const key = inventory ? 'inventory' : 'store';
      if (inventory) closeStudioScreen();
      if (state[key].category === 'skins') deploymentOrbitActive.get('inventory:skin')?.dispose();
      state[key] = defaults();
      shared.resetSerial++;
    }
  };
})(shopViewContext);
