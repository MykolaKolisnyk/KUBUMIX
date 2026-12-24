// Інвентар спреїв, ціни, екіпірування, список товарів та панель обраного предмета.

'use strict';

Object.assign(shopViewContext, ((shared) => {
  const { button, coin, storeItemDescriptions, el, enterStudioFullscreen, groups, image, label, name, names, openStudioScreen, purchaseDialog, selected, state, subs, tr } = shared;
  const render = (...args) => shared.render(...args);

  function renderSprayInventory(container, content, s) {
    const supply = s.category === 'blocks',
      kind = supply ? 'block' : 'spray',
      key = supply ? 'blocks' : 'sprays',
      slotKey = supply ? 'supplyInventorySlot' : 'spraySlot',
      pickKey = supply ? 'supplyInventorySelection' : 'sprayPick',
      hotkey = supply ? String(keyboardBindings.KeyB || 'KeyB').replace(/^Key|^Digit/, '') : sprayKeyLabel();
    // Інвентар показує лише придбані спреї.
    const items = shopCatalog
      .filter((i) => i.kind === kind && shopEconomy.available(i.id, 'all'))
      .sort(inventoryAcquisitionCompare);
    // Обраний слот та збережений спрей використовуємо лише у режимі інвентарю.
    const selection = collectionSelection(),
      slot = Number.isInteger(s[slotKey]) && s[slotKey] >= 0 && s[slotKey] < 4 ? s[slotKey] : 0;
    s[slotKey] = slot;
    // Не дозволяємо показувати непридбаний спрей в інвентарі.
    const picked =
      items.find((i) => i.id === s[pickKey]) ||
      items.find((i) => i.id === selection?.[key]?.[slot]) ||
      items[0];
    // Оновлюємо поточний екран після вибору чи покупки без створення окремого стану каталогу.
    const rerender = () => {
      delete container.dataset.shopSignature;
      render(container, true);
    };
    // Дві колонки: каталог та велика ілюстрація вибраного спрею.
    const layout = el('div', 'consumableInventoryLayout'),
      left = el('div', 'consumableInventoryLibrary'),
      right = el('aside', 'consumableInventoryPreview');
    // Той самий файл спрею використовується у магазині, інвентарі та на стіні у матчі.
    const art = (i) => {
      const im = el('img', 'consumableInventoryIcon');
      paintIcon(im, () => supply ? supplyIcon(i.key) : sprayAsset(i));
      im.alt = '';
      im.draggable = false;
      return im;
    };
    // Спільне правило нанесення: в інвентарі пояснюємо його поруч із керуванням.
    const usageRule = supply
      ? collectionText("ONE BLOCK PER PLACEMENT", "ОДИН БЛОК ЗА ВСТАНОВЛЕННЯ")
      : collectionText("ONE SPRAY PER USE, EVERY 15S", "ОДИН СПРЕЙ ЗА НАНЕСЕННЯ, КОЖНІ 15С");
    // Кількість відображаємо лише на плитці власного спрею, а не в слотах колеса.
    const footer = (i, showStock = false) => {
      const f = el('span', 'consumableTileFooter');
      f.append(el('span', 'consumableTileName', i ? collectionText(i.en, i.uk) : '—'));
      if (i && showStock) f.append(el('span', 'consumableTileCount', "X" + shopEconomy.quantity(i.id)));
      return f;
    };
    // Поміщаємо номер слота в куток плитки, а не поверх самого графіті.
    const badge = (n) => el('small', 'consumableSlotBadge', String(n + 1));
    // Налаштування бойового колеса.
    {
      // Чотири напрямки розміщені так само, як у бойовому колесі.
      const setup = el('div', 'consumableWheelSetup'),
        slots = el('div', 'consumableWheelSlots'),
        instructions = el('div', 'consumableSetupInfo');
      for (let n = 0; n < 4; n++) {
        // Вибираємо напрямок; існуючий спрей залишається встановленим до підтвердження.
        const item = shopEconomy.catalog.get(selection[key][n]),
          b = button(
            '',
            () => {
              const nextPick = item && shopEconomy.available(item.id, 'all') ? item.id : s[pickKey];
              if (s[slotKey] === n && s[pickKey] === nextPick) return;
              s[slotKey] = n;
              s[pickKey] = nextPick;
              rerender();
            },
            'consumableWheelSlot'
          );
        b.dataset.slot = String(n);
        b.classList.toggle('active', n === slot);
        // Порядковий номер та графіті доступні і з клавіатури, і візуально.
        b.setAttribute(
          'aria-label',
          collectionText("SLOT ", "СЛОТ ") +
            (n + 1) +
            ': ' +
            (item ? collectionText(item.en, item.uk) : collectionText("EMPTY", "ВІЛЬНО"))
        );
        b.setAttribute('aria-pressed', String(n === slot));
        b.append(badge(n), item ? art(item) : el('strong', '', '+'), footer(item));
        slots.append(b);
      }
      // Показуємо відповідну клавішу в центрі схеми, без п'ятого слота.
      slots.append(el('span', 'consumableSetupHotkey', hotkey));
      // Пояснюємо керування та вибрану позицію, а не змішуємо придбання зі спорядженням.
      const current = shopEconomy.catalog.get(selection[key][slot]);
      instructions.append(
        el(
          'p',
          'consumableUsageHelp',
          (supply
            ? collectionText(
                "HOLD B AND CHOOSE A BLOCK. RELEASE B TO TAKE IT IN YOUR HANDS, THEN PRESS LMB TO PLACE IT.",
                "УТРИМУЙТЕ B, ВИБЕРІТЬ БЛОК І ВІДПУСТІТЬ B, ЩОБ ВЗЯТИ ЙОГО В РУКИ. НАТИСНІТЬ ЛКМ ДЛЯ ВСТАНОВЛЕННЯ."
              ).replace(/\bB\b/g, hotkey)
            : collectionText(
                "HOLD V AND CHOOSE A SPRAY. RELEASE V, AIM AT A SURFACE AND PRESS LMB TO APPLY.",
                "УТРИМУЙТЕ V ТА ВИБЕРІТЬ СПРЕЙ. ВІДПУСТІТЬ V, НАВЕДІТЬ НА ПОВЕРХНЮ ТА НАТИСНІТЬ ЛКМ."
              ).replace(/\bV\b/g, hotkey)) +
            ' ' +
            usageRule +
            '.'
        )
      );
      instructions.append(
        el(
          'strong',
          'consumableSelectedSlot',
          collectionText("SLOT ", "МІСЦЕ ") +
            (slot + 1) +
            ': ' +
            (current ? collectionText(current.en, current.uk) : collectionText("EMPTY", "ВІЛЬНО"))
        )
      );
      instructions.append(
        el(
          'p',
          'consumableUsageHelp',
          supply
            ? collectionText(
                "CHOOSE A POSITION AND A BLOCK, THEN PRESS EQUIP.",
                "ВИБЕРІТЬ МІСЦЕ НА КОЛЕСІ, ПОТІМ БЛОК НИЖЧЕ І НАТИСНІТЬ «ПОСТАВИТИ»."
              )
            : collectionText(
                "CHOOSE A POSITION, SELECT A SPRAY BELOW AND PRESS EQUIP.",
                "ВИБЕРІТЬ МІСЦЕ НА КОЛЕСІ, ПОТІМ СПРЕЙ НИЖЧЕ І НАТИСНІТЬ «ПОСТАВИТИ»."
              )
        )
      );
      // Дії стоять поруч із колесом, де видно поточний напрямок.
      const actions = el('div', 'consumableSetupActions'),
        assign = button(
          collectionText("EQUIP", "ПОСТАВИТИ"),
          () => {
            if (picked && chooseCollection(picked.id, slot)) rerender();
          },
          'consumableSetupAction'
        );
      assign.disabled = !picked || selection[key][slot] === picked.id;
      const clear = button(
        collectionText("CLEAR", "ОЧИСТИТИ"),
        () => {
          clearSpraySlot(slot, key);
          rerender();
        },
        'consumableSetupAction'
      );
      clear.disabled = !selection[key][slot];
      actions.append(assign, clear);
      instructions.append(actions);
      // Усі елементи схеми утворюють єдиний компактний блок.
      setup.append(slots, instructions);
      left.append(setup);
    }
    const grid = el('div', 'consumableInventoryGrid');
    if (!items.length)
      grid.append(
        el(
          'p',
          'consumableUsageHelp',
          supply
            ? collectionText("NO BLOCKS YET", "БЛОКІВ ПОКИ НЕМАЄ")
            : collectionText("NO SPRAYS YET", "СПРЕЇВ ПОКИ НЕМАЄ")
        )
      );
    // Маленькі плитки мають графіті зверху і назву або ціну в окремому нижньому рядку.
    const drawSpray = (i) => {
      const b = button(
          '',
          () => {
            if (picked?.id === i.id) return;
            s[pickKey] = i.id;
            rerender();
          },
          'consumableInventoryTile'
        ),
        name = collectionText(i.en, i.uk);
      b.dataset.shopItemKey = i.id;
      b.classList.toggle('active', picked?.id === i.id);
      b.setAttribute('aria-label', name);
      b.setAttribute('aria-pressed', String(picked?.id === i.id));
      b.title = name;
      // Номер на власній плитці показує, де вже встановлено цей спрей.
      const equippedSlot = selection[key].indexOf(i.id);
      if (equippedSlot >= 0) b.append(badge(equippedSlot));
      // Запас відображається на власних плитках.
      b.append(art(i), footer(i, true));
      return b;
    };
    for (const i of items) grid.append(drawSpray(i));
    left.append(grid);
    // Велике прев'ю відображає вибраний спрей та правила його використання.
    if (picked) {
      const preview = el('div', supply ? 'consumablePreviewSurface supplyPreviewSurface' : 'consumablePreviewSurface');
      preview.append(art(picked));
      right.append(
        preview,
        el('h3', 'consumablePreviewName', collectionText(picked.en, picked.uk))
      );
      const desc = storeItemDescriptions[picked.id];
      if (supply) right.append(el('p', 'storeItemDesc', collectionText(picked.desc, picked.ukdesc)));
      else if (desc) right.append(el('p', 'storeItemDesc', collectionText(...desc)));
      shared.renderItemCharacteristics(right, picked, { inventory: true });
    }
    // Без вибраного спрею окрема панель не потрібна: повідомлення вже є в каталозі.
    layout.append(left);
    if (picked) layout.append(right);
    content.append(layout);
  }
  // У магазині одна панель вибраного предмета і незалежний прокручуваний каталог.
  function storePriceRow(i, extraClass = '') {
    const row = el('div', 'storePriceRow' + (extraClass ? ' ' + extraClass : ''));
    row.append(el('span', 'storePriceLabel', tr("PRICE", "ЦІНА")), createStorePrice(i, 'storeItemPrice'));
    return row;
  }
  function createStorePrice(i, cls = '') {
    const price = coin(i.consumable ? String(i.price) + tr("/PC", "/ШТ") : i.price, cls + ' shopCoinPrice');
    if (i.consumable) price.title = tr("PRICE PER ITEM", "ЦІНА ЗА ШТУКУ");
    return price;
  }
  function isStoreItemLevelLocked(i, s, inventory = false) {
    return (
      !!i &&
      !inventory &&
      progression.info(xp).level < Number(i.level) &&
      (i.consumable || !selected(i, s.role))
    );
  }
  function formatStoreLevelLabel(i) {
    return tr("REQUIRES LEVEL ", "ПОТРІБЕН РІВЕНЬ ") + i.level;
  }
  // Інвентар екіпірує те саме збережене спорядження класу, що й екран висадки.
  const inventoryEquipFields = {
    primary: 'k',
    side: 'side',
    knife: 'knife',
    special: 'specialKind',
    grenade: 'grenadeKind',
    helmet: 'helmetType',
    vest: 'vestType'
  };
  function getInventoryLoadout() {
    const role = Object.hasOwn(combatClasses, selectedRole) ? selectedRole : 'assault';
    const d = restoreLoadout({
      role,
      k: combatClasses[role].weapons.includes(equipped) ? equipped : combatClasses[role].weapons[0],
      side: ownedEquipmentState.side || 'px05',
      optic116: primaryOpticSelection,
      sideOptic116: sideOpticSelection,
      knife: knifeChoice,
      blockKind: 'team',
      finish: primaryFinishSelection,
      sideFinish: sideFinishSelection,
      grenadeKind: selectedGrenadeKind,
      specialKind: selectedSpecialKind,
      helmet98: false,
      vest98: false,
      helmetType: 'none',
      vestType: 'none'
    });
    d.catalogMatchmakingMenu ||= Object.create(null);
    d.byRoleBotBrain ||= {};
    d.meleeByRole104 ||= {};
    d.roleLoadouts126 ||= {};
    return shopValidateLoadout(d);
  }
  function getInventoryRoleLoadout(d, role) {
    if (d.role === role) return d;
    const next = { ...d, role },
      prior = d.roleLoadouts126[role];
    if (prior) Object.assign(next, prior);
    else {
      next.k = shopPrimary(role).includes(d.byRoleBotBrain[role])
        ? d.byRoleBotBrain[role]
        : shopPrimary(role)[0];
      next.knife = d.meleeByRole104[role] || next.knife;
      const look = shopSavedWeaponLook('primary', next.k);
      next.optic116 = look.optic;
      next.finish = look.finish;
    }
    return shopValidateLoadout(next);
  }
  function getInventoryEquipRoles(i, s) {
    if (!inventoryEquipFields[i.kind]) return [];
    return Object.keys(combatClasses).filter(
      (role) =>
        (s.role === 'all' || role === s.role) &&
        shopEconomy.forRole(i, role) &&
        selected(i, role) &&
        (i.kind === 'primary'
          ? shopPrimary(role).includes(i.key)
          : i.kind === 'side'
            ? shopSide().includes(i.key)
            : i.kind === 'knife' || i.kind === 'grenade' || i.kind === 'special'
              ? shopKit(role, i.kind === 'special' ? 'specials' : i.kind).includes(i.key)
              : i.kind === 'helmet' || i.kind === 'vest'
                ? shopProtection(i.kind, i.key)
                : i.kind === 'block'
                  ? shopEconomy.quantity(i.id) > 0
                  : true)
    );
  }
  function getInventoryEquipRole(i, s, d) {
    const roles = getInventoryEquipRoles(i, s);
    return roles.includes(d.role) ? d.role : roles[0];
  }
  function isInventoryItemEquipped(i, s, d) {
    const roles = getInventoryEquipRoles(i, s);
    return (
      roles.length > 0 &&
      roles.every((role) => getInventoryRoleLoadout(d, role)[inventoryEquipFields[i.kind]] === i.key)
    );
  }
  function equipInventoryItem(i, s) {
    const roles = getInventoryEquipRoles(i, s);
    if (!roles.length) return false;
    const root = getInventoryLoadout(),
      field = inventoryEquipFields[i.kind];
    // Визначаємо кожен сумісний клас незалежно до зміни збережених слотів.
    const updates = roles.map((role) => ({ ...getInventoryRoleLoadout(root, role) }));
    for (const d of updates) {
      d[field] = i.key;
      if (i.kind === 'primary' || i.kind === 'side') {
        const look = shopSavedWeaponLook(i.kind, i.key);
        if (i.kind === 'primary') {
          d.optic116 = look.optic;
          d.finish = look.finish;
        } else {
          d.sideOptic116 = look.optic;
          d.sideFinish = look.finish;
        }
      }
      if (i.kind === 'helmet' || i.kind === 'vest') d[i.kind + '98'] = i.key !== 'none';
      shopValidateLoadout(d);
      if (d[field] !== i.key) return false;
    }
    // Записи мають спільні словники класів; остаточний запис не змінює активний клас.
    for (const d of updates) if (d.role !== root.role) saveLoadoutBotBrain(d);
    const active = updates.find((d) => d.role === root.role);
    saveLoadoutBotBrain(active || root);
    return true;
  }
  function inventoryEquipPanel(visual, i, s, container) {
    const roles = getInventoryEquipRoles(i, s);
    if (!roles.length) return false;
    const active = isInventoryItemEquipped(i, s, getInventoryLoadout());
    const action = button(
      active ? tr("EQUIPPED", "ЕКІПІРОВАНО") : tr("EQUIP", "ЕКІПІРУВАТИ"),
      () => {
        if (equipInventoryItem(i, s)) {
          delete container.dataset.shopSignature;
          render(container, true);
        }
      },
      'storeItemBuy shop-buy-button'
    );
    action.dataset.shopFocusKey = 'equip';
    action.disabled = active;
    visual.append(action);
    return true;
  }
  // Інтерактивні деталі предмета використовують ті самі сітки й контролер обертання, що й висадка.
  function storeItemOrbit(art, i) {
    const fallback = image(i, true);
    fallback.draggable = false;
    const getMesh = () => {
      const k = i.key;
      switch (i.kind) {
        case 'primary': {
          const look = shopSavedWeaponLook(i.kind, k);
          return primaryMesh(classes[k].gun, skins[look.finish].c, look.optic);
        }
        case 'side': {
          const look = shopSavedWeaponLook(i.kind, k);
          return pistolMesh(k, look.finish, look.optic);
        }
        case 'knife':
          return k === 'bx06' ? gearModel(7) : knifeMesh(k);
        case 'grenade':
          return grenadeModel(k);
        case 'special':
          return specialMesh(k);
        case 'block':
          return blockEquipmentMesh(k, 0);
        case 'helmet':
        case 'vest':
          return protectionMesh(i.kind, k);
      }
    };
    if (i.colors || !['primary', 'side', 'knife', 'grenade', 'special', 'helmet', 'vest', 'block'].includes(i.kind)) {
      art.append(fallback);
      return;
    }
    art.classList.add('storeItemOrbit');
    const cv = el('canvas', 'storeItemOrbitCanvas');
    cv.dataset.rendered = '0';
    art.append(fallback, cv);
    const camera = {};
    if (i.kind === 'helmet') deploymentCamera(camera, 'shopItemPreviewOrbit').yaw += Math.PI;
    mountDeploymentOrbit(cv, camera, 'shopItemPreviewOrbit', () => previewGeometry(false, getMesh()), 'inventory');
  }
  function storeItemPanel(panel, i, s, container, inventory = false) {
    if (isStoreItemLevelLocked(i, s, inventory)) i = null;
    const prior = deploymentOrbitActive.get('inventory:shopItemPreviewOrbit');
    if (prior && panel.contains(prior.canvas)) prior.dispose();
    panel.replaceChildren();
    panel.hidden = !i;
    if (!i) return;
    const info = el('div', 'storeItemInfo'),
      visual = el('div', 'storeItemVisual'),
      art = el('div', 'storeItemArt');
    const desc = storeItemDescriptions[i.id] || [i.desc || label(i), i.ukdesc || label(i)],
      kind = subs[i.kind] || names[s.category] || [i.kind, i.kind];
    info.append(
      el('small', 'shop-item-type', collectionText(...kind)),
      el('h3', 'storeItemName', name(i)),
      el('p', 'storeItemDesc', collectionText(...desc))
    );
    const r = inventory
        ? getInventoryEquipRole(i, s, getInventoryLoadout()) ||
          (s.role === 'all' ? roleKey(equipped) : s.role)
        : s.role === 'all'
          ? roleKey(equipped)
          : s.role,
      base = getCombatRoleDefinition(combatClasses[r]?.weapons[0] || equipped).armor;
    shared.renderItemCharacteristics(info, i, { base, role: i.kind === 'vest' ? r : null, inventory });
    if (i.kind === 'block') {
      info.append(
        el(
          'p',
          'storeItemNote',
          tr(
            "AVAILABLE TO ALL TEAMS. PLACE WITH B IN BATTLE.",
            "ДЛЯ ВСІХ КОМАНД. У БОЮ ВСТАНОВЛЮЄТЬСЯ ЧЕРЕЗ B."
          )
        )
      );
      storeItemOrbit(art, i);
    } else if (i.kind === 'spray') {
      art.classList.add('storeConsumableArt', 'consumablePreviewSurface');
      art.append(image(i, true));
      info.append(
        el('p', 'storeItemNote', tr("ONE SPRAY PER USE, EVERY 15S", "ОДИН СПРЕЙ ЗА НАНЕСЕННЯ, КОЖНІ 15С"))
      );
      if (i.premiumPurchaseOnly)
        info.append(
          el(
            'p',
            'storeItemNote',
            tr(
              "PREMIUM REQUIRED TO PURCHASE. OWNED SPRAYS REMAIN AFTER EXPIRATION.",
              "ДЛЯ КУПІВЛІ ПОТРІБЕН ПРЕМІУМ. ПРИДБАНІ СПРЕЇ ЗАЛИШАЮТЬСЯ ПІСЛЯ ЙОГО ЗАВЕРШЕННЯ."
            )
          )
        );
    } else storeItemOrbit(art, i);

    if (inventory) {
      const canEquip = inventoryEquipPanel(visual, i, s, container);
      if (i.id !== 'primary:vx91' && ['primary', 'side'].includes(i.kind)) {
        const open = async () => {
          if (
            state.inventory !== s ||
            !container.isConnected ||
            container.hidden ||
            page !== 'stats' ||
            s.itemPick !== i.id
          )
            return;
          s.weapon = i.id;
          s.editorTab = 'finish';
          s.preview = { ...shopSavedWeaponLook(i.kind, i.key) };
          s.camera = weaponStudioView.camera();
          s.shelfScroll = {};
          openStudioScreen();
          void enterStudioFullscreen();
          render(container, true);
        };
        const edit = button(tr("WEAPON EDITOR", "РЕДАКТОР ЗБРОЇ"), open, 'storeItemBuy shop-edit-button');
        edit.dataset.shopFocusKey = 'editor';
        visual.append(edit);
      }
      panel.append(art, info);
      if (canEquip || ['primary', 'side'].includes(i.kind)) panel.append(visual);
      return;
    }
    const own = !i.consumable && selected(i, s.role),
      locked = progression.info(xp).level < i.level,
      premiumLocked = !!i.premiumPurchaseOnly && (!shopEconomy.premium.active || !shopEconomy.premium.enabled);
    const unavailable = (!!i.colors || i.kind === 'block') && !collectionCheckout();
    if (!own) visual.append(storePriceRow(i));
    const action = button(
      own
        ? tr("OWNED", "ПРИДБАНО")
        : premiumLocked
          ? tr("PREMIUM REQUIRED", "ПОТРІБЕН ПРЕМІУМ")
          : locked
            ? tr("REQUIRES LEVEL ", "ПОТРІБЕН РІВЕНЬ ") + i.level
            : tr("BUY", "КУПИТИ"),
      () => purchaseDialog(i, () => render(container, false)),
      'storeItemBuy shop-buy-button'
    );
    action.disabled =
      own ||
      premiumLocked ||
      locked ||
      unavailable ||
      shopEconomy.spending ||
      shopEconomy.balance === null ||
      (i.consumable && !shopEconomy.equipmentReady);
    action.dataset.shopFocusKey = 'purchase';
    visual.append(action);
    if (unavailable)
      info.append(
        el('small', 'storeItemNote', tr("ONLINE PURCHASES UNAVAILABLE", "ОНЛАЙН-ПОКУПКИ НЕДОСТУПНІ"))
      );
    panel.append(art, info, visual);
  }
  function renderStoreCatalog(container, content, s, inventory = false) {
    content.classList.add('storeCatalog');
    const listPane = el('div', 'storeCatalogList');
    if (shopEconomy.issue) {
      const notice = el('div', 'shop-notice', shopEconomy.issue);
      notice.append(button(tr("REFRESH", "ОНОВИТИ"), () => shopEconomy.refresh(true)));
      listPane.append(notice);
    }
    const list = shopCatalog.filter(
      (i) =>
        groups[s.category].includes(i.kind) &&
        (s.sub === 'all' || s.sub === i.kind) &&
        shopEconomy.forRole(i, s.role) &&
        (inventory
          ? selected(i, s.role)
          : s.category === 'sprays' || (i.price > 0 && !shopEconomy.defaultFor(i, s.role)))
    );
    list.sort(inventory ? inventoryAcquisitionCompare : shopPriceCompare);
    const panel = el('section', 'storeItemPanel');
    panel.setAttribute('aria-label', tr("SELECTED ITEM", "ВИБРАНИЙ ПРЕДМЕТ"));
    content.append(listPane, panel);
    const grid = el('div', 'shop-item-grid storeItemGrid');
    grid.dataset.category = s.category;
    grid.dataset.inventory = String(inventory);
    const buttons = new Map();
    const select = (i) => {
      if (isStoreItemLevelLocked(i, s, inventory)) return;
      const changed = s.itemPick !== (i?.id || '');
      if (!changed && i && !panel.hidden && panel.childNodes.length) return;
      s.itemPick = i?.id || '';
      storeItemPanel(panel, i, s, container, inventory);
      if (changed) panel.scrollTop = panel.scrollLeft = 0;
      for (const [id, b] of buttons) {
        const active = id === s.itemPick;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', String(active));
      }
    };
    const loadout = inventory ? getInventoryLoadout() : null;
    const drawCard = (i) => {
      const b = button('', () => select(i), 'shop-item-card storeItemTile'),
        art = el('div', 'shop-item-image');
      art.append(image(i));
      b.dataset.shopItemKey = i.id;
      const locked = isStoreItemLevelLocked(i, s, inventory);
      if (locked) {
        b.disabled = true;
        b.classList.add('storeItemLocked');
        const badge = el('span', 'storeItemLockBadge');
        badge.append(window.createGameIcon('lock'), el('span', '', formatStoreLevelLabel(i)));
        art.append(badge);
      }
      const caption = el('div', 'storeItemTileCaption');
      caption.append(el('h3', 'storeItemTileName', name(i)));
      if (inventory && i.consumable)
        caption.append(el('small', 'storeItemQuantity', "X" + shopEconomy.quantity(i.id)));
      if (inventory && isInventoryItemEquipped(i, s, loadout))
        caption.append(el('small', 'equippedItemStatus', tr("EQUIPPED", "ЕКІПІРОВАНО")));
      else if (!locked && !inventory && (i.consumable || !selected(i, s.role)))
        caption.append(createStorePrice(i, 'storeItemTilePrice'));
      b.append(art, caption);
      b.setAttribute('aria-label', name(i) + (locked ? ' — ' + formatStoreLevelLabel(i) : ''));
      b.title = name(i) + (locked ? ' — ' + formatStoreLevelLabel(i) : '');
      if (!inventory && i.premiumPurchaseOnly)
        caption.append(el('small', 'storeItemNote', tr("PREMIUM", "ПРЕМІУМ")));
      buttons.set(i.id, b);
      return b;
    };
    for (const i of list) grid.append(drawCard(i));
    if (!list.length)
      grid.append(
        window.uiState('search', tr("NO ITEMS MATCH THE SELECTED FILTERS", "НЕМАЄ ПРЕДМЕТІВ ЗА ВИБРАНИМИ ФІЛЬТРАМИ"), '', { icon: 'search' })
      );
    const eligible = list.filter((i) => !isStoreItemLevelLocked(i, s, inventory));
    listPane.append(grid);
    select(
      eligible.find((i) => i.id === s.itemPick) ||
        (inventory && eligible.find((i) => isInventoryItemEquipped(i, s, loadout))) ||
        eligible[0]
    );
    if (list.length && !eligible.length) {
      panel.hidden = false;
      panel.append(
        el(
          'p',
          'storeItemNote',
          tr("REACH THE REQUIRED LEVEL TO UNLOCK ITEMS", "ДОСЯГНІТЬ ПОТРІБНОГО РІВНЯ, ЩОБ ВІДКРИТИ ПРЕДМЕТИ")
        )
      );
    }
  }
  return { renderSprayInventory, storePriceRow, createStorePrice, isStoreItemLevelLocked, formatStoreLevelLabel, inventoryEquipFields, getInventoryLoadout, getInventoryRoleLoadout, getInventoryEquipRoles, getInventoryEquipRole, isInventoryItemEquipped, equipInventoryItem, inventoryEquipPanel, storeItemOrbit, storeItemPanel, renderStoreCatalog };
})(shopViewContext));
