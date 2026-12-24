// Преміум: ціни, терміни, стан підписки та покупка.

'use strict';

Object.assign(shopViewContext, ((shared) => {
  const { button, coin, el, state } = shared;
  const label = (...args) => shared.label(...args);
  const render = (...args) => shared.render(...args);

  const premiumPlanPrices = Object.freeze({ 1: 15, 3: 40, 7: 80 });
  function formatPremiumPeriod(days) {
    const periods = { 1: ['1 DAY', '1 ДЕНЬ'], 3: ['3 DAYS', '3 ДНІ'], 7: ['7 DAYS', '7 ДНІВ'] };
    const period = periods[days];
    return period ? collectionText(...period) : days + ' ' + collectionText("DAYS", "ДНІВ");
  }
  // Однаковий перелік реальних переваг у магазині та підтвердженні покупки.
  function premiumPerks() {
    return [
      [
        '+' + progression.premiumBonus(true) + '% ' + collectionText("EXPERIENCE", "ДОСВІДУ"),
        collectionText("EARN MORE XP IN BATTLES.", "ОТРИМУЙТЕ БІЛЬШЕ ДОСВІДУ ЗА БОЇ.")
      ],
      [
        'VX-91 VANTA',
        collectionText("EXCLUSIVE SNIPER RIFLE AVAILABLE WHILE PREMIUM IS ACTIVE.", "ЕКСКЛЮЗИВНА СНАЙПЕРСЬКА ГВИНТІВКА НА ВЕСЬ ТЕРМІН ПРЕМІУМУ.")
      ],
      [
        collectionText("GOLDEN CROWN", "ЗОЛОТА КОРОНА"),
        collectionText("PREMIUM STATUS ICON NEXT TO YOUR NICKNAME IN THE PROFILE AND MATCHES.", "ЗНАЧОК ПРЕМІУМУ БІЛЯ НІКНЕЙМА У ПРОФІЛІ ТА БОЯХ.")
      ]
    ];
  }
  function premiumViewSignature(s) {
    if (s.category !== 'premium') return null;
    const p = shopEconomy.premium;
    return [
      p.enabled,
      p.days,
      p.pendingDays,
      p.active,
      shopEconomy.loading,
      !!window.accountService?.signedIn,
      s.premiumFeedback
    ];
  }
  function renderPremiumShop(container, content, s) {
    const p = shopEconomy.premium,
      panel = el('div', 'premiumShopPanel'),
      perks = el('div', 'premiumShopPerks');
    // Відлік преміуму є лише у верхній панелі біля профілю.
    const statusTitle = p.active
      ? null
      : !window.accountService?.signedIn
        ? collectionText("SIGN IN REQUIRED", "УВІЙДІТЬ В АКАУНТ")
        : shopEconomy.loading && shopEconomy.balance === null
          ? collectionText("LOADING", "ЗАВАНТАЖЕННЯ")
          : !p.enabled
            ? collectionText("PREMIUM CURRENTLY UNAVAILABLE", "ПРЕМІУМ ПОКИ НЕДОСТУПНИЙ")
            : null;
    if (statusTitle) {
      const status = el('div', 'premiumShopStatus');
      if (shopEconomy.loading && shopEconomy.balance === null && window.accountService?.signedIn)
        status.append(window.gameLoading.panel(statusTitle, '', { compact: true }));
      else status.append(el('strong', '', statusTitle));
      panel.append(status);
    }
    for (const [label, desc] of premiumPerks()) {
      const item = el('div', 'premiumShopPerk');
      item.append(el('strong', '', label));
      for (const line of Array.isArray(desc) ? desc : [desc]) item.append(el('small', '', line));
      perks.append(item);
    }
    const plans = el('div', 'premiumShopPlans');
    // Порядок пакетів визначає саме ціна, а не кількість днів.
    for (const days of Object.keys(premiumPlanPrices).map(Number).sort((a, b) => premiumPlanPrices[a] - premiumPlanPrices[b])) {
      const price = premiumPlanPrices[days],
        plan = el('article', 'premiumShopPlan');
      plan.dataset.days = String(days);
      const art = el('div', 'premiumShopArt'),
        crown = window.makePremiumCrown?.();
      if (crown) art.append(crown);
      const title = el('h3', 'premiumShopPlanTitle', formatPremiumPeriod(days));
      const cost = coin(price, 'premiumShopPrice');
      const allowed = shopEconomy.canBuyPremium(days, p);
      const extend = p.active && allowed;
      const action = button(
        collectionText(
          !allowed ? "UNAVAILABLE" : extend ? "EXTEND PREMIUM" : "BUY PREMIUM",
          !allowed ? "НЕДОСТУПНО" : extend ? "ПРОДОВЖИТИ ПРЕМІУМ" : "КУПИТИ ПРЕМІУМ"
        ),
        async () => {
          if (action.disabled || shopEconomy.spending || s.premiumConfirming) return;
          const visit = s.premiumVisit,
            account = window.accountService?.profile?.playerId;
          if (!p.pendingDays) {
            s.premiumConfirming = true;
            let confirmed;
            try {
              confirmed = await gameConfirm(
                (extend
                  ? collectionText("EXTEND PREMIUM BY ", "ПРОДОВЖИТИ ПРЕМІУМ НА ")
                  : collectionText("BUY PREMIUM FOR ", "КУПИТИ ПРЕМІУМ НА ")) + formatPremiumPeriod(days) + '?\n\n' + premiumPerks().map(([name, desc]) => '• ' + name + ' — ' + desc).join('\n'),
                { title: collectionText("CONFIRM PURCHASE", "ПІДТВЕРДЖЕННЯ ПОКУПКИ"), price }
              );
            } finally {
              s.premiumConfirming = false;
            }
            if (!confirmed) return;
          }
          if (state.store !== s || s.category !== 'premium' || s.premiumVisit !== visit ||
              window.accountService?.profile?.playerId !== account || !container.isConnected || container.hidden)
            return;
          action.disabled = true;
          const ok = await shopEconomy.buyPremium(days);
          if (
            state.store !== s ||
            s.category !== 'premium' ||
            s.premiumVisit !== visit ||
            window.accountService?.profile?.playerId !== account ||
            !container.isConnected ||
            container.hidden
          )
            return;
          const feedback = {
            ok,
            text: ok
              ? (extend ? collectionText("PREMIUM EXTENDED", "ПРЕМІУМ ПРОДОВЖЕНО") : collectionText("PREMIUM ACTIVATED", "ПРЕМІУМ АКТИВОВАНО")) + ' — ' + formatPremiumPeriod(days)
              : shopEconomy.issue || collectionText("PURCHASE UNAVAILABLE", "ПОКУПКА НЕДОСТУПНА")
          };
          s.premiumFeedback = feedback;
          render(container, false);
          setTimeout(() => {
            if (s.premiumFeedback === feedback) {
              s.premiumFeedback = null;
              if (state.store === s && s.category === 'premium' && container.isConnected && !container.hidden)
                render(container, false);
            }
          }, 4500);
        },
        'premiumShopPurchaseButton shop-buy-button'
      );
      action.setAttribute(
        'aria-label',
        action.textContent +
          ' — ' +
          formatPremiumPeriod(days) +
          ' — ' +
          price +
          ' ' +
          collectionText("KUBCOINS", "КУБКОЇНІВ")
      );
      action.disabled =
        !allowed ||
        !p.enabled ||
        shopEconomy.spending ||
        shopEconomy.loading ||
        shopEconomy.balance === null ||
        (p.pendingDays ? Number(p.pendingDays) !== days : shopEconomy.balance < price);
      const caption = el('div', 'premiumShopCaption');
      caption.append(title, cost);
      plan.append(art, caption, action);
      plans.append(plan);
    }
    const message = el('div', 'premiumShopFeedback', s.premiumFeedback?.text || '');
    message.setAttribute('role', 'status');
    message.setAttribute('aria-live', 'polite');
    if (s.premiumFeedback) message.dataset.ok = String(s.premiumFeedback.ok);
    panel.append(plans);
    if (s.premiumFeedback) panel.append(message);
    panel.append(perks);
    content.append(panel);
  }
  return { premiumPlanPrices, formatPremiumPeriod, premiumViewSignature, renderPremiumShop };
})(shopViewContext));
