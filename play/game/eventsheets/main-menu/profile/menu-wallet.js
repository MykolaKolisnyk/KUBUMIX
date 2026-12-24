// Баланс, щоденна винагорода та преміум у верхній панелі.

'use strict';

function createMenuWalletView(mainMenuContext) {
  function showPremium() {
    go('store');
    if (state !== 'menu' || page !== 'store') return;
    shopView.openCategory(mainMenuContext.storePage, 'premium');
    void shopEconomy.refresh(true);
  }

  function paintTopWallet() {
    const premium = shopEconomy.premium;
    mainMenuContext.premiumBadge.hidden = !premium.active;
    mainMenuContext.premiumButton.classList.toggle('premiumActive', premium.active);
    const premiumTitle = mainMenuContext.premiumText("PREMIUM", "ПРЕМІУМ"),
      premiumLabel = premium.active
        ? formatShopCountdown(premium.remaining)
        : mainMenuContext.premiumText("BUY", "КУПИТИ");
    if (mainMenuContext.premiumTopTitle.textContent !== premiumTitle) mainMenuContext.premiumTopTitle.textContent = premiumTitle;
    if (mainMenuContext.premiumTopText.textContent !== premiumLabel) mainMenuContext.premiumTopText.textContent = premiumLabel;
    mainMenuContext.premiumButton.title = mainMenuContext.premiumButton.ariaLabel = premium.active
      ? premiumTitle + ' — ' + premiumLabel
      : mainMenuContext.premiumText("BUY PREMIUM", "КУПИТИ ПРЕМІУМ");

    const amount =
      shopEconomy.balance === null
        ? shopEconomy.loading
          ? mainMenuContext.tr("LOADING", "ЗАЧЕКАЙТЕ")
          : '—'
        : shopEconomy.balance.toLocaleString(
            gameLanguage === 'uk' ? 'uk-UA' : gameLanguage === 'en' ? 'en-US' : gameLanguage
          );
    // Оновлюємо видиму суму й розмір шрифту лише при зміні тексту; ширина гаманця стала.
    const shown =
      shopEconomy.balance === null ? amount : formatKubcoins(window.shopAnimatedBalance ?? shopEconomy.balance);
    const walletLoading = shopEconomy.balance === null && shopEconomy.loading;
    if (mainMenuContext.walletAmount.textContent !== shown || walletLoading !== !!mainMenuContext.walletAmount.querySelector('.uiLoadingIcon')) {
      if (walletLoading) window.gameLoading.inline(mainMenuContext.walletAmount, shown);
      else {
        mainMenuContext.walletAmount.textContent = shown;
        mainMenuContext.walletAmount.classList.remove('inlineState');
        delete mainMenuContext.walletAmount.dataset.kind;
      }
      mainMenuContext.walletAmount.dataset.long = shown.length > 7 ? 'wide' : String(shown.length > 5);
    }
    mainMenuContext.walletBalance.ariaLabel = mainMenuContext.tr("KUBCOINS: ", "КУБКОЇНИ: ") + amount;
    mainMenuContext.walletBalance.dataset.unavailable = String(shopEconomy.balance === null);
    mainMenuContext.earnText.textContent = mainMenuContext.tr("DAILY REWARD", "ЩОДЕННА НАГОРОДА");
    // Отримуємо актуальний стан щоденної нагороди.
    const b = shopEconomy.dailyReward;
    // Показуємо відлік або доступність щоденної нагороди.
    mainMenuContext.earnTimer.textContent = !b
      ? '—'
      : b.ready
        ? mainMenuContext.tr("AVAILABLE NOW", "ДОСТУПНО ЗАРАЗ")
        : formatShopCountdown(b.remaining);
    mainMenuContext.earnButton.title = mainMenuContext.earnButton.ariaLabel = mainMenuContext.earnText.textContent + ', ' + mainMenuContext.earnTimer.textContent;
    mainMenuContext.earnButton.classList.toggle('rewardReady', !!b?.ready);
  }

  // Щоденні нагороди залежать лише від підготовленого гаманця, каталогу й моделей спорядження, не сторінок магазину з відкладеним завантаженням. Рендер на спільному GPU.
  const dailyRewardIcons = new Map();
  function dailyRewardIcon(id) {
    const key = previewResourceKey() + ':' + id;
    const cached = dailyRewardIcons.get(previewResourceKey() + ':' + id);
    if (cached) return cached;
    const item = shopEconomy.catalog.get(id);
    if (!item) return '';
    const mesh = item.kind === 'grenade' ? grenadeModel(item.key) :
      item.kind === 'special' ? specialMesh(item.key) : null;
    if (!mesh?.length) return '';
    const src = weaponIcon(mesh, 'dailyRewardModelIcon:' + id, null, null, false, 0, true);
    return Promise.resolve(src).then(url => {
      if (url) dailyRewardIcons.set(key, url);
      return url;
    });
  }

  function showDailyReward() {
    if (state !== 'menu') return;
    if (shopEconomy.dailyReward?.ready) dailyRewardShown = true;
    modal(mainMenuContext.tr("DAILY REWARD", "ЩОДЕННА НАГОРОДА"), '<div id="shopRewardPanel" class="coinRewardPanel"></div>', [
      [mainMenuContext.tr("CLOSE", "ЗАКРИТИ"), closeModal, false]
    ]);
    const panel = $('shopRewardPanel'),
      heading = mainMenuContext.el('div', 'coinRewardIntro'),
      art = mainMenuContext.el('img', 'coinRewardHero'),
      copy = mainMenuContext.el('div', 'coinRewardIntroCopy'),
      timer = mainMenuContext.el('strong', 'coinRewardTimer'),
      description = mainMenuContext.el('p', 'coinRewardDescription', '');
    art.src = 'game/assets/ui/kubcoin.webp';
    art.alt = '';
    copy.append(description, timer);
    heading.append(art, copy);
    description.textContent = mainMenuContext.tr(
      "DAILY REWARDS. MISSING 48 HOURS RESETS THE STREAK",
      "ЩОДЕННІ НАГОРОДИ. ПІСЛЯ 48 ГОДИН БЕЗ ОТРИМАННЯ СЕРІЯ СКИДАЄТЬСЯ"
    );
    const rewardNames = Object.fromEntries([
      ...grenadeItems(gameLanguage === 'uk').map(([k, n]) => ['grenade:' + k, n]),
      ...specialItems(gameLanguage === 'uk').map(([k, n]) => ['special:' + k, n])
    ]);
    const grid = mainMenuContext.el('div', 'coinRewardGrid'),
      cards = [],
      pendingArt = [];
    for (const [i, reward] of dailyRewards.entries()) {
      const card = mainMenuContext.el('div', 'coinRewardCard'),
        head = mainMenuContext.el('small', 'coinRewardCardStep', mainMenuContext.tr("DAY ", "ДЕНЬ ") + (i + 1)),
        list = mainMenuContext.el('div', 'coinRewardLoot');
      const coin = mainMenuContext.el('img', 'coinRewardCardCoin');
      coin.src = 'game/assets/ui/kubcoin.webp';
      coin.alt = '';
      const money = mainMenuContext.el('div', 'coinRewardLootRow');
      money.title = mainMenuContext.tr("KUBCOINS", "КУБКОЇНИ");
      money.append(coin, mainMenuContext.el('strong', 'coinRewardCardNumber', '+' + reward.coins));
      list.append(money);
      for (const [id, n] of Object.entries(reward.items)) {
        const row = mainMenuContext.el('div', 'coinRewardLootRow'),
          art = mainMenuContext.el('img', 'coinRewardItem');
        art.alt = '';
        row.title = rewardNames[id] || '';
        const cached = dailyRewardIcons.get(previewResourceKey() + ':' + id);
        if (cached) {
          art.src = cached;
          art.alt = row.title;
        } else {
          art.dataset.equipmentIconState = 'pending';
          pendingArt.push({ id, art, label: row.title });
        }
        row.append(art, mainMenuContext.el('strong', 'coinRewardItemQty', "X" + n));
        list.append(row);
      }
      card.append(head, list, mainMenuContext.el('small', 'coinRewardCardStatus'));
      grid.append(card);
      cards.push(card);
    }
    description.setAttribute('aria-live', 'polite');
    const originalDescription = description.textContent;
    let messageTimer = 0;
    const msg = description,
      claim = mainMenuContext.btn(
        '',
        async () => {
          claim.disabled = true;
          const reward = await shopEconomy.claimDailyReward();
          if (!panel.isConnected || $('modal').hidden) return;
          clearTimeout(messageTimer);
          msg.classList.add('coinRewardMessage');
          if (reward) {
            msg.dataset.kind = 'success';
            msg.textContent = mainMenuContext.tr("REWARD RECEIVED", "НАГОРОДУ ОТРИМАНО");
          } else {
            msg.dataset.kind = 'error';
            msg.textContent =
              shopEconomy.issue ||
              mainMenuContext.tr("REWARD ALREADY CLAIMED OR NOT READY", "НАГОРОДУ ВЖЕ ОТРИМАНО АБО ВОНА ЩЕ НЕДОСТУПНА");
          }
          messageTimer = setTimeout(() => {
            msg.textContent = originalDescription;
            msg.classList.remove('coinRewardMessage');
            delete msg.dataset.kind;
          }, 1500);
          tick();
        },
        'primary coinRewardClaim'
      );
    // Зворотний зв'язок замінює початковий текст, а не додає новий рядок.
    panel.append(heading, grid);
    $('modalButtons').prepend(claim);
    function tick() {
      const b = shopEconomy.dailyReward;
      if (b?.ready) dailyRewardShown = true;
      claim.hidden = !!b && !b.ready;
      claim.disabled = !b?.ready || shopEconomy.spending || shopEconomy.loading;
      for (let i = 0; i < cards.length; i++) {
        const done = !!b && i < b.streak,
          next = !!b && i === b.nextReward - 1 && (b.streak !== 7 || b.ready);
        cards[i].classList.toggle('done', done && !next);
        cards[i].classList.toggle('next', next);
        const status = cards[i].querySelector('.coinRewardCardStatus'),
          label = next
            ? b.ready
              ? mainMenuContext.tr("AVAILABLE", "ДОСТУПНО")
              : mainMenuContext.tr("NEXT", "НАСТУПНИЙ")
            : done
              ? mainMenuContext.tr("RECEIVED", "ОТРИМАНО")
              : mainMenuContext.tr("UPCOMING", "ОЧІКУЄТЬСЯ");
        if (status.textContent !== label) status.textContent = label;
      }
      if (!b) {
        const message = shopEconomy.issue || (shopEconomy.loading
          ? mainMenuContext.tr("LOADING REWARD", "ЗАВАНТАЖЕННЯ НАГОРОДИ") : mainMenuContext.tr("REWARD UNAVAILABLE", "НАГОРОДА НЕДОСТУПНА"));
        if (!shopEconomy.issue && shopEconomy.loading) {
          if (!timer.querySelector('.uiLoadingIcon') || timer.textContent !== message)
            window.gameLoading.inline(timer, message);
        } else {
          timer.textContent = message;
          timer.classList.remove('inlineState');
          delete timer.dataset.kind;
        }
        claim.textContent = mainMenuContext.tr("CLAIM REWARD", "ОТРИМАТИ НАГОРОДУ");
        return;
      }
      timer.classList.remove('inlineState');
      delete timer.dataset.kind;
      timer.textContent = b.ready
        ? mainMenuContext.tr("REWARD AVAILABLE NOW", "НАГОРОДА ДОСТУПНА")
        : mainMenuContext.tr("NEXT REWARD IN ", "НАСТУПНА НАГОРОДА ЧЕРЕЗ ") + formatShopCountdown(b.remaining);
      claim.textContent = mainMenuContext.tr("CLAIM REWARD", "ОТРИМАТИ НАГОРОДУ");
    }
    tick();
    // Поточний стан гаманця уже доступний. Оновлюємо лише застарілий або відсутній стан, не чекаючи сервера для показу форми.
    shopEconomy.refresh(!shopEconomy.dailyReward).then(() => {
      if (panel.isConnected && !$('modal').hidden) tick();
    });
    async function renderNextRewardArt() {
      if (!panel.isConnected || $('modal').hidden || !pendingArt.length) return;
      const { id, art, label } = pendingArt.shift();
      try {
        const src = await dailyRewardIcon(id);
        if (panel.isConnected && !$("modal").hidden) {
          await paintIcon(art, src);
          art.alt = label;
        }
      } catch (error) {
        console.warn('Daily reward icon:', id, error);
      }
      if (pendingArt.length) requestAnimationFrame(renderNextRewardArt);
    }
    // Подвійна межа кадру дає формі один фактичний показ до дорогих мініатюр GPU. Наступні кадри планують не більше однієї іконки.
    if (pendingArt.length) requestAnimationFrame(() => requestAnimationFrame(renderNextRewardArt));
    const interval = setInterval(() => {
      if (!panel.isConnected || $('modal').hidden) {
        clearInterval(interval);
        clearTimeout(messageTimer);
        return;
      }
      tick();
    }, 500);
  }
  // Автопоказ один раз за запуск, після прийняття документів; не після бою.
  let dailyRewardShown = false, menuStarted = false, leftMenu = false;
  function checkDailyReward() {
    if (!menuStarted || dailyRewardShown) return;
    if (state !== 'menu') { leftMenu = true; return; }
    const reward = shopEconomy.dailyReward;
    // Якщо нагороду вже можна отримати при поверненні з бою, автопоказ пропускаємо.
    if (leftMenu) {
      leftMenu = false;
      if (reward?.ready) { dailyRewardShown = true; return; }
    }
    if (!reward?.ready || document.hidden || !$('modal').hidden ||
        !$('welcomePanel').hidden || !$('legalPanel').hidden || !$('bootScreen').hidden ||
        $('menu').hidden || $('menu').inert) return;
    showDailyReward();
  }
  window.addEventListener('kubumix:menu-ready', () => {
    menuStarted = true;
    checkDailyReward();
  });
  setInterval(checkDailyReward, 500);
  return { showPremium, paintTopWallet, showDailyReward };
}
