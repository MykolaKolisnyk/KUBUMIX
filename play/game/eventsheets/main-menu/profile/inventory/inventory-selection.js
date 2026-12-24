// Обробляє вибір предметів інвентарю та їх екіпірування. Підтримує узгодженість активного предмета і
// панелі перегляду.

'use strict';
function normalizeSkinRole(role) {
  return Object.hasOwn(combatClasses, role) ? role : 'assault';
}
function currentSkinRole() {
  return typeof equipped !== 'undefined' && typeof roleKey === 'function'
    ? normalizeSkinRole(roleKey(equipped))
    : normalizeSkinRole(typeof selectedRole !== 'undefined' ? selectedRole : 'assault');
}
function skinAllowed(i, role) {
  return (
    !!i &&
    (!i.adminOnly || window.accountService?.canAdmin === true) &&
    (i.roles.includes('all') || i.roles.includes(normalizeSkinRole(role)))
  );
}
function characterSkinKey(role) {
  return (
    'character_skin:' +
    String(window.accountService?.profile?.playerId || 'signed-out') +
    (role ? ':' + normalizeSkinRole(role) : '')
  );
}
function equippedCharacterSkin(role = currentSkinRole()) {
  role = normalizeSkinRole(role);
  let id;
  try {
    id = accountStore.getItem(characterSkinKey(role)) || accountStore.getItem(characterSkinKey());
  } catch {}
  return (
    characterSkinCatalog.find(
      (i) => i.id === id && skinAllowed(i, role) && shopEconomy.available(i.id, role)
    ) || characterSkinCatalog[0]
  );
}
function battleCardKey() {
  return 'battle_card:' + String(window.accountService?.profile?.playerId || 'signed-out');
}
function equippedBattleCard() {
  let id;
  try {
    id = accountStore.getItem(battleCardKey());
  } catch {}
  return (
    battleCardCatalog.find((i) => i.id === id && shopEconomy.available(i.id, 'all')) || battleCardDefault
  );
}
function equipBattleCard(i) {
  if (!battleCardCatalog.includes(i) || !shopEconomy.available(i.id, 'all')) return false;
  try {
    accountStore.setItem(battleCardKey(), i.id);
    return true;
  } catch {
    return false;
  }
}
function characterOutfit(role = currentSkinRole()) {
  return equippedCharacterSkin(role).outfit;
}
function equipCharacterSkin(i, role = currentSkinRole()) {
  role = normalizeSkinRole(role);
  if (!skinAllowed(i, role) || !shopEconomy.available(i.id, role)) return false;
  try {
    accountStore.setItem(characterSkinKey(role), i.id);
  } catch {
    return false;
  }
  if (role === currentSkinRole()) outfit = previewOutfit = i.outfit;
  return true;
}
function shopPrimary(role) {
  return combatClasses[role].weapons.filter((k) => shopEconomy.available('primary:' + k, role));
}
function shopSide() {
  return Object.keys(sideCatalog).filter((k) => shopEconomy.available('side:' + k, 'all'));
}
function shopKit(role, field) {
  const group = field === 'specials' ? 'special' : field;
  return getClassEquipmentKit(role)[field].filter((k) => shopEconomy.available(group + ':' + k, role));
}
function shopOptics(kind, k) {
  if (kind === 'primary' && k === 'vx91') return ['scope4'];
  const type = kind === 'primary' ? classes[k].gun : 'PISTOL';
  return opticOptions(type).filter((o) => shopEconomy.available('optic:' + kind + ':' + k + ':' + o, 'all'));
}
function shopFinishes(kind, k) {
  if (kind === 'primary' && k === 'vx91') return [0];
  return finishesWeaponFinishes
    .map((_, i) => i)
    .filter((i) => shopEconomy.available('finish:' + kind + ':' + k + ':' + i, 'all'));
}
function shopProtection(kind, k) {
  return k === 'none' || shopEconomy.available(kind + ':' + k, 'all');
}
function shopValidateLoadout(d) {
  if (!d) return;
  const role = combatClasses[d.role] ? d.role : 'assault';
  d.role = role;
  const choose = (a, v) => (a.includes(v) ? v : a[0]);
  d.k = choose(shopPrimary(role), d.k);
  d.side = choose(shopSide(), d.side);
  d.blockKind = 'team';
  d.knife = choose(shopKit(role, 'knife'), d.knife);
  d.grenadeKind = choose(['none', ...shopKit(role, 'grenade')], d.grenadeKind);
  d.specialKind = choose(['none', ...shopKit(role, 'specials')], d.specialKind);
  d.optic116 = choose(shopOptics('primary', d.k), d.optic116);
  d.sideOptic116 = choose(shopOptics('side', d.side), d.sideOptic116);
  d.finish = choose(shopFinishes('primary', d.k), d.finish);
  d.sideFinish = choose(shopFinishes('side', d.side), d.sideFinish);
  for (const k of ['helmet', 'vest']) {
    if (!shopProtection(k, d[k + 'Type'])) d[k + 'Type'] = 'none';
    d[k + '98'] = d[k + 'Type'] !== 'none';
  }
  return d;
}

let shopAppearanceRaw = null,
  shopAppearanceSave = {};
function shopAppearanceSignature() {
  let raw = '';
  try {
    raw = accountStore.getItem('weapon_loadouts') || '';
  } catch {}
  if (raw !== shopAppearanceRaw) {
    shopAppearanceRaw = raw;
    try {
      shopAppearanceSave = JSON.parse(raw) || {};
    } catch {
      shopAppearanceSave = {};
    }
  }
  return raw;
}
function shopSavedWeaponLook(kind, k) {
  shopAppearanceSignature();
  const a = shopAppearanceSave;
  const v =
    a.catalogMatchmakingMenu?.[kind + ':' + k] ||
    (kind === 'primary' && a.k === k
      ? { finish: a.finish, optic: a.optic116 }
      : kind === 'side' && a.side === k
        ? { finish: a.sideFinish, optic: a.sideOptic116 }
        : {});
  return shopValidatedWeaponLook(kind, k, v);
}
function shopValidatedWeaponLook(kind, k, look) {
  const type = kind === 'primary' ? classes[k].gun : 'PISTOL',
    f = Number(look?.finish) || 0,
    o = look?.optic || defaultOptic(type),
    finishes = shopFinishes(kind, k),
    optics = shopOptics(kind, k);
  return { finish: finishes.includes(f) ? f : 0, optic: optics.includes(o) ? o : optics[0] || defaultOptic(type) };
}
function weaponLookPreviewKey(kind, k, look) {
  return 'weaponLook260:' + kind + ':' + k + ':' + look.finish + ':' + look.optic;
}
function shopApplyWeaponLook(kind, k, look) {
  if (
    !shopEconomy.available(kind + ':' + k, 'all') ||
    !shopFinishes(kind, k).includes(look.finish) ||
    !shopOptics(kind, k).includes(look.optic)
  )
    return false;
  try {
    const a = JSON.parse(accountStore.getItem('weapon_loadouts') || '{}') || {};
    a.catalogMatchmakingMenu = { ...(a.catalogMatchmakingMenu || {}), [kind + ':' + k]: { ...look } };
    if (kind === 'primary' && a.k === k) {
      a.finish = look.finish;
      a.optic116 = look.optic;
    }
    if (kind === 'side' && a.side === k) {
      a.sideFinish = look.finish;
      a.sideOptic116 = look.optic;
    }
    for (const profile of Object.values(a.roleLoadouts126 || {})) {
      if (kind === 'primary' && profile.k === k) {
        profile.finish = look.finish;
        profile.optic116 = look.optic;
      }
      if (kind === 'side' && profile.side === k) {
        profile.sideFinish = look.finish;
        profile.sideOptic116 = look.optic;
      }
    }
    accountStore.setItem('weapon_loadouts', JSON.stringify(a));
    if (kind === 'primary' && equipped === k) {
      primaryOpticSelection = look.optic;
      setFinish(look.finish, sideFinishSelection);
    }
    if (kind === 'side' && ownedEquipmentState.side === k) {
      sideOpticSelection = look.optic;
      setFinish(primaryFinishSelection, look.finish);
    }
    return true;
  } catch {
    return false;
  }
}
// Застосовуємо лише вибрану придбану деталь, не демонстраційний варіант іншої деталі без покупки.
function shopSelectWeaponLook(kind, k, item, preview) {
  const field = item.kind === 'finish' ? 'finish' : 'optic',
    value = item.kind === 'finish' ? +item.key : item.key;
  preview[field] = value;
  if (!shopEconomy.available(item.id, 'all')) return false;
  return shopApplyWeaponLook(kind, k, { ...shopSavedWeaponLook(kind, k), [field]: value });
}
// Налаштування колекції належать поточному акаунту; вибрати можна тільки наявні предмети.
function collectionCheckout() {
  return shopEconomy.collectionEnabled405;
}
const collectionText = (en, uk) => (gameLanguage === 'uk' ? uk : window.translateUiText?.(en) || en);
const sprayKeyCode = () => (typeof keyboardBindings !== 'undefined' ? keyboardBindings.KeyV || 'KeyV' : 'KeyV');
const sprayKeyLabel = () => String(sprayKeyCode()).replace(/^Key|^Digit/, '');
// Окремі іменовані SVG графіті; лише відомі ключі каталогу утворюють шлях.
const sprayAssetNames = new Set(["bat", "crown", "ember", "frost", "gg", "gift", "grenade", "heart", "noob", "oy", "phantom", "phoenix", "plusone", "pumpkin", "snowflake", "storm", "target", "tiger", "ward", "zombiehand"]);
const sprayAsset = (i) => sprayAssetNames.has(i.key)
  ? 'game/assets/sprays/' + i.key + '.svg?v=' + GAME_VERSION
  : '';
const collectionKey = () =>
  'collections404:' + String(window.accountService?.profile?.playerId || 'signed-out');
function collectionSelection() {
  const defaults = { sprays: [null, null, null, null], blocks: [null, null, null, null] };
  let saved = {};
  try {
    saved = JSON.parse(accountStore.getItem(collectionKey()) || '{}') || {};
  } catch {}
  // Не стираємо збережені слоти, поки запаси поточного акаунта завантажуються.
  if (!shopEconomy.equipmentReady) return defaults;
  for (const [key, kind] of [['sprays', 'spray'], ['blocks', 'block']]) {
    const seen = new Set();
    if (!Array.isArray(saved[key])) continue;
    defaults[key] = defaults[key].map((_, n) => {
      const id = saved[key][n];
      if (seen.has(id) || shopEconomy.catalog.get(id)?.kind !== kind ||
          !shopEconomy.available(id, 'all') || shopEconomy.quantity(id) < 1) return null;
      seen.add(id);
      return id;
    });
  }
  if (JSON.stringify(saved) !== JSON.stringify(defaults))
    accountStore.setItem(collectionKey(), JSON.stringify(defaults));
  return defaults;
}
function chooseCollection(id, slotIndex = 0) {
  const item = shopEconomy.catalog.get(id);
  if (!shopEconomy.equipmentReady || !item || !shopEconomy.available(id, 'all')) return false;
  const selection = collectionSelection();
  if (item.kind === 'spray' || item.kind === 'block') {
    if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex > 3) return false;
    const key = item.kind === 'spray' ? 'sprays' : 'blocks';
    selection[key] = selection[key].map((v) => (v === id ? null : v));
    selection[key][slotIndex] = id;
  } else return false;
  accountStore.setItem(collectionKey(), JSON.stringify(selection));
  return true;
}
function clearSpraySlot(slot, key = 'sprays') {
  if (!shopEconomy.equipmentReady || !Number.isInteger(slot) || slot < 0 || slot > 3 || !['sprays', 'blocks'].includes(key)) return;
  const sel = collectionSelection();
  sel[key][slot] = null;
  accountStore.setItem(collectionKey(), JSON.stringify(sel));
}
