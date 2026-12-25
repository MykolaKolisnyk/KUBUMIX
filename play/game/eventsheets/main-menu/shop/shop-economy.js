// Операції з товарами: перевіряє доступність і стан володіння, проводить купівлю та оновлює інвентар.

'use strict';

// У магазині сортуємо лише за ціною, незалежно від рівня чи стану купівлі.
// Нуль — безкоштовний товар; відсутня або некоректна ціна не прирівнюється до нуля.
function shopOrderPrice(item) {
  const raw = item?.price;
  const price = typeof raw === 'number' || (typeof raw === 'string' && raw.trim()) ? Number(raw) : NaN;
  return Number.isFinite(price) && price >= 0 ? price : Infinity;
}
function shopPriceCompare(a, b) {
  const left = shopOrderPrice(a), right = shopOrderPrice(b);
  return left < right ? -1 : left > right ? 1 : 0;
}
function mergeAcquisitionOrder(base, ids) {
  return [...new Set([...(Array.isArray(base) ? base : []), ...ids].filter((id) => typeof id === 'string'))];
}
function inventoryAcquisitionCompare(a, b) {
  const rank = (i) => {
    if (!i.consumable && Number(i.price) === 0) return -1;
    let n = shopEconomy.acquisitionRank(i.id);
    if (i.kind === 'finish' && i.weapon && n === Number.MAX_SAFE_INTEGER)
      n = shopEconomy.acquisitionRank('finish:' + i.key);
    return n;
  };
  return rank(a) - rank(b);
}
function selectionAcquisitionCompare(prefix, a, b) {
  if (a === b) return 0;
  if (a === 'none' || b === 'none') return a === 'none' ? -1 : 1;
  const item = (k) => shopEconomy.catalog.get(prefix + ':' + k) || { id: prefix + ':' + k, price: 0 };
  return inventoryAcquisitionCompare(item(a), item(b));
}
// Єдине джерело порядку каталогу — фактичні показані бойові значення.
// Спільний формат відліку преміуму й щоденного бонусу: години:хвилини:секунди.
function formatShopCountdown(ms) {
  const seconds = Math.max(0, Math.ceil(ms / 1000)); // Округлення вгору не показує нуль до завершення терміну.
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':'); // Години не обмежені добою.
}
const dailyRewards = Object.freeze(
  [
    { coins: 1, items: {} },
    { coins: 2, items: {} },
    { coins: 3, items: {} },
    { coins: 1, items: { 'grenade:gx01': 2 } },
    { coins: 2, items: { 'special:qx01': 2 } },
    { coins: 3, items: { 'grenade:gx02': 2, 'special:qx03': 1 } },
    { coins: 4, items: { 'grenade:gx03': 2, 'grenade:gx04': 2 } }
  ].map((r) => Object.freeze({ coins: r.coins, items: Object.freeze(r.items) }))
);
const shopEconomy = (() => {
  const catalog = new Map(
      [
        ...shopCatalog
      ].map((i) => [i.id, i])
    ),


    tr = (en, uk) => gameText(en, uk);
  const period = 24 * 60 * 60 * 1000,
    grace = 2 * period;
  let itemAcquisitionOrder = [],
    acquisitionRanks = new Map();
  function setAcquisitionOrder(ids) {
    itemAcquisitionOrder = ids;
    acquisitionRanks = new Map(ids.map((id, i) => [id, i]));
  }
  function availableAcquisitions() {
    return [...owned, ...Object.keys(stock).filter((id) => stock[id] > 0)];
  }
  let collectionApi = false,
    premiumState = null,
    premiumReceipt = null;
  let stock = {},
    battleStock = null,
    battleCollection = false,
    equipmentReady = false;
  let owned = new Set(),
    balance = null,
    spending = false,
    loading = false,
    lastSync = 0,
    issue = '',
    rev = 0,
    dailyRewardState = null,
    clockOffset = 0,
    syncEpoch = 0,
    identity = null;
  const guest = () => window.accountService?.isGuest === true;
  const server = () => !!window.accountService?.signedIn && !guest();
  const cleanInt = (n, max = 100000000) => (Number.isSafeInteger(n) && n >= 0 ? Math.min(n, max) : 0);
  function update(v) {
    if (v?.error) throw Object.assign(Error(v.error), { details: v });
    if (!Number.isSafeInteger(v?.balance) || !Array.isArray(v.owned)) throw Error('invalid_shop');
    collectionApi = v.collection_api === 1;
    const p = v?.premium;
    premiumState = p
      ? {
          enabled: p.enabled === true,
          days: [1, 3, 7, 30].includes(Number(p.days)) ? Number(p.days) : 0,
          until:
            performance.now() +
            Math.max(0, (Date.parse(p.expiresAt) || 0) - (Date.parse(p.serverNow) || Date.now()))
        }
      : null;
    if (premiumReceipt && premiumState?.until > performance.now() &&
        premiumState.days !== premiumReceipt.days) {
      premiumReceipt = null;
      try { accountStore.removeItem('premium_pending_' + identity); } catch {}
    }
    owned = new Set(v.owned.filter((id) => catalog.has(id) || retiredCollectionIds.has(id)));
    balance = v.balance;
    equipmentReady = v.equipment_api === 1;
    stock =
      equipmentReady && v.stock
        ? Object.fromEntries(
            [...catalog.values()]
              .filter((i) => i.consumable)
              .map((i) => [i.id, cleanInt(v.stock[i.id], 10000)])
          )
        : {};
    setAcquisitionOrder(
      mergeAcquisitionOrder(
        (Array.isArray(v.acquisition_order) ? v.acquisition_order : itemAcquisitionOrder).filter(id => catalog.has(id) || retiredCollectionIds.has(id)),
        availableAcquisitions()
      )
    );
    lastSync = Date.now();
    issue = '';
    const dailyReward = v.dailyReward ?? v.bonus;
    if (dailyReward) {
      const now = Date.parse(dailyReward.serverNow),
        available = Date.parse(dailyReward.availableAt),
        last = Date.parse(dailyReward.lastClaimAt);
      if (Number.isFinite(now) && Number.isFinite(available)) {
        clockOffset = now - Date.now();
        dailyRewardState = {
          streak: cleanInt(dailyReward.streak, 7),
          lastClaimAt: Number.isFinite(last) ? last : 0,
          availableAt: available,
          version: dailyReward.version
        };
      }
    }
    rev++;
  }
  function getDailyReward() {
    if (!dailyRewardState || (server() && dailyRewardState.version !== 2)) return null;
    const now = Date.now() + (server() ? clockOffset : 0),
      ms = Math.max(0, dailyRewardState.availableAt - now);
    const streak = dailyRewardState.lastClaimAt && now - dailyRewardState.lastClaimAt <= grace ? dailyRewardState.streak : 0;
    return {
      streak,
      nextReward: (streak % 7) + 1,
      reward: dailyRewards[streak % 7],
      remaining: ms,
      availableAt: dailyRewardState.availableAt,
      ready: ms <= 0
    };
  }
  function notify() {
    if (equipmentReady && typeof collectionSelection === "function") collectionSelection();
    rev++;
    window.onShopChanged?.();
  }
  // Початковий екран і верхня панель очікують той самий запит статусу.
  let refreshPending = null, refreshAccount = '';
  function refresh(force = false) {
    const id = String(window.accountService?.profile?.playerId || '');
    if (refreshPending && refreshAccount === id) return refreshPending;
    const task = refreshNow(force);
    refreshPending = task;
    refreshAccount = id;
    task.finally(() => { if (refreshPending === task) refreshPending = null; }).catch(() => {});
    return task;
  }
  async function refreshNow(force = false) {
    if (!server()) return;
    const id = String(window.accountService.profile.playerId);
    if (identity !== id) {
      collectionApi = false;
      identity = id;
      syncEpoch++;
      lastSync = 0;
      equipmentReady = false;
      stock = {};
      battleStock = null;
      battleCollection = false;
      owned = new Set();
      setAcquisitionOrder([]);
      balance = null;
      dailyRewardState = null;
      premiumState = null;
      premiumReceipt = null;
      try {
        const r = JSON.parse(accountStore.getItem('premium_pending_' + id) || 'null');
        if (r && [1, 3, 7].includes(r.days) && /^[a-f0-9-]{36}$/.test(r.id)) premiumReceipt = r;
      } catch {}
      issue = '';
      force = true;
    }
    if (loading || spending || (!force && Date.now() - lastSync < (balance === null ? 5000 : 60000))) return;
    loading = true;
    const epoch = syncEpoch;
    try {
      const result = await window.accountService.shop({ action: 'status' });
      if (epoch === syncEpoch) update(result);
    } catch {
      if (epoch === syncEpoch) issue = tr("SHOP UNAVAILABLE. RETRY", "МАГАЗИН НЕДОСТУПНИЙ. СПРОБУЙТЕ ЩЕ РАЗ");
    } finally {
      loading = false;
      if (epoch === syncEpoch) lastSync = Date.now();
      else void refresh(true);
      notify();
    }
  }
  function defaultFor(i, role) {
    if (i.adminOnly) return window.accountService?.canAdmin === true;
    if (i.premium) return getPremium().active;
    return !i.consumable && (i.price === 0 || i.roles.includes(role + ':standard'));
  }
  function available(id, role) {
    const i = catalog.get(id);
    if (i?.adminOnly) return window.accountService?.canAdmin === true;
    if (i?.premium) return getPremium().active;
    return (
      !!i &&
      (i.consumable
        ? quantity(id) > 0
        : defaultFor(i, role) ||
          owned.has(id) ||
          (i.kind === 'finish' && i.weapon && owned.has('finish:' + i.key)))
    );
  }
  function forRole(i, role) {
    return role === 'all' || i.roles.includes('all') || i.roles.some((r) => r.split(':')[0] === role);
  }
  // Лише офіційний Worker надає вигляд бойового інвентарю. Оновлення магазину можуть бути застарілими, поки ретранслятор асинхронно зберігає використання.
  function setReservedBattleStock(value, collection = false) {
    if (value === null) {
      if (battleStock) stock = {...stock, ...battleStock};
      battleStock = null;
      battleCollection = false;
      return;
    }
    if (!value || typeof value !== 'object' || Array.isArray(value)) return;
    const keys = Object.keys(value);
    if (keys.length > 64) return;
    // Той самий уже перевірений знімок не потребує нового словника.
    if (typeof collection === 'boolean' && battleStock &&
        battleCollection === collection && keys.length === Object.keys(battleStock).length &&
        keys.every(id => Object.hasOwn(battleStock, id) && battleStock[id] === value[id])) return;
    const entries = Object.entries(value);
    if (entries.some(([id, count]) =>
      !(collection ? /^(grenade|special|block|spray):[a-z0-9_]{1,24}$/ : /^(grenade|special):[a-z0-9_]{1,24}$/).test(id) ||
      !Number.isInteger(count) || count < 0 || count > 10000)) return;
    battleStock = Object.fromEntries(entries);
    battleCollection = collection === true;
  }
  function hasReservedBattleStock() {
    return battleStock !== null && netActive && netServer?.official === true;
  }
  function hasReservedCollectionStock() { return battleCollection && hasReservedBattleStock(); }
  function quantity(id) {
    if (battleStock !== null && (/^(grenade|special):/.test(id) || (hasReservedCollectionStock() && /^(block|spray):/.test(id))) && hasReservedBattleStock())
      return cleanInt(battleStock[id], 10000);
    return cleanInt(stock[id], 10000);
  }
  // Купівля й запис витрат не можуть обігнати запит статусу: його стара
  // відповідь інакше перезапише підтверджений баланс та інвентар.
  async function waitForShopStatus(accountId) {
    if (refreshPending && refreshAccount === accountId) await refreshPending;
    if (!server() || String(window.accountService.profile?.playerId || '') !== accountId || identity !== accountId)
      throw Error('unauthorized');
  }
  async function equipmentAction(id, qty, op) {
    if (!server()) return false;
    const i = catalog.get(id);
    if (i?.colors && !collectionCheckout()) return false;
    if (
      !equipmentReady ||
      !i?.consumable ||
      spending ||
      !Number.isInteger(qty) ||
      qty < 1 ||
      qty > 100 ||
      (['spray', 'block'].includes(i.kind) && op !== 'buy')
    )
      return false;
    if (op === 'buy' && i.premiumPurchaseOnly && (!getPremium().active || !getPremium().enabled)) {
      issue = tr("PREMIUM REQUIRED", "ПОТРІБЕН ПРЕМІУМ");
      notify();
      return false;
    }
    if (op === 'buy' && (balance === null || balance < i.price * qty || quantity(id) + qty > 10000)) {
      issue =
        balance !== null && balance < i.price * qty
          ? tr("NOT ENOUGH KUBCOINS", "НЕДОСТАТНЬО КУБКОЇНІВ")
          : tr("PURCHASE UNAVAILABLE", "ПОКУПКА НЕДОСТУПНА");
      return false;
    }
    if (op === 'use' && (qty !== 1 || quantity(id) < 1)) return false;
    const accountId = String(window.accountService.profile?.playerId || '');
    spending = true;
    issue = '';
    notify();
    try {
      await waitForShopStatus(accountId);
      if (!equipmentReady) throw Error('equipment_api');
      if (op === 'buy' && i.premiumPurchaseOnly && (!getPremium().active || !getPremium().enabled))
        throw Error('premium_required');
      if (op === 'buy' && (balance === null || balance < i.price * qty)) throw Error('insufficient_funds');
      if (op === 'buy' && quantity(id) + qty > 10000 || op === 'use' && quantity(id) < 1)
        throw Error('equipment_unavailable');
      const receipt = crypto.randomUUID(),
        request = 'equipment:' + op + ':' + id + ':' + qty + ':' + receipt;
      const v = await window.accountService.shop({ action: 'buy', item: request });
      if (!server() || identity !== accountId || String(window.accountService.profile?.playerId || '') !== accountId) return false;
      if (v.error || v.equipment_api !== 1) throw Error(v.error || 'equipment_api');
      update(v);
      if (op === 'use') return receipt;
      return true;
    } catch (e) {
      issue =
        op === 'buy'
          ? e?.message === 'premium_required'
            ? tr("PREMIUM REQUIRED", "ПОТРІБЕН ПРЕМІУМ")
            : e?.message === 'insufficient_funds'
              ? tr("NOT ENOUGH KUBCOINS", "НЕДОСТАТНЬО КУБКОЇНІВ")
              : tr("PURCHASE FAILED", "НЕ ВДАЛОСЯ ПРИДБАТИ")
          : tr("EQUIPMENT UNAVAILABLE", "СПОРЯДЖЕННЯ НЕДОСТУПНЕ");
      return false;
    } finally {
      spending = false;
      notify();
    }
  }
  function purchaseIssue(e) {
    const code = e?.details?.error || e?.message;
    const messages = {
      level_required: ["LEVEL REQUIRED", "ПОТРІБЕН ВИЩИЙ РІВЕНЬ"],
      insufficient_funds: ["NOT ENOUGH KUBCOINS", "НЕДОСТАТНЬО КУБКОЇНІВ"],
      premium_plan_locked: ["PURCHASE UNAVAILABLE", "ПОКУПКА НЕДОСТУПНА"],
      invalid_item: ["ITEM IS UNAVAILABLE ON THE SERVER.", "ПРЕДМЕТ НЕДОСТУПНИЙ НА СЕРВЕРІ."],
      weapon_required: ["PURCHASE THE WEAPON FIRST.", "СПОЧАТКУ ПРИДБАЙТЕ ЗБРОЮ."],
      previous_upgrade_required: [
        "PURCHASE THE PREVIOUS UPGRADE FIRST.",
        "СПОЧАТКУ ПРИДБАЙТЕ ПОПЕРЕДНЄ ПОКРАЩЕННЯ."
      ],
      progress_not_saved: [
        "PROGRESS COULD NOT BE SAVED. PLEASE TRY AGAIN.",
        "НЕ ВДАЛОСЯ ЗБЕРЕГТИ ПРОГРЕС. СПРОБУЙТЕ ЩЕ РАЗ."
      ],
      unauthorized: ["SIGN IN AGAIN TO PURCHASE.", "ДЛЯ КУПІВЛІ УВІЙДІТЬ В АКАУНТ ПОВТОРНО."],
      unavailable: ["SHOP TEMPORARILY UNAVAILABLE.", "МАГАЗИН ТИМЧАСОВО НЕДОСТУПНИЙ."]
    };
    return tr(
      ...(messages[code] || [
        "PURCHASE COULD NOT BE COMPLETED. PLEASE TRY AGAIN.",
        "НЕ ВДАЛОСЯ ПРИДБАТИ ПРЕДМЕТ. СПРОБУЙТЕ ЩЕ РАЗ."
      ])
    );
  }
  async function buy(id, qty = 1) {
    if (catalog.get(id)?.colors && !collectionCheckout()) return false;
    if (catalog.get(id)?.consumable) return equipmentAction(id, qty, 'buy');
    if (!server()) return false;
    const i = catalog.get(id);
    if (
      !i ||
      !i.price ||
      (i.kind === 'upgrade' && i.tier !== upgradeLevel(i.weapon, i.key) + 1) ||
      available(id, 'all') ||
      spending ||
      (i.kind === 'finish' && !i.weapon) ||
      (i.weapon && !available(i.weapon, 'all'))
    )
      return false;
    if (progression.info(xp).level < i.level) {
      issue = tr("LEVEL REQUIRED", "ПОТРІБЕН ВИЩИЙ РІВЕНЬ");
      notify();
      return false;
    }
    if (balance === null || balance < i.price) {
      issue = tr("NOT ENOUGH KUBCOINS", "НЕДОСТАТНЬО КУБКОЇНІВ");
      notify();
      return false;
    }
    const accountId = String(window.accountService.profile?.playerId || '');
    spending = true;
    issue = '';
    notify();
    try {
      await waitForShopStatus(accountId);
      if (available(id, 'all')) return true;
      if (progression.info(xp).level < i.level) throw Error('level_required');
      if (balance === null || balance < i.price) throw Error('insufficient_funds');
      if (i.kind === 'upgrade' && i.tier !== upgradeLevel(i.weapon, i.key) + 1)
        throw Error('previous_upgrade_required');
      if (i.weapon && !available(i.weapon, 'all')) throw Error('weapon_required');
      const result = await window.accountService.shop({ action: 'buy', item: id });
      if (!server() || identity !== accountId || String(window.accountService.profile?.playerId || '') !== accountId) return false;
      if (result.error) throw Object.assign(Error(result.error), { details: result });
      update(result);
      return owned.has(id);
    } catch (e) {
      issue = purchaseIssue(e);
      return false;
    } finally {
      spending = false;
      notify();
    }
  }
  async function claimDailyReward() {
    if (spending || loading) return null;
    if (!server()) return false;
    if (!getDailyReward()?.ready) return null;
    spending = true;
    issue = '';
    notify();
    const epoch = syncEpoch;
    try {
      if (server()) {
        const v = await window.accountService.shop({ action: 'claim' });
        if (epoch !== syncEpoch) return null;
        update(v);
        const dailyReward = v.dailyReward ?? v.bonus;
        const day = cleanInt(dailyReward?.receivedDay, 7);
        if (!day) return null;
        const items = {};
        for (const id of Object.keys(dailyRewards[day - 1].items)) {
          const n = cleanInt(dailyReward.receivedItems?.[id], 2);
          if (n) items[id] = n;
        }
        return { day, coins: cleanInt(dailyReward.received, 10), items };
      }
      return null;
    } catch {
      issue = tr("COULD NOT CLAIM THE REWARD", "НЕ ВДАЛОСЯ ОТРИМАТИ НАГОРОДУ");
      return null;
    } finally {
      spending = false;
      notify();
    }
  }
  function applyGiftBalance(v) {
    if (!Number.isSafeInteger(v) || v < 0) return;
    const prev = balance;
    syncEpoch++;
    lastSync = Date.now();
    window.animateShopBalance?.(prev, v);
    balance = v;
    notify();
  }
  function applyGiftReward(v) {
    if (!Number.isSafeInteger(v?.balance) || v.balance < 0) return;
    if (v.gift_equipment_api === 1 && v.stock && typeof v.stock === 'object') {
      stock = Object.fromEntries(
        [...catalog.values()].filter((i) => i.consumable).map((i) => [i.id, cleanInt(v.stock[i.id], 10000)])
      );
      equipmentReady = true;
      setAcquisitionOrder(mergeAcquisitionOrder(itemAcquisitionOrder, availableAcquisitions()));
    }
    applyGiftBalance(v.balance);
  }

  function getPremium() {
    const id = String(window.accountService?.profile?.playerId || 'account'),
      remaining =
        server() && identity === id ? Math.max(0, (premiumState?.until || 0) - performance.now()) : 0;
    return {
      enabled: server() && identity === id && premiumState?.enabled === true,
      remaining,
      active: remaining > 0,
      days: remaining > 0 ? premiumState?.days || 0 : 0,
      pendingDays: premiumReceipt?.days || 0
    };
  }
  function canBuyPremium(days, p = getPremium()) {
    return !p.active || p.days === days;
  }
  async function buyPremium(days) {
    const price = { 1: 15, 3: 40, 7: 80 }[days];
    if (
      !price ||
      !getPremium().enabled ||
      !canBuyPremium(days) ||
      (premiumReceipt && premiumReceipt.days !== days) ||
      spending ||
      loading ||
      balance === null ||
      (!premiumReceipt && balance < price)
    ) {
      issue = tr("PURCHASE UNAVAILABLE", "ПОКУПКА НЕДОСТУПНА");
      return false;
    }
    const epoch = syncEpoch;
    spending = true;
    issue = '';
    notify();
    try {
      if (!premiumReceipt) {
        premiumReceipt = { days, id: crypto.randomUUID() };
        try {
          accountStore.setItem('premium_pending_' + identity, JSON.stringify(premiumReceipt));
        } catch {}
      }
      if (premiumReceipt.days !== days) throw Error('pending_purchase');
      const v = await window.accountService.shop({
        action: 'buy',
        item: 'premium:' + days + ':' + premiumReceipt.id
      });
      if (epoch !== syncEpoch) return false;
      update(v);
      premiumReceipt = null;
      try {
        accountStore.removeItem('premium_pending_' + identity);
      } catch {}
      return getPremium().active;
    } catch (e) {
      if (
        epoch === syncEpoch &&
        [
          'insufficient_funds',
          'premium_unavailable',
          'premium_plan_locked',
          'invalid_item',
          'unauthorized',
          'progress_not_saved'
        ].includes(e?.details?.error || e.message)
      ) {
        premiumReceipt = null;
        try {
          accountStore.removeItem('premium_pending_' + identity);
        } catch {}
      }
      issue = purchaseIssue(e);
      return false;
    } finally {
      spending = false;
      notify();
    }
  }
  async function premiumTicket(peer) {
    if (guest() || !getPremium().active || !peer) return '';
    try {
      return (await window.accountService.shop({ action: 'premium_issue', peer })).ticket || '';
    } catch {
      return '';
    }
  }
  return {
    get collectionEnabled405() {
      return !server() || collectionApi;
    },
    get premium() {
      return getPremium();
    },
    canBuyPremium,
    buyPremium,
    premiumTicket,
    applyGiftReward,
    quantity,
    setReservedBattleStock,
    hasReservedBattleStock,
    hasReservedCollectionStock,
    consume: (id) => equipmentAction(id, 1, 'use'),
    get equipmentReady() {
      return guest() || equipmentReady;
    },
    applyGiftBalance,
    catalog,
    available,
    forRole,
    defaultFor,
    buy,
    claimDailyReward,
    refresh,
    get dailyReward() {
      return getDailyReward();
    },
    get balance() {
      // Гість не здійснює покупок, тому тимчасові монети визначаються підтвердженим XP.
      return guest() ? 8 * (progression.info(xp).level - 1) : balance;
    },
    get revision() {
      return rev;
    },
    get spending() {
      return spending;
    },
    get issue() {
      return issue;
    },
    get loading() {
      return loading;
    },
    acquisitionRank: (id) => acquisitionRanks.get(id) ?? Number.MAX_SAFE_INTEGER,
    get acquisitionOrder() {
      return itemAcquisitionOrder.slice();
    },
    get owned() {
      return new Set(owned);
    }
  };
})();
