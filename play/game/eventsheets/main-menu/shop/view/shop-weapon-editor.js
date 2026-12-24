// Налаштування зброї, оздоблення, приціли, покращення та студія зброї.

'use strict';

Object.assign(shopViewContext, ((shared) => {
  const { button, closeStudioScreen, coin, el, name, openStudioScreen, purchaseDialog, selected, state, tr, weaponImage } = shared;
  const render = (...args) => shared.render(...args);
  const isStoreItemLevelLocked = (...args) => shared.isStoreItemLevelLocked(...args);
  const formatStoreLevelLabel = (...args) => shared.formatStoreLevelLabel(...args);
  const storePriceRow = (...args) => shared.storePriceRow(...args);

  function renderEditor(container, s, content) {
    const weapon = shopEconomy.catalog.get(s.weapon);
    if (!weapon || weapon.id === 'primary:vx91' || !['primary', 'side'].includes(weapon.kind) || !selected(weapon, 'all')) {
      closeStudioScreen();
      s.weapon = '';
      render(container, true);
      return;
    }
    const kind = weapon.kind,
      k = weapon.key,
      saved = shopSavedWeaponLook(kind, k),
      look = s.preview || { ...saved },
      cam = s.camera || (s.camera = weaponStudioView.camera());
    s.preview = look;
    const shell = el('div', 'weaponStudioView'),
      head = el('header', 'studioHead'),
      back = button(
        tr("BACK", "НАЗАД"),
        () => {
          closeStudioScreen();
          s.weapon = '';
          s.preview = null;
          s.camera = null;
          render(container, true);
          container.querySelector('.shop-edit-button')?.focus?.({ preventScroll: true });
        },
        'studioBack'
      ),
      title = el('div', 'studioTitle');
    title.append(
      el('h2', 'studioEditorItemTitle', name(weapon))
    );
    head.append(back, title);
    const finishItem = shopEconomy.catalog.get('finish:' + weapon.id + ':' + look.finish),
      opticItem = shopEconomy.catalog.get('optic:' + weapon.id + ':' + look.optic),
      changed = saved.finish !== look.finish || saved.optic !== look.optic;
    const applySelection = (item) => {
      if (isStoreItemLevelLocked(item, { role: 'all' })) return;
      if (shopSelectWeaponLook(kind, k, item, look)) shared.resetSerial++;
      render(container, true);
    };
    const resetBtn = button(
      tr("DISCARD CHANGES", "СКИНУТИ ЗМІНИ"),
      () => {
        s.preview = { ...shopSavedWeaponLook(kind, k) };
        render(container, true);
      },
      'studioQuiet'
    );
    if (changed) {
      head.append(resetBtn);
    }
    shell.append(head);
    const body = el('div', 'studioBody'),
      center = el('section', 'studioCenter'),
      toolbar = el('div', 'studioToolbar'),
      stage = el('div', 'studioPreviewStage'),
      hint = el('div', 'studioHint'),
      zoomLabel = el('span', 'studioZoom', '100%');
    const cameraControls = el('div', 'studioCamera'),
      modeControls = el('div', 'studioModes');
    let viewer;
    const views = [
      ['iso', '3/4', '3/4'],
      ['left', "LEFT", "ЗЛІВА"],
      ['right', "RIGHT", "СПРАВА"],
      ['top', "TOP", "ЗВЕРХУ"],
      ['bottom', "BOTTOM", "ЗНИЗУ"],
      ['front', "FRONT", "СПЕРЕДУ"],
      ['rear', "REAR", "ЗЗАДУ"]
    ];
    const allViews = [];
    function mark(id) {
      for (const [key, b] of allViews) {
        b.classList.toggle('active', key === id);
        b.setAttribute('aria-pressed', String(key === id));
      }
    }
    function orbitView(id = 'iso') {
      viewer.view(id);
      mark(id);
    }
    for (const [id, en, uk] of views) {
      const b = button(tr(en, uk), () => orbitView(id));
      allViews.push([id, b]);
      cameraControls.append(b);
    }
    const rangeBtn = button(tr("TEST AT RANGE", "ВИПРОБУВАТИ НА ПОЛІГОНІ"), () => {
      const snapshot = {
        ...s,
        camera: { ...cam, mode: 'orbit', preset: cam.preset === 'range' ? 'iso' : cam.preset },
        preview: { ...look },
        shelfScroll: { ...s.shelfScroll }
      };
      startStudioRange(
        kind,
        k,
        look,
        () => {
          window.returnToStudioInventory?.();
          Object.assign(state.inventory, snapshot);
          openStudioScreen();
          shared.resetSerial++;
          render(container, true);
        },
        () => {
          weaponStudioView.close();
          if (shared.studioLayer) shared.studioLayer.hidden = true;
        }
      );
    });
    rangeBtn.classList.add('studioRange');
    rangeBtn.prepend(window.createGameIcon('trainingRange'));
    head.append(rangeBtn);
    const auto = button(tr("AUTO ROTATE", "АВТООБЕРТАННЯ"), () => {
      const on = viewer.toggleAuto();
      auto.classList.toggle('active', on);
      auto.setAttribute('aria-pressed', String(on));
      mark('custom');
    });
    auto.disabled = cam.mode === 'range';
    modeControls.append(auto);
    const zoomMinus = button('−', () => viewer.zoom(1 / 1.25)),
      zoomPlus = button('+', () => viewer.zoom(1.25)),
      home = button(tr("RESET VIEW", "СКИНУТИ ОГЛЯД"), () => orbitView('iso'));
    zoomMinus.setAttribute('aria-label', tr("ZOOM OUT", "ВІДДАЛИТИ"));
    zoomPlus.setAttribute('aria-label', tr("ZOOM IN", "НАБЛИЗИТИ"));
    modeControls.append(zoomMinus, zoomLabel, zoomPlus, home);
    toolbar.append(cameraControls, modeControls);
    center.append(toolbar);
    const aimLabel = el(
        'div',
        'studioAimTag',
        tr("REAR VIEW, VISUAL INSPECTION ONLY", "ВИГЛЯД ЗЗАДУ, ВІЗУАЛЬНИЙ ОГЛЯД")
      ),
      reticle = el('div', 'studioAimMark');
    reticle.setAttribute('aria-hidden', 'true');
    hint.append(
      el(
        'span',
        'studioEditorMetadata',
        tr("DRAG — ROTATE", "ПЕРЕТЯГУВАННЯ — ОБЕРТАННЯ")
      ),
      el(
        'span',
        'studioEditorMetadata',
        tr("WHEEL / PINCH — ZOOM", "КОЛІЩАТКО / ДВА ПАЛЬЦІ — МАСШТАБ")
      ),
      el(
        'span',
        'studioEditorMetadata',
        tr("SHIFT + DRAG — PAN", "SHIFT + ПЕРЕТЯГУВАННЯ — ПЕРЕМІЩЕННЯ")
      )
    );
    stage.append(aimLabel, reticle, hint);
    center.append(stage);
    const summary = el('div', 'studioSummary');
    for (const [txt, i] of [
      [tr("CAMOUFLAGE", "КАМУФЛЯЖ"), finishItem],
      [tr("OPTIC", "ПРИЦІЛ"), opticItem]
    ]) {
      const part = el('span', 'ui-shopSystem-renderEditor-part-span');
      part.append(
        el('small', 'studioEditorOptionLabel', txt),
        el('strong', 'studioEditorOptionName', i ? name(i) : '—')
      );
      summary.append(part);
    }
    body.append(center);
    const inspector = el('aside', 'studioInspector'),
      heading = el(
        'h3',
        'ui-shopSystem-renderEditor-heading-h3',
        s.editorTab === 'upgrade'
          ? tr("WEAPON UPGRADES", "ПРОКАЧУВАННЯ ЗБРОЇ")
          : s.editorTab === 'finish'
            ? tr("CAMOUFLAGE", "КАМУФЛЯЖ")
            : tr("OPTICS", "ПРИЦІЛИ")
      );
    inspector.append(heading, summary);
    const chosen = s.editorTab === 'finish' ? finishItem : opticItem,
      chosenOwned = chosen && shopEconomy.available(chosen.id, 'all'),
      selectedDetail = el('div', 'studioSelection');
    if (s.editorTab !== 'upgrade' && chosen) {
      let picture = el('div', 'studioSelectedArt');
      picture.append(weaponImage(kind, k, look, false));
      selectedDetail.append(
        picture,
        el('strong', 'studioEditorOptionName', name(chosen))
      );
      shared.renderItemCharacteristics(selectedDetail, chosen, { inventory: true });
      if (!chosenOwned) {
        const locked = progression.info(xp).level < chosen.level,
          price = storePriceRow(chosen, 'studioPrice');
        selectedDetail.append(price);
        const b = button(
          locked
              ? tr("REQUIRES LEVEL ", "ПОТРІБЕН РІВЕНЬ ") + chosen.level
              : tr("BUY FOR THIS WEAPON", "КУПИТИ ДЛЯ ЦІЄЇ ЗБРОЇ"),
          () => purchaseDialog(chosen, () => applySelection(chosen), weaponImage(kind, k, look, true)),
          'shop-buy-button'
        );
        b.disabled = locked || shopEconomy.spending || shopEconomy.balance === null;
        selectedDetail.append(b);
      } else
        selectedDetail.append(
          el(
            'span',
            (s.editorTab === 'finish' ? saved.finish === look.finish : saved.optic === look.optic)
              ? 'equippedItemStatus'
              : 'studioOwned',
            (s.editorTab === 'finish' ? saved.finish === look.finish : saved.optic === look.optic)
              ? tr("EQUIPPED", "ЕКІПІРОВАНО")
              : tr("OWNED", "ПРИДБАНО")
          )
        );
    }
    if (s.editorTab === 'upgrade') {
      inspector.append(
        el(
          'p',
          'studioNote',
          tr(
            "UPGRADES APPLY ONLY IN THE TRAINING RANGE",
            "ПРОКАЧУВАННЯ ДІЄ ЛИШЕ НА ПОЛІГОНІ"
          )
        ),
        el('strong', 'studioOwned', tr("BALANCE: ", "БАЛАНС: ") + shopEconomy.balance)
      );
    } else
      inspector.append(
        selectedDetail,
        el(
          'p',
          'studioNote',
          tr(
            "CAMOUFLAGE AND OPTICS ARE PURCHASED SEPARATELY FOR EACH WEAPON",
            "КАМУФЛЯЖІ ТА ПРИЦІЛИ КУПУЮТЬСЯ ДЛЯ КОЖНОЇ ЗБРОЇ ОКРЕМО"
          )
        )
      );
    if (changed)
      inspector.append(
        el(
          'p',
          'studioWarning',
          tr("PURCHASE THE SELECTED ITEMS BEFORE APPLYING", "ПРИДБАЙТЕ ВИБРАНІ ПРЕДМЕТИ ПЕРЕД ЗАСТОСУВАННЯМ")
        )
      );
    body.append(inspector);
    shell.append(body);
    const shelf = el('section', 'studioShelf'),
      shelfHead = el('div', 'studioShelfHead'),
      tabs = el('div', 'studioTabs'),
      options = el('div', 'studioOptionsPanel'),
      nav = el('div', 'studioShelfNav');
    for (const [tab, txt] of [
      ['finish', tr("CAMOUFLAGES", "КАМУФЛЯЖІ")],
      ['optic', tr("OPTICS", "ПРИЦІЛИ")],
      ['upgrade', tr("UPGRADES", "ПРОКАЧУВАННЯ")]
    ]) {
      const items = shopCatalog.filter((i) => i.weapon === weapon.id && i.kind === tab),
        b = button(
          txt + ', ' + (tab === 'upgrade' ? Object.keys(upgradeSpecs).length : items.length),
          () => {
            if (s.editorTab === tab) return;
            s.editorTab = tab;
            s.preview = { ...shopSavedWeaponLook(kind, k) };
            s.camera = weaponStudioView.camera();
            s.shelfScroll = {};
            render(container, true);
          }
        );
      b.classList.toggle('active', s.editorTab === tab);
      b.setAttribute('aria-pressed', String(s.editorTab === tab));
      tabs.append(b);
    }
    const pageShelf = dir => window.gameUiScroll.pageShelf(options, dir),
      prev = button('', () => pageShelf(-1)),
      next = button('', () => pageShelf(1));
    prev.append(window.createGameIcon('chevronRight'));
    next.append(window.createGameIcon('chevronRight'));
    prev.setAttribute('aria-label', tr("PREVIOUS ITEMS", "ПОПЕРЕДНІ ПРЕДМЕТИ"));
    next.setAttribute('aria-label', tr("NEXT ITEMS", "НАСТУПНІ ПРЕДМЕТИ"));
    nav.append(prev, next);
    shelfHead.append(tabs, nav);
    shelf.append(shelfHead);
    const collectionItems = shopCatalog.filter((i) => i.weapon === weapon.id && i.kind === s.editorTab);
    if (s.editorTab === 'upgrade') {
      options.classList.add('studioUpgradeOptions');
      for (const [stat, spec] of Object.entries(upgradeSpecs).sort(([a], [b]) => {
        const price = (stat) =>
          shopEconomy.catalog.get(
            'upgrade:' + weapon.id + ':' + stat + ':' + (upgradeLevel(weapon.id, stat) + 1)
          )?.price ?? Number.MAX_SAFE_INTEGER;
        return price(a) - price(b);
      })) {
        const level = upgradeLevel(weapon.id, stat),
          next = shopEconomy.catalog.get('upgrade:' + weapon.id + ':' + stat + ':' + (level + 1)),
          card = el('div', 'studioUpgrade'),
          row = el('div', 'studioUpgradeHead'),
          dots = el('div', 'studioUpgradeLevels');
        card.dataset.stat = stat;
        row.append(el('strong', '', tr(spec[0], spec[1])), el('small', '', level + '/5'));
        card.append(row);
        for (let j = 1; j <= 5; j++) {
          const dot = el('i', j <= level ? 'active' : '');
          dots.append(dot);
        }
        card.append(dots);
        const base = kind === 'primary' ? combatStats(k, classes) : sideCatalog[k],
          value = (l) =>
            stat === 'capacity'
              ? String(base.cap + (l ? Math.max(l, Math.round(base.cap * l * 0.03)) : 0))
              : stat === 'rate'
                ? Math.round((60 / base.rate) * (1 + l * spec[2])) + ' RPM'
                : stat === 'damage'
                  ? '+' + Math.round(l * spec[2] * 100) + '%'
                  : stat === 'reload'
                    ? '+' + Math.round(l * spec[2] * 100) + '%'
                    : stat === 'accuracy' || stat === 'recoil'
                      ? '−' + Math.round(l * spec[2] * 100) + '%'
                      : '+' + Math.round(l * spec[2] * 100) + '%';
        const locked = next && isStoreItemLevelLocked(next, { role: 'all' });
        card.append(
          el('div', 'studioUpgradeValue', value(level) + (next && !locked ? ' → ' + value(level + 1) : ''))
        );
        if (next) {
          const b = button(
            '',
            () => purchaseDialog(next, () => render(container, true), weaponImage(kind, k, look, true)),
            'shop-buy-button'
          );
          b.append(el('span', '', locked ? formatStoreLevelLabel(next) : tr("UPGRADE", "ПОКРАЩИТИ")));
          if (!locked) b.append(coin(next.price));
          b.disabled = !!locked || shopEconomy.spending || shopEconomy.balance === null;
          card.append(b);
        } else card.append(el('strong', 'studioOwned', tr('MAX LEVEL', 'МАКС. РІВЕНЬ')));
        options.append(card);
      }
    } else
      for (const i of collectionItems.sort(shopPriceCompare)) {
        const owned = shopEconomy.available(i.id, 'all'),
          locked = isStoreItemLevelLocked(i, { role: 'all' }),
          isFinish = i.kind === 'finish',
          value = isFinish ? +i.key : i.key,
          current = isFinish ? look.finish : look.optic,
          applied = isFinish ? saved.finish : saved.optic,
          candidate = { ...look, ...(isFinish ? { finish: value } : { optic: value }) };
        const b = button('', () => applySelection(i), 'studioOption');
        b.title = name(i);
        b.classList.toggle('active', current === value);
        b.setAttribute('aria-pressed', String(current === value));
        const art = el('div', 'studioOptionArt');
        if (isFinish) {
          art.append(weaponImage(kind, k, candidate));
        } else {
          const im = el('img', 'ui-shopSystem-renderEditor-im-img');
          im.alt = '';
          try {
            paintIcon(im, weaponIcon(
              opticPreview(weaponStudioView.mesh(kind, k, candidate), i.key),
              'studioOptic:' + i.id + ':' + candidate.finish,
              'OPTIC', null, false, 0, false, true
            ));
          } catch {}
          art.append(im);
        }
        if (locked) {
          b.disabled = true;
          b.classList.add('studioOptionLocked');
          const badge = el('span', 'storeItemLockBadge');
          badge.append(window.createGameIcon('lock'), el('span', '', formatStoreLevelLabel(i)));
          art.append(badge);
        }
        b.append(
          art,
          el('strong', 'studioEditorOptionName', name(i)),
          locked
            ? el('small', 'studioOwned', formatStoreLevelLabel(i))
            : owned
              ? el(
                  'small',
                  applied === value ? 'equippedItemStatus' : 'studioOwned',
                  applied === value ? tr("EQUIPPED", "ЕКІПІРОВАНО") : tr("OWNED", "ПРИДБАНО")
                )
              : coin(i.price)
        );
        options.append(b);
      }
    shelf.append(options);
    body.append(shelf);
    const layer = shared.studioOpen ? shared.studioLayer : openStudioScreen();
    layer.setAttribute('aria-label', tr("WEAPON EDITOR", "РЕДАКТОР ЗБРОЇ"));
    const studioRoute = weapon.id + ':' + s.editorTab;
    const previousRoute = layer.dataset.studioMotionRoute;
    shared.setStudioShelfCleanup(null);
    layer.replaceChildren(shell);
    layer.dataset.studioMotionRoute = studioRoute;
    // Верхня шапка та вкладки редактора лишаються на місці.
    if (previousRoute !== studioRoute) window.menuUiMotion?.enterMenuContent(options, 'studioOptions');
    if (!previousRoute || previousRoute.split(':').slice(0, -1).join(':') !== weapon.id)
      window.menuUiMotion?.enterMenuContent(stage, 'studioStage');
    const shelfKey = s.editorTab;
    options.scrollLeft = s.shelfScroll?.[shelfKey] || 0;
    shared.setStudioShelfCleanup(window.gameUiScroll.bindShelf(options, prev, next, position => {
      (s.shelfScroll || (s.shelfScroll = {}))[shelfKey] = position;
    }));
    viewer = weaponStudioView.attach(stage, kind, k, look, cam, zoomLabel, (c) => {
      mark(c.preset);
      auto.classList.toggle('active', c.auto);
      auto.setAttribute('aria-pressed', String(c.auto));
    });
    shell.tabIndex = -1;
    shell.focus?.({ preventScroll: true });
    shell.onkeydown = (e) => {
      if (e.key === 'Escape' && $('modal').hidden) {
        e.preventDefault();
        e.stopPropagation();
        back.onclick();
      }
    };
  }
  // Каталог спреїв: покупка тільки в магазині, призначення слотів тільки в інвентарі.
  return { renderEditor };
})(shopViewContext));
