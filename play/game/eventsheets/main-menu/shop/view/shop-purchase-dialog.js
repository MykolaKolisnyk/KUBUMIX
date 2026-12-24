// Вибір кількості, перевірки та підтвердження покупки, повідомлення про результат.

'use strict';

Object.assign(shopViewContext, ((shared) => {
  const { button, coin, countLabel, el, image, name, tr } = shared;
  const createStorePrice = (...args) => shared.createStorePrice(...args);

  function label(i) {
    if (i.desc) return collectionText(i.desc, i.ukdesc);
    if (i.roles.includes('all')) return tr("ALL CLASSES", "УСІ КЛАСИ");
    return [...new Set(i.roles.map((r) => r.split(':')[0]))]
      .map((r) => (roleNames[r] ? tr(...roleNames[r]) : r))
      .join(', ');
  }
  function selected(i, role) {
    if (i.consumable) return shopEconomy.quantity(i.id) > 0;
    return shopEconomy.available(i.id, role) || (role === 'all' && i.roles.some((r) => r.endsWith(':standard')));
  }
  function purchaseDialog(i, onPurchased, artOverride) {
    const isStock = !!i.consumable,
      isUpgrade = i.kind === 'upgrade';
    let qty = 1,
      busy = false,
      done = false,
      noticeTimer = 0,
      lastBlock = '';
    modal(tr("PURCHASE", "КУПІВЛЯ"), '', [], tr('SHOP', 'МАГАЗИН'));
    const root = el('div', 'shopPurchasePanel'),
      hero = el('div', 'shopPurchaseHero'),
      art = el('div', 'shopPurchaseArt'),
      info = el('div', 'shopPurchaseInfo');
    const title = el('h3', 'shopPurchaseTitle', name(i));
    art.append(artOverride || image(i, true));
    info.append(
      el(
        'small',
        'shopPurchaseItemType',
        isStock ? tr('CONSUMABLE', 'ВИТРАТНИЙ ПРЕДМЕТ') : tr('PERMANENT BUY', 'ПОСТІЙНА ПОКУПКА')
      ),
      title,
      el(
        'p',
        'shopPurchaseDescription',
        i.weapon ? name(shopEconomy.catalog.get(i.weapon)) : label(i)
      )
    );
    hero.append(art, info);
    root.append(hero);
    const detail = el('div', 'shopPurchaseRows'),
      row = (label, value) => {
        const n = el('div', 'shopPurchaseRow');
        n.append(el('span', 'ui-shopSystem-row-n-span', label), value);
        detail.append(n);
        return n;
      };
    const stockValue = el(
        'strong',
        'ui-shopSystem-purchaseDialog-stockValue-strong',
        countLabel(shopEconomy.quantity(i.id))
      ),
      priceValue = createStorePrice(i);
    if (isStock) {
      row(tr("IN STOCK", "У ЗАПАСІ"), stockValue);
      row(tr("PRICE PER UNIT", "ЦІНА ЗА ШТУКУ"), priceValue);
    } else row(tr("PRICE", "ЦІНА"), priceValue);
    const balanceValue = coin(formatKubcoins(shopEconomy.balance));
    row(tr("YOUR BALANCE", "ВАШ БАЛАНС"), balanceValue);
    root.append(detail);
    const control = el('section', 'shopPurchaseQuantity'),
      input = el('input', 'ui-shopSystem-purchaseDialog-input');
    input.type = 'number';
    input.min = '1';
    input.max = '100';
    input.step = '1';
    input.value = '1';
    input.setAttribute('aria-label', tr("QUANTITY", "КІЛЬКІСТЬ"));
    const minus = button('−', () => change(qty - 1), 'shopQuantityStepButton'),
      plus = button('+', () => change(qty + 1), 'shopQuantityStepButton'),
      qtyRow = el('div', 'shopPurchaseStepper');
    qtyRow.append(minus, input, plus);
    const presets = el('div', 'shopPurchasePresets'),
      presetButtons = [1, 10, 50, 100].map((v) => {
        const b = button(String(v), () => change(v));
        presets.append(b);
        return [v, b];
      });
    if (isStock) {
      control.append(
        el(
          'label',
          'shopPurchaseQuantityLabel',
          tr("QUANTITY (1–100)", "КІЛЬКІСТЬ (1–100)")
        ),
        qtyRow,
        presets
      );
      root.append(control);
    }
    const summary = el('div', 'shopPurchaseTotal'),
      amount = coin(i.price),
      remaining = el('small', 'ui-shopSystem-purchaseDialog-remaining-small');
    summary.append(
      el('div', 'shopPurchaseTotalLabel', tr("TOTAL TO PAY", "ДО СПЛАТИ")),
      amount,
      remaining
    );
    root.append(summary);
    const status = el('div', 'shopPurchaseStatus');
    status.setAttribute('role', 'status');
    root.append(status);
    function clearNotice() {
      clearTimeout(noticeTimer);
      noticeTimer = 0;
      status.textContent = '';
      delete status.dataset.kind;
    }
    function showNotice(message, kind) {
      clearNotice();
      if (!message) return;
      status.textContent = message;
      status.dataset.kind = kind;
      noticeTimer = setTimeout(clearNotice, 1500);
    }
    const actions = el('div', 'shopPurchaseActions'),
      cancel = button(tr("CANCEL", "СКАСУВАТИ"), () => {
        if (!busy) {
          clearNotice();
          closeModal();
        }
      }),
      buy = button(
        tr("BUY", "КУПИТИ"),
        async () => {
          if (busy || done || buy.disabled) return;
          clearNotice();
          busy = true;
          update();
          let ok = false;
          try {
            ok = await shopEconomy.buy(i.id, qty);
          } catch {
          } finally {
            busy = false;
          }
          if (ok) {
            if (isUpgrade) {
              const next = shopEconomy.catalog.get('upgrade:' + i.weapon + ':' + i.key + ':' + (i.tier + 1));
              if (next) i = next;
              else done = true;
            } else if (!isStock) done = true;
            try {
              onPurchased?.();
            } catch (e) {
              console.error('Shop refresh:', e);
            }
          }
          if (!root.isConnected || $('modal').hidden) return;
          update();
          if (ok) {
            showNotice(tr("PURCHASE COMPLETED", "ПОКУПКУ УСПІШНО ЗДІЙСНЕНО"), 'success');
            cancel.textContent = tr("CLOSE", "ЗАКРИТИ");
          } else {
            const message = shopEconomy.issue || tr("PURCHASE UNAVAILABLE", "ПОКУПКА НЕДОСТУПНА");
            showNotice(message, statusKind(message));
          }
        },
        'primary'
      );
    actions.append(cancel, buy);
    $('modalBody').append(root);
    $('modalButtons').append(actions);
    function change(v) {
      if (busy || done) return;
      qty = Math.max(1, Math.min(100, Math.floor(Number(v) || 1)));
      input.value = String(qty);
      clearNotice();
      lastBlock = '';
      update();
    }
    function update() {
      const level = progression.info(xp).level,
        total = i.price * qty,
        balance = shopEconomy.balance,
        afford = Number.isSafeInteger(balance) && balance >= total,
        stockOk = !isStock || shopEconomy.quantity(i.id) + qty <= 10000;
      title.textContent = name(i);
      priceValue.lastElementChild.textContent = String(i.price);
      stockValue.textContent = countLabel(shopEconomy.quantity(i.id));
      amount.lastElementChild.textContent = done ? '0' : String(total);
      balanceValue.lastElementChild.textContent = formatKubcoins(balance);
      remaining.textContent =
        !done && afford
          ? tr("BALANCE AFTER PURCHASE: ", "ЗАЛИШИТЬСЯ: ") + formatKubcoins(balance - total)
          : '';
      const premiumLocked = i.premiumPurchaseOnly && (!shopEconomy.premium.active || !shopEconomy.premium.enabled);
      const block = done
        ? ''
        : premiumLocked
            ? tr("PREMIUM REQUIRED", "ПОТРІБЕН ПРЕМІУМ")
            : !stockOk
              ? tr("STOCK LIMIT REACHED", "ДОСЯГНУТО ЛІМІТ ЗАПАСУ")
              : level < i.level
                ? tr("REQUIRES LEVEL ", "ПОТРІБЕН РІВЕНЬ ") + i.level
                : !afford && Number.isSafeInteger(balance)
                  ? tr("NOT ENOUGH KUBCOINS", "НЕДОСТАТНЬО КУБКОЇНІВ") +
                    tr(" (MISSING: ", " (НЕ ВИСТАЧАЄ: ") +
                    (total - balance) +
                    ')'
                  : '';
      if (block !== lastBlock) {
        lastBlock = block;
        if (block && !busy) showNotice(block, statusKind(block));
      }
      input.disabled = minus.disabled = plus.disabled = busy || done;
      minus.disabled ||= qty <= 1;
      plus.disabled ||= qty >= 100;
      for (const [v, b] of presetButtons) {
        b.disabled = busy || done;
        b.classList.toggle('active', v === qty);
        b.setAttribute('aria-pressed', String(v === qty));
      }
      cancel.disabled = busy;
      buy.disabled =
        busy ||
        done ||
        premiumLocked ||
        !afford ||
        !stockOk ||
        level < i.level ||
        shopEconomy.spending ||
        (isStock && !shopEconomy.equipmentReady) ||
        (!!i.colors && !collectionCheckout());
      buy.textContent = done
        ? isUpgrade
          ? tr('MAX LEVEL', 'МАКС. РІВЕНЬ')
          : tr("PURCHASED", "ПРИДБАНО")
        : busy
          ? tr("BUYING", "КУПІВЛЯ")
          : isUpgrade
            ? tr("UPGRADE", "ПОКРАЩИТИ")
            : isStock
              ? tr("BUY ", "КУПИТИ ") + countLabel(qty)
              : tr("BUY", "КУПИТИ");
    }
    input.onchange = () => change(input.value);
    input.oninput = () => {
      if (input.value !== '') {
        qty = Math.min(100, Math.max(1, Math.floor(Number(input.value) || 1)));
        if (Number(input.value) > 100) input.value = '100';
        clearNotice();
        lastBlock = '';
        update();
      }
    };
    update();
    // Оновлюємо стан, коли операція гаманця або запасу в іншому місці його змінює.
    let revision = shopEconomy.revision,
      premiumActive = shopEconomy.premium.active;
    const refreshTimer = setInterval(() => {
      if (!root.isConnected || $('modal').hidden) {
        clearInterval(refreshTimer);
        clearNotice();
        return;
      }
      if (!busy && (revision !== shopEconomy.revision || premiumActive !== shopEconomy.premium.active)) {
        revision = shopEconomy.revision;
        premiumActive = shopEconomy.premium.active;
        update();
      }
    }, 500);
  }
  return { label, selected, purchaseDialog };
})(shopViewContext));
