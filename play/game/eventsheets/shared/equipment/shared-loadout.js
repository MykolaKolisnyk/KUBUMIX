// Спільний каталог класів, допустиме спорядження та розрахунок відстаней у блоках.
'use strict';

function worldDistanceBlocks(a, b, horizontal = false) {
  if (
    !a ||
    !b ||
    ![a.x, a.z, b.x, b.z].every(Number.isFinite) ||
    (!horizontal && ![a.y, b.y].every(Number.isFinite))
  )
    return null;
  return horizontal ? Math.hypot(a.x - b.x, a.z - b.z) : Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

// Покажчик на окремі об'єкти класів, без правил їхніх здібностей.
const classDefinitions = {
  assault: assaultClass,
  recon: reconClass,
  medic: medicClass,
  engineer: engineerClass,
  support: supportClass
};
const combatClasses = Object.fromEntries(Object.entries(classDefinitions).map(([id, c]) => [id, c.combat]));
// Живий binding Family: role або ID основної зброї ведуть до того самого класу.
function classMovementFor(actor) {
  return classDefinitions[roleKey(actor?.role || actor?.cls)].movement;
}

const weaponRole = new Map();
for (const [role, data] of Object.entries(combatClasses))
  for (const weapon of data.weapons) if (!weaponRole.has(weapon)) weaponRole.set(weapon, role);
function getCombatRoleDefinition(k) {
  return combatClasses[roleKey(k)];
}
const classEquipmentKits = Object.fromEntries(Object.entries(classDefinitions).map(([id, c]) => [id, c.kit]));
function getClassEquipmentKit(k) {
  return classEquipmentKits[roleKey(k)] || classEquipmentKits.assault;
}
function selectKit(k, field, value) {
  const a = getClassEquipmentKit(k)[field];
  return a.includes(value) ? value : a[0];
}
function createDefaultRoleGear(k, side = 'px05', knife = 'bx06', finish = 0, sideFinish = 0) {
  let r = getCombatRoleDefinition(k);
  return {
    side,
    knife: selectKit(k, 'knife', knife),
    grenadeKind147: getClassEquipmentKit(k).grenade[0],
    specialKind147: getClassEquipmentKit(k).specials[0],
    finish110: Math.max(0, Math.min(13, finish | 0)),
    sideFinish110: Math.max(0, Math.min(13, sideFinish | 0)),
    pd: 0,
    pr: 0,
    sd: 0,
    sr: 0,
    outfit: 0,
    medkit: false,
    helmet: r !== combatClasses.recon,
    vest: r.armor > 0,
    grenades: 0
  };
}
function combatStats(k, all) {
  let c = all[k] || all.kx12;
  return {
    ...c,
    speed: c.speed * classMovementFor({cls: k}).primarySpeedScale,
    hp: 100,
    armor: getCombatRoleDefinition(k).armor,
    dmg: weaponDamageCatalog[c.gun] || c.dmg,
    range: primaryRange(c.gun)
  };
}
function heldMovementSpeed(heldSlot, primarySpeed, side = 'px05', special = 'qx01', behavior = classDefinitions.assault.movement) {
  // Єдиний темп руху для всього спорядження. Початкові відмінності між
  // класами і типами предметів збережені; легкі інструменти трохи повільніші.
  const pace = behavior.paceMultiplier,
    base = (Number.isFinite(primarySpeed) && primarySpeed > 0 ? primarySpeed : 5.9 * behavior.primarySpeedScale) * pace,
    scale = behavior.primarySpeedScale * pace;
  switch (heldSlot) {
    case 1:
      return base;
    case 2:
      return (
        ({ px02: 6.25, px04: 5.95, px06: 6.15, px07: 6.02 }[String(side).toLowerCase()] || 6.35) *
        scale
      );
    case 3:
      return 6.1 * scale;
    case 4:
      return 6.42 * scale;
    case 5:
      return 6.35 * scale;
    case 6:
      return 6.36 * scale;
    case 7:
      return 6.36 * scale;
    case 8:
      return ({ lx10: 4.95, lx60: 5.15, lx80: 4.75 }[String(special).toLowerCase()] || 6.2) * scale;
    default:
      return base;
  }
}
const sideCatalog = buildWeaponCatalog(["px01","px02","px03","px04","px05","px06","px07","px12","px17","px20"], 'side');
const mineTypes = Object.freeze(Object.fromEntries(Object.entries(buildWeaponCatalog(["qx01","qx02","qx03"], 'mine')).map(([id, item]) => [id, Object.freeze(item)])));
function isMine(k) {
  return Object.hasOwn(mineTypes, k);
}
const heavyTypes = Object.freeze(Object.fromEntries(Object.entries(buildWeaponCatalog(["lx10","lx60","lx80"], 'launcher')).map(([id, item]) => [id, Object.freeze(item)])));
function isLauncher(k) {
  return Object.hasOwn(heavyTypes, k);
}
function specialKey(k) {
  return isMine(k) || isLauncher(k) ? k : 'qx01';
}
function specialCapacity(k) {
  return k === 'lx60' ? 6 : 2;
}
// Кожен предмет має незалежний ліміт на поточне життя.
function specialKindUsage(used, kind) {
  return Math.max(0, Math.floor(Number(used?.[kind]) || 0));
}
// Обчислюємо залишок лише за витратами поточного предмета.
function specialKindRemaining(kind, used) {
  return kind === 'none' ? 0 : Math.max(0, specialCapacity(kind) - specialKindUsage(used, kind));
}
function rocketBlocked(p) {
  return !!(p.rocketUnloaded285 || p.rocketReload231 > 0);
}
function startHostRocketReload(p) {
  if (
    p.dead ||
    p.awaitingDeployment ||
    p.zombie ||
    p.slot !== 8 ||
    p.loadout102.specialKind147 !== 'lx10' ||
    !p.specialAmmo147 ||
    !p.rocketUnloaded285 ||
    p.rocketReload231 > 0
  )
    return false;
  p.rocketReload231 = heavyTypes.lx10.cool;
  return true;
}
function tickHostRocketReload(p, dt, manual) {
  if (p.rocketReload231 > 0) {
    p.rocketReload231 = Math.max(0, p.rocketReload231 - dt);
    if (!p.rocketReload231) p.rocketUnloaded285 = false;
  } else if (p.rocketUnloaded285 && (manual || p.botControlled || p.inp?.autoReload !== false))
    startHostRocketReload(p);
}
function canUseSpecialEquipment(p) {
  return (
    !(p.specialCooldown236 > 0) &&
    !(p.loadout102.specialKind147 === 'lx10' && rocketBlocked(p)) &&
    p.specialAmmo147 > 0 &&
    specialKindRemaining(p.loadout102.specialKind147, p.specialSpent332) > 0
  );
}

function specialLabel(k, uk = false) {
  return isMine(k)
    ? mineTypes[k][uk ? 'uk' : 'en']
    : heavyTypes[k]?.[uk ? 'uk' : 'en'] || (uk ? 'НЕ ВИБРАНО' : 'NONE');
}
function specialItems(uk = false) {
  return [...Object.keys(mineTypes), ...Object.keys(heavyTypes)].map((k) => [k, specialLabel(k, uk)]);
}
const grenadeTypes = buildWeaponCatalog(["gx01","gx02","gx03","gx04"], 'grenade');
function grenadeKey(k) {
  return Object.hasOwn(grenadeTypes, k) ? k : 'gx01';
}
function grenadeItems(uk = false) {
  return Object.entries(grenadeTypes).map(([k, v]) => [k, uk ? v.uk : v.name]);
}

// Спільні ідентифікатори спорядження, незалежні від графічних ресурсів.
const skinRoleCatalog = Object.freeze({
  9: 'recon',
  10: 'assault',
  11: 'assault',
  12: 'recon',
  13: 'medic',
  14: 'engineer',
  15: 'support',
  16: 'assault',
  17: 'recon',
  18: 'medic',
  19: 'engineer',
  20: 'support',
  22: 'assault',
  23: 'recon',
  24: 'medic',
  25: 'engineer',
  26: 'support',
  27: 'assault',
  28: 'recon',
  29: 'medic',
  30: 'engineer',
  31: 'support',
  // Жіночі варіанти мають ті самі обмеження класів, що й звичайні.
  32: 'assault',
  33: 'recon',
  34: 'medic',
  35: 'engineer',
  36: 'support'
});
function networkSkinOutfit(k, value, admin = false) {
  const id = Number(value);
  if (!Number.isInteger(id) || id < 0 || id > 36) return 0;
  if (id === 21) return admin === true ? 21 : 0;
  // Зберігаємо старі вбудовані комплекти для сумісних клієнтів; платні скіни прив'язані до класу.
  return id < 9 || skinRoleCatalog[id] === roleKey(k) ? id : 0;
}
function normalizeHostLoadout(k, gun, raw = {}, admin = false) {
  const base = createDefaultRoleGear(k, raw.side, raw.knife, raw.finish110, raw.sideFinish110);
  const result = sanitizeLoadout({
    ...base,
    outfit: networkSkinOutfit(k, raw.outfit, admin),
    battleCard520: raw.battleCard520,
    optic116: raw.optic116,
    sideOptic116: raw.sideOptic116
  });
  result.optic116 = allowedOptic(gun, raw.optic116);
  result.grenadeKind147 =
    raw.grenadeKind147 === 'none' ? 'none' : selectKit(k, 'grenade', raw.grenadeKind147);
  result.specialKind147 =
    raw.specialKind147 === 'none' ? 'none' : selectKit(k, 'specials', raw.specialKind147);
  return result;
}
function sanitizeLoadout(l) {
  l = l || {};
  let n = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v) || 0)));
  return {
    optic116: opticKey(l.optic116),
    sideOptic116: allowedOptic('PISTOL', l.sideOptic116),
    grenadeKind147: l.grenadeKind147 === 'none' ? 'none' : grenadeKey(l.grenadeKind147),
    specialKind147: l.specialKind147 === 'none' ? 'none' : specialKey(l.specialKind147),
    knife: ['bx01', 'bx02', 'bx03', 'bx04', 'bx05', 'bx06', 'bx07', 'bx08', 'bx09'].includes(l.knife)
      ? l.knife
      : 'bx06',
    side: Object.hasOwn(sideCatalog, l.side) ? l.side : 'px05',
    pd: n(l.pd, 5),
    pr: n(l.pr, 5),
    sd: n(l.sd, 5),
    sr: n(l.sr, 5),
    outfit: n(l.outfit, 36),
    battleCard520:
      Number.isInteger(l.battleCard520) && l.battleCard520 >= 0 && l.battleCard520 <= 20
        ? l.battleCard520
        : 0,
    finish110: n(l.finish110, 13),
    sideFinish110: n(l.sideFinish110, 13),
    medkit: false,
    helmet: !!l.helmet,
    vest: !!l.vest,
    helmetType: protectionId('helmet', l.helmetType, l.helmet),
    vestType: protectionId('vest', l.vestType, l.vest),
    grenades: n(l.grenades, 20)
  };
}
function sideAmmo(id) {
  return sideCatalog[id] || sideCatalog.px05;
}
const opticCatalog = {
  iron: { en: "IRON SIGHTS", uk: "МУШКА І ЦІЛИК", zoom: 1.07 },
  dot: { en: "RED DOT", uk: "КОЛІМАТОР", zoom: 1.12 },
  holo: { en: "HOLOGRAPHIC", uk: "ГОЛОГРАФІЧНИЙ", zoom: 1.17 },
  scope2: { en: "2× SCOPE", uk: "ОПТИКА 2×", zoom: 2 },
  scope4: { en: "4× SCOPE", uk: "ОПТИКА 4×", zoom: 4 },
  scope6: { en: "6× SCOPE", uk: "ОПТИКА 6×", zoom: 6 }
};
function opticKey(k) {
  return Object.hasOwn(opticCatalog, k) ? k : 'iron';
}
function sniperOptic(type) {
  return ['VX91', 'VX42', 'VX90', 'VX19', 'VX24', 'VX62', 'VX55', 'VX10'].includes(type);
}
function defaultOptic(type) {
  return sniperOptic(type) ? 'scope4' : 'iron';
}
function opticOptions(type) {
  if (type === 'PISTOL') return ['iron', 'dot'];
  if (type === 'VX91') return ['scope4'];
  if (sniperOptic(type)) return ['scope4', 'scope6'];
  if (
    [
      'EX08',
      'EX16',
      'EX24',
      'EX44',
      'EX32',
      'EX60',
      'MX09',
      'MX05',
      'MX21',
      'MX30',
      'MX38',
      'MX13',
      'MX47',
      'EX11'
    ].includes(type)
  )
    return ['iron', 'dot', 'holo'];
  return ['iron', 'dot', 'holo', 'scope2'];
}
function allowedOptic(type, k) {
  return opticOptions(type).includes(k) ? k : defaultOptic(type);
}

function hostSide(p) {
  let l = p.loadout102 || sanitizeLoadout(),
    s = sideCatalog[l.side];
  return { ...s, dmg: s.dmg + l.sd * 2, range: s.range + l.sr * 3 };
}
// Дальність стрільби в довжинах ребра блока, та сама одиниця, що і voxelRay.
function primaryRange(g) {
  return g === String(g).toUpperCase() && getWeaponDefinition(g)?.stats ? getWeaponDefinition(g).range : 48;
}
