// Визначення зони влучання, шкоди, каски, бронежилети та поглинання удару.

'use strict';

// Шкода зброї, каски, бронежилети та поглинання влучань.

// Спільні параметри шкоди зброї та правила її розрахунку.
const weaponDamageCatalog = Object.freeze(Object.fromEntries(Object.entries(weaponDefinitions).filter(([, w]) => w.damage !== undefined).map(([id,w]) => [id.toUpperCase(),w.damage])));
function firearmDamage(gun, zone, target, distance = 0) {
  gun = String(gun).toUpperCase();
  const object = getWeaponDefinition(gun);
  if (object?.damageForHit) return object.damageForHit(zone, target, distance);
  if (gun === 'VX91' && !target?.zombie) {
    const protectedHead = zone === 'head' && target?.helmetCharges > 0,
      protectedBody =
        ['chest', 'abdomen', 'body', 'torso'].includes(zone) &&
        target?.vestType === 'heavy' &&
        target?.armor > 0;
    return protectedHead || protectedBody ? 99 : Math.max(100, Math.ceil((target?.hp || 100) / 0.55) + 2);
  }
  const base = (weaponDamageCatalog[gun] || 28) * (gun === 'VX90' ? 1 : 1.1),
    range = sideCatalog[gun.toLowerCase()]?.range || primaryRange(gun),
    fall = Math.max(0.7, 1 - (0.3 * Math.max(0, distance / range - 0.35)) / 0.65);
  if (target?.zombie && target.maxHp >= 3000)
    return gun === 'VX90' ? 600 : Math.round(base * (zone === 'head' ? 2 : 1));
  let d = Math.round(
    base * ({ head: 1.65, chest: 1, abdomen: 0.94, arm: 0.76, leg: 0.78 }[zone] || 1) * fall
  );
  if (gun === 'VX90' && ['head', 'chest'].includes(zone) && !(target?.armor > 0)) return 100;
  return Math.min(gun === 'VX90' ? 100 : 90, d);
}

// Каталог касок, бронежилетів та правила захисту персонажа.
const protectionCatalog = {
  helmet: {
    none: { en: "NO HELMET", uk: "БЕЗ КАСКИ", charges: 0, block: 0, speed: 1 },
    light: { en: "SCOUT HELMET", uk: "ЛЕГКА КАСКА", charges: 1, block: 0.6, speed: 1 },
    standard: { en: "TACTICAL HELMET", uk: "ТАКТИЧНА КАСКА", charges: 2, block: 1, speed: 1 },
    heavy: { en: "ASSAULT HELMET", uk: "ШТУРМОВА КАСКА", charges: 3, block: 0.8, speed: 0.96 }
  },
  vest: {
    none: { en: "NO VEST", uk: "БЕЗ ЖИЛЕТА", capacity: 0, block: 0, speed: 1 },
    light: { en: "LIGHT VEST", uk: "ЛЕГКИЙ ЖИЛЕТ", capacity: 0.65, block: 0.25, speed: 1 },
    standard: { en: "PLATE CARRIER", uk: "ТАКТИЧНИЙ БРОНЕЖИЛЕТ", capacity: 1, block: 0.34, speed: 1 },
    heavy: { en: "HEAVY ARMOR", uk: "ШТУРМОВИЙ БРОНЕЖИЛЕТ", capacity: 1.4, block: 0.45, speed: 0.94 }
  }
};
// Сезонний косметичний захист використовує тактичні характеристики без бойових переваг.
for (const [kind, id, en, uk] of [
  ['helmet', 'hall_tactical', "PUMPKIN GUARD", "ГАРБУЗОВА ВАРТА"],
  ['vest', 'hall_tactical', "NIGHT GUARD ARMOR", "БРОНЯ НІЧНОЇ ВАРТИ"],
  ['helmet', 'winter_tactical', "FROST GUARD", "КРИЖАНА ВАРТА"],
  ['vest', 'winter_tactical', "POLAR GUARD ARMOR", "БРОНЯ ПОЛЯРНОЇ ВАРТИ"]
]) {
  protectionCatalog[kind][id] = { ...protectionCatalog[kind].standard, en, uk };
}
function protectionId(kind, id, enabled = false) {
  return typeof id === 'string' && Object.hasOwn(protectionCatalog[kind], id)
    ? id
    : enabled
      ? 'standard'
      : 'none';
}
function protectionArmor(a, base) {
  return a.vest
    ? Math.round(base * protectionCatalog.vest[protectionId('vest', a.vestType, a.vest)].capacity)
    : 0;
}
function protectionSpeed(a) {
  if (a.zombie) return 1;
  return (
    protectionCatalog.helmet[protectionId('helmet', a.helmetType, a.helmetIssued ?? a.helmet)].speed *
    protectionCatalog.vest[protectionId('vest', a.vestType, a.vest)].speed
  );
}
// Застосовує обрані типи каски й жилета та обчислює їхній фактичний запас захисту.
function equipProtection(a, h, v, base) {
  if (a.zombie) {
    h = v = 'none';
    a.armored103 = false;
  }
  a.helmetType = protectionId('helmet', h, a.helmet);
  a.vestType = protectionId('vest', v, a.vest);
  a.helmetCharges = protectionCatalog.helmet[a.helmetType].charges;
  a.helmet = a.helmetIssued = a.helmetCharges > 0;
  a.vest = a.vestType !== 'none';
  a.armor = protectionArmor(a, base);
}
function protectionSegments(id) {
  return { none: 0, light: 1, standard: 2, heavy: 3, hall_tactical: 2, winter_tactical: 2 }[id] || 0;
}
function vitalsRatio(value, max) {
  return Number.isFinite(value) && Number.isFinite(max) && max > 0
    ? Math.max(0, Math.min(1, value / max))
    : 0;
}
function vitalsColor(ratio) {
  return ratio <= 0.25 ? '#f04e48' : ratio <= 0.6 ? '#fda510' : '#ffffff';
}
function helmetWear(d) {
  return !Number.isFinite(d) || d <= 0 ? 0 : d >= 95 ? 3 : Math.max(1, d / 45);
}
function absorbHelmetHit(a, d) {
  if (!a.helmet || !(d > 0)) return { damage: d, broken: false };
  const h = protectionCatalog.helmet[protectionId('helmet', a.helmetType, true)],
    left = Math.max(0, Math.min(h.charges, Number.isFinite(a.helmetCharges) ? a.helmetCharges : h.charges)),
    wear = helmetWear(d),
    block = h.block * Math.min(1, left / Math.max(0.001, wear));
  a.helmetCharges = Math.max(0, left - wear);
  if (a.helmetCharges < 0.001) a.helmetCharges = 0;
  a.helmet = a.helmetCharges > 0;
  return { damage: d * (1 - block), broken: !a.helmet };
}
function armorAbsorb(target, d, zone) {
  return Math.min(
    Math.max(0, target.armor || 0),
    Math.ceil(
      d *
        (target.vestType
          ? protectionCatalog.vest[protectionId('vest', target.vestType, target.vest)].block
          : zone === 'head'
            ? 0.35
            : 0.34)
    )
  );
}

// Перетин променя з тілом персонажа та визначення частини влучання.
// Незмінні локальні межі семи зон. Окремий прапорець зберігає
// нижню межу ніг при присіданні; порядок зон визначає нічиї на стиках.
const characterHitboxes = [
  ['head', -0.27, 1.29, -0.28, 0.27, 1.8, 0.28],
  ['chest', -0.29, 0.96, -0.3, 0.29, 1.29, 0.3],
  ['abdomen', -0.29, 0.7, -0.23, 0.29, 0.96, 0.23],
  ['arm', -0.48, 0.83, -0.34, -0.29, 1.35, 0.18],
  ['arm', 0.29, 0.83, -0.34, 0.48, 1.35, 0.18],
  ['leg', -0.29, 0, -0.23, -0.015, 0.7, 0.25],
  ['leg', 0.015, 0, -0.23, 0.29, 0.7, 0.25]
];
function hitbox(e, o, d, max) {
  const a = e.yaw || 0, c = Math.cos(a), s = Math.sin(a),
    q = Math.max(0, Math.min(1, e.crouchAmount || 0)), drop = 0.44 * q,
    dx = o[0] - e.x, dz = o[2] - e.z,
    ox = dx * c + dz * s, oy = o[1] - e.y, oz = -dx * s + dz * c,
    vx = d[0] * c + d[2] * s, vy = d[1], vz = -d[0] * s + d[2] * c,
    px = Math.abs(vx) < 1e-8, py = Math.abs(vy) < 1e-8, pz = Math.abs(vz) < 1e-8;
  let bestZone = null, bestT = 0;
  // Ті самі три slab-перетини у тому самому порядку, але без
  // створення масивів меж/координат у кожній зоні кожного пострілу.
  for (let i = 0; i < characterHitboxes.length; i++) {
    const box = characterHitboxes[i],
      x = box[1], y = i < 5 ? box[2] - drop : 0, z = box[3],
      X = box[4], Y = box[5] - drop, Z = box[6];
    let lo = 0, hi = max;
    if (px) {
      if (ox < x || ox > X) continue;
    } else {
      const u = (x - ox) / vx, v = (X - ox) / vx;
      lo = Math.max(lo, Math.min(u, v)); hi = Math.min(hi, Math.max(u, v));
      if (lo > hi) continue;
    }
    if (py) {
      if (oy < y || oy > Y) continue;
    } else {
      const u = (y - oy) / vy, v = (Y - oy) / vy;
      lo = Math.max(lo, Math.min(u, v)); hi = Math.min(hi, Math.max(u, v));
      if (lo > hi) continue;
    }
    if (pz) {
      if (oz < z || oz > Z) continue;
    } else {
      const u = (z - oz) / vz, v = (Z - oz) / vz;
      lo = Math.max(lo, Math.min(u, v)); hi = Math.min(hi, Math.max(u, v));
      if (lo > hi) continue;
    }
    if (lo <= max && (bestZone === null || lo < bestT - 1e-6)) {
      bestZone = box[0]; bestT = lo;
    }
  }
  return bestZone === null ? null : { zone: bestZone, t: bestT };
}
function findFirstActorHit(targets, o, d, max, first = null, ignore = null) {
  if (!Array.isArray(targets)) targets = Array.from(targets);
  let best = null;
  const h = d[0] * d[0] + d[2] * d[2], y0 = o[1];
  // Збережено порядок: людина першою, потім боти. Жодних змін хітбоксів.
  for (let i = first ? -1 : 0; i < targets.length; i++) {
    const e = i < 0 ? first : targets[i];
    if (!e || e === ignore || e.dead || e.awaitingDeployment) continue;
    const limit = best ? best.t : max,
      dx = e.x - o[0],
      dz = e.z - o[2],
      t = h > 1e-12 ? Math.max(0, Math.min(limit, (dx * d[0] + dz * d[2]) / h)) : 0;
    if ((dx - t * d[0]) ** 2 + (dz - t * d[2]) ** 2 > 0.61 ** 2) continue;
    const y1 = y0 + d[1] * limit;
    if (Math.max(y0, y1) < e.y || Math.min(y0, y1) > e.y + 1.8) continue;
    let hit = hitbox(e, o, d, limit);
    if (hit && (!best || hit.t < best.t)) best = { ...hit, e };
  }
  return best;
}
