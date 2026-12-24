// Портрети, сезонні групи, фільтри та перегляд скінів персонажів.

'use strict';

Object.assign(shopViewContext, ((shared) => {
  const { button, coin, el, state, tr } = shared;
  const label = (...args) => shared.label(...args);
  const purchaseDialog = (...args) => shared.purchaseDialog(...args);
  const render = (...args) => shared.render(...args);
  const storePriceRow = (...args) => shared.storePriceRow(...args);

  function skinPortraitData(i, role = normalizeSkinRole(i.roles[0])) {
    return {
      role,
      k: combatClasses[role].weapons[0],
      side: 'px05',
      finish: 0,
      outfit: i.outfit,
      helmet98: false,
      vest98: false,
      helmetType: 'none',
      vestType: 'none'
    };
  }
  // Готуємо лише видимі портрети зі спільних анімованих моделей персонажів.
  const portraitObservers = new Map();
  function disposeSkinPortraits(container) {
    for (const [cv, cleanup] of portraitObservers)
      if (!cv.isConnected || container?.contains(cv)) cleanup();
  }
  function skinPortraitCanvas(i, team = 0, role = normalizeSkinRole(i.roles[0])) {
    const cv = el('canvas', 'skinPortraitCanvas');
    cv.setAttribute('aria-label', tr(i.en, i.uk));
    cv.setAttribute('aria-busy', 'true');
    cv.dataset.modelLoading = '1';
    let pending = false, lastSize = '', observer = null, intersection = null, visible = false, disposed = false, retryTimer = 0, retryCount = 0;
    const cleanup = () => {
      disposed = true;
      clearTimeout(retryTimer);
      observer?.disconnect();
      intersection?.disconnect();
      portraitObservers.delete(cv);
      cv.previewRenderRevision = (cv.previewRenderRevision || 0) + 1;
    };
    portraitObservers.set(cv, cleanup);
    const paint = async () => {
      if (disposed || !visible) return;
      if (!cv.isConnected) { cleanup(); return; }
      const size = previewResourceKey() + ':' + cv.clientWidth + ':' + cv.clientHeight;
      if (cv.clientWidth < 4 || cv.clientHeight < 4 || size === lastSize || pending) return;
      pending = true;
      try {
        await window.ensureCharacterPreviewAssets(role, i.outfit);
        if (disposed || !cv.isConnected || !visible) return;
        const ok = await paintDeploymentOrbit(cv, portraitGeometry(team, skinPortraitData(i, role), 'skin'),
          Math.PI, 0, 1, 'skinPortrait');
        if (ok) {
          lastSize = size;
          retryCount = 0;
          clearTimeout(retryTimer); retryTimer = 0;
          delete cv.dataset.modelLoading;
          if (cv.dataset.modelError) cv.removeAttribute('title');
          delete cv.dataset.modelError;
          cv.removeAttribute('aria-busy');
        }
      } catch (e) {
        if (!disposed) {
          delete cv.dataset.modelLoading;
          cv.dataset.modelError = '1';
          cv.removeAttribute('aria-busy');
          cv.title = tr("COULD NOT LOAD MODEL", "НЕ ВДАЛОСЯ ЗАВАНТАЖИТИ МОДЕЛЬ");
          console.error('Skin portrait:', e);
        }
      } finally {
        pending = false;
        if (!disposed && visible && cv.isConnected) {
          if (previewResourceKey() + ':' + cv.clientWidth + ':' + cv.clientHeight !== size) requestAnimationFrame(paint);
          else if (lastSize !== size && !retryTimer && retryCount < 2)
            retryTimer = setTimeout(() => { retryTimer = 0; paint(); }, 180 * ++retryCount);
        }
      }
    };
    requestAnimationFrame(() => {
      if (disposed || !cv.isConnected) { cleanup(); return; }
      if (typeof IntersectionObserver === 'function') {
        intersection = new IntersectionObserver(entries => {
          if (!cv.isConnected) { cleanup(); return; }
          visible = entries.some(entry => entry.isIntersecting);
          if (visible) paint();
        });
        intersection.observe(cv);
      } else { visible = true; paint(); }
      if (typeof ResizeObserver === 'function') {
        observer = new ResizeObserver(paint);
        observer.observe(cv);
      }
    });
    return cv;
  }
  // Малі векторні піксельні іконки однакові за будь-якого масштабу UI й не залежать від системного шрифту.
  // Малюємо вже відсортований список, не змінюючи порядок власника каталогу.
  function renderFlatCatalog(grid, items, draw) {
    for (const item of items)
      grid.append(draw(item));
  }
  function renderSkinCatalog(container, content, s, inventory) {
    content.classList.add('storeCatalog', 'skinSetCatalog');
    const list = el('div', 'storeCatalogList'),
      grid = el('div', 'shop-item-grid storeItemGrid skinSetGrid'),
      panel = el('section', 'storeItemPanel skinSetDetail');
    grid.dataset.category = 'skins';
    grid.dataset.inventory = String(inventory);
    panel.setAttribute('aria-label', tr("SELECTED SKIN", "ВИБРАНИЙ СКІН"));
    const filter = s.skinRole && Object.hasOwn(combatClasses, s.skinRole) ? s.skinRole : 'all',
      roles = filter === 'all' ? Object.keys(combatClasses) : [filter];
    list.append(grid);
    content.append(list, panel);
    const items = roles
      .flatMap((role) =>
        characterSkinCatalog
          .filter((i) => skinAllowed(i, role) && (inventory ? shopEconomy.available(i.id, role) : i.price > 0))
          .map((i) => ({ ...i, skinRole: role, selectionKey: i.id + '@' + role }))
      )
      .sort(inventory ? inventoryAcquisitionCompare : shopPriceCompare);
    if (!items.length) {
      grid.append(
        window.uiState('empty', tr("NO SKINS FOR THIS CLASS YET", "ДЛЯ ЦЬОГО КЛАСУ ПОКИ НЕМАЄ СКІНІВ"), '', { icon: 'empty' })
      );
      panel.hidden = true;
      return;
    }
    let team = Number.isInteger(s.skinTeam) && s.skinTeam >= 0 && s.skinTeam < 4 ? s.skinTeam : 0;
    let picked =
      items.find((i) => i.selectionKey === s.skinPick) ||
      items.find((i) => i.id === s.skinPick) ||
      (inventory &&
        items.find(
          (i) =>
            i.skinRole === (filter === 'all' ? currentSkinRole() : filter) &&
            i.id === equippedCharacterSkin(i.skinRole).id
        )) ||
      items[0];
    const cards = new Map();
    const cameraKey = s.skinCamera || (s.skinCamera = {}),
      camera = deploymentCamera(cameraKey, 'operator');
    function show() {
      if (!picked) return;
      const role = picked.skinRole;
      const changed = s.skinPick !== picked.selectionKey;
      s.skinPick = picked.selectionKey;
      s.skinTeam = team;
      for (const [id, b] of cards) {
        const active = id === picked.selectionKey;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', String(active));
      }
      deploymentOrbitActive.get('inventory:skin')?.dispose();
      panel.replaceChildren();
      const art = el('div', 'skinSetLarge'),
        cv = el('canvas', 'skinPreviewCanvas'),
        teamButtons = el('div', 'skinSetTeams');
      cv.dataset.skinFullDetail = '1';
      art.append(cv);
      const d = skinPortraitData(picked, role),
        target = deploymentCamera(cameraKey, 'skin');
      if (!s.skinCameraReady) {
        target.yaw = camera.yaw + 0.12;
        target.pitch = camera.pitch;
        s.skinCameraReady = true;
      }
      // Починаємо завантаження вибраного скіна раніше за мініатюри.
      const ready = window.ensureCharacterPreviewAssets(role, picked.outfit, true);
      void ready.catch(() => {});
      mountDeploymentOrbit(cv, cameraKey, 'skin', () => portraitGeometry(team, d, 'skin'), 'inventory', () => ready);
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
            team = n;
            show();
            panel.querySelector('[data-team="' + n + '"]')?.focus?.({ preventScroll: true });
          },
          'skinSetTeam teamSelectionChip'
        );
        b.dataset.team = String(n);
        b.style.setProperty('--sideDeploymentMenu', teams[n].hex);
        b.classList.toggle('selected', team === n);
        b.setAttribute('aria-pressed', String(team === n));
        b.append(el('strong', 'teamChipTitle', tr(...caption)));
        teamButtons.append(b);
      }
      panel.append(
        art,
        teamButtons,
        el('h3', 'storeItemName', tr(picked.en, picked.uk)),
        el('p', 'storeItemDesc', tr(picked.desc, picked.ukdesc))
      );
      if (changed) panel.scrollTop = panel.scrollLeft = 0;
      shared.renderItemCharacteristics(panel, picked, { role, inventory });
      const owned = shopEconomy.available(picked.id, role),
        equippedSkin = equippedCharacterSkin(role).id === picked.id;
      if (inventory) {
        const b = button(
          equippedSkin ? tr("EQUIPPED", "ЕКІПІРОВАНО") : tr("EQUIP", "ЕКІПІРУВАТИ"),
          () => {
            if (equipCharacterSkin(picked, role)) {
              delete container.dataset.shopSignature;
              render(container, true);
            }
          },
          'storeItemBuy shop-buy-button'
        );
        b.dataset.shopFocusKey = 'equip';
        b.disabled = equippedSkin || !owned;
        panel.append(b);
      } else if (owned) {
        const b = button(tr("OWNED", "ПРИДБАНО"), () => {}, 'storeItemBuy shop-buy-button');
        b.disabled = true;
        panel.append(b);
      } else {
        const price = storePriceRow(picked);
        panel.append(price);
        const buy = button(
          tr("BUY", "КУПИТИ"),
          () =>
            purchaseDialog(
              picked,
              () => {
                delete container.dataset.shopSignature;
                render(container, false);
              },
              skinPortraitCanvas(picked, team, role)
            ),
          'storeItemBuy shop-buy-button'
        );
        buy.dataset.shopFocusKey = 'purchase';
        buy.disabled = shopEconomy.spending || shopEconomy.balance === null;
        panel.append(buy);
      }
    }
    renderFlatCatalog(
      grid,
      items,
      (i) => {
        const role = i.skinRole;
        const card = button(
            '',
            () => {
              if (picked.selectionKey === i.selectionKey) return;
              picked = i;
              show();
            },
            'shop-item-card storeItemTile skinSetCard'
          ),
          art = el('div', 'skinSetCardArt'),
          meta = el('div', 'skinSetMeta');
        card.dataset.skin = i.id;
        card.dataset.shopItemKey = i.selectionKey;
        card.dataset.role = role;
        card.title = tr(i.en, i.uk) + ' — ' + tr(...roleNames[role]);
        art.append(skinPortraitCanvas(i, 0, role));
        meta.append(el('h3', 'skinCardName', tr(i.en, i.uk)));
        meta.append(el('small', 'skinClassLabel', tr(...roleNames[role])));
        if (inventory) {
          if (i.id === equippedCharacterSkin(role).id) {
            meta.append(el('small', 'equippedItemStatus', tr("EQUIPPED", "ЕКІПІРОВАНО")));
          }
        } else if (shopEconomy.available(i.id, role))
          meta.append(el('small', 'skinSetOwned', tr("OWNED", "ПРИДБАНО")));
        else {
          meta.append(coin(i.price));
        }
        card.append(art, meta);
        cards.set(i.selectionKey, card);
        return card;
      }
    );
    show();
  }
  return { skinPortraitData, skinPortraitCanvas, renderFlatCatalog, renderSkinCatalog, disposeSkinPortraits };
})(shopViewContext));
