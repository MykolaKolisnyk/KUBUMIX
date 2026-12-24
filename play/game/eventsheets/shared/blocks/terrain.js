// Зберігає блоковий світ і керує побудовою його видимої геометрії та взаємодією з блоками. Правила
// відображення матеріалів знаходяться в каталозі блоків.

'use strict';

const TERRAIN_SURFACE_HEIGHT = 5,
  TERRAIN_DEPTH = 4,
  TERRAIN_DEFAULT_HEIGHT = 18,
  WORLD_HEIGHT = 192;

const CLOUD_BASE_HEIGHT = 47,
  BUILD_SKY_CLEARANCE = 15,
  BUILD_TOP_HEIGHT = CLOUD_BASE_HEIGHT - BUILD_SKY_CLEARANCE;
function undergroundTerrain(old, n) {
  const area = n * n,
    out = new Uint8Array(area * TERRAIN_DEFAULT_HEIGHT);
  out.fill(17, 0, area);
  out.fill(16, area, area * TERRAIN_DEPTH);
  out.set(old.subarray(0, area * 14), area * TERRAIN_DEPTH);
  const at = (x, y, z) => x + n * (z + n * y),
    get = (x, y, z) => out[at(x, y, z)],
    set = (x, y, z, t) => {
      out[at(x, y, z)] = t;
    };

  let built = 0;
  const length = Math.min(34, Math.floor(n * 0.44));
  for (let axis of [0, 1]) {
    let done = false;
    for (let off of [0, 4, -4, 8, -8, 12, -12, 16, -16, 20, -20, 24, -24]) {
      if (done) break;
      let side = Math.floor(n * (axis ? 0.67 : 0.33)) + off;
      if (side < 12 || side > n - 13) continue;
      for (let start = Math.max(10, Math.floor((n - length) / 2) - 12); start + length < n - 10; start += 2) {
        const pos = (q, w) => (axis ? [side + w, start + q] : [start + q, side + w]);
        let ok = true;
        for (let q of [0, 1, 2, 3, 4, length - 5, length - 4, length - 3, length - 2, length - 1])
          for (let w = -1; w <= 1; w++) {
            let [x, z] = pos(q, w);
            if (
              !get(x, 4, z) ||
              get(x, 5, z) ||
              get(x, 6, z) ||
              get(x, 4, z) === 14 ||
              [
                [7, 7],
                [n - 7, n - 7],
                [n - 7, 7],
                [7, n - 7]
              ].some(([a, b]) => Math.hypot(a - x, b - z) < 9)
            )
              ok = false;
          }
        if (!ok) continue;
        for (let q = 0; q < length; q++)
          for (let w = -1; w <= 1; w++) {
            const [x, z] = pos(q, w),
              edge = Math.min(q, length - 1 - q);
            if (edge < 3) {
              const floor = 4 - edge;
              for (let y = floor + 1; y <= 4; y++) set(x, y, z, 0);
              if (edge > 0) set(x, floor, z, 4);
            } else {
              set(x, 1, z, 4);
              set(x, 2, z, 0);
              set(x, 3, z, 0);
              if (edge === 3 || edge === 4) set(x, 4, z, 0);
            }
          }
        built++;
        done = true;
        break;
      }
    }
  }
  return { blocks: out, tunnels: built };
}
// Фізичні властивості беруться з конкретного блока, а не таблиць батьківського матеріалу.
const terrainMaterials = typeof blockPhysicsTable !== 'undefined' ? blockPhysicsTable : require('../../../families/blocks/block-catalog.js').blockPhysics399;
function diggable(t) {
  return terrainMaterials[t]?.diggable ?? (t > 0 && t !== 17 && t !== 24);
}
// Контра захищає початкову карту, а не блоки, додані під час матчу.
function isOriginalTerrainProtected(mode, original, key) {
  return Number(mode) === 0 && !!original?.[key];
}
function isTerrainDamageAllowed(mode, original, key, material) {
  return diggable(material) && !isOriginalTerrainProtected(mode, original, key);
}
function terrainParent(t) {
  return typeof blockParent === 'function'
    ? blockParent(t)
    : typeof module !== 'undefined'
      ? require('../../../families/blocks/block-catalog.js').blockParent(t)
      : t;
}
// Власні дані лежать поруч з кожним предметом. Node-режим потрібен для перевірок фізики.
const meleeProfiles = Object.freeze(typeof buildWeaponCatalog === 'function'
  ? buildWeaponCatalog(["bx01", "bx02", "bx03", "bx04", "bx05", "bx06", "bx07", "bx08", "bx09"], 'melee')
  : Object.fromEntries([['bx01', require('../../../object-types/weapons/melee/bx-01-lynx/properties.js').melee], ['bx02', require('../../../object-types/weapons/melee/bx-02-edge/properties.js').melee], ['bx03', require('../../../object-types/weapons/melee/bx-03-thorn/properties.js').melee], ['bx04', require('../../../object-types/weapons/melee/bx-04-claw/properties.js').melee], ['bx05', require('../../../object-types/weapons/melee/bx-05-fang/properties.js').melee], ['bx06', require('../../../object-types/weapons/tools/bx-06-terra/properties.js').melee], ['bx07', require('../../../object-types/weapons/melee/bx-07-chopper/properties.js').melee], ['bx08', require('../../../object-types/weapons/melee/bx-08-sting/properties.js').melee], ['bx09', require('../../../object-types/weapons/melee/bx-09-hook/properties.js').melee]]));
function meleeRules(slot, zombie = false, kind = 'bx01') {
  if (zombie) return { range: 1.65, cool: 0.2, damage: 55, block: 48, gun: 'KNIFE', sound: 'knife' };
  const id = slot === 7 ? 'bx06' : Object.hasOwn(meleeProfiles, kind) ? kind : 'bx01',
    [range, cool, damage, block] = meleeProfiles[id];
  return {
    range,
    cool,
    damage,
    block,
    gun: slot === 7 ? 'SHOVEL' : 'KNIFE',
    sound: id === 'bx06' ? 'dig125' : 'knife'
  };
}
function meleeBlockReach(rules, zombie = false) {
  return zombie ? rules.range : Math.max(2.5, rules.range + 0.65);
}
function meleeTerrainRay(sample, o, d, rules, zombie = false) {
  const reach = meleeBlockReach(rules, zombie);
  if (!zombie && d[1] < -0.985) {
    const under = voxelRay(sample, ...o, 0, -1, 0, reach);
    if (under.a !== undefined) return { ...under, point280: [o[0], o[1] - under.t, o[2]] };
  }
  return voxelRay(sample, ...o, ...d, reach);
}
// Мітка передбачає те саме влучання у світ, що й удар холодною зброєю, а не курсор екрана.
function meleeBreakTarget(sample, o, d, slot, kind, actors = [], mines = [], canDamage = (_x, _y, _z, t) => diggable(t)) {
  if (slot !== 4 && slot !== 7) return null;
  const rules = meleeRules(slot, false, kind);
  const ray = meleeTerrainRay(sample, o, d, rules, false);
  if (ray.a === undefined || ray.b <= 0 || ray.t >= meleeBlockReach(rules, false)) return null;
  const t = sample(ray.a, ray.b, ray.c);
  if (!canDamage(ray.a, ray.b, ray.c, t) || !Number.isFinite(blockHP(t)) || digDamage(slot, t, kind) <= 0) return null;
  // Як і fire(), персонажі й міни перехоплюють лише в межах фактичної бойової досяжності.
  const combatRay = voxelRay(sample, ...o, ...d, rules.range);
  if (findFirstActorHit(actors, o, d, combatRay.t) || projectileHit(mines, o, d, combatRay.t)) return null;
  return [ray.a, ray.b, ray.c];
}
function blockHP(t) {
  return terrainMaterials[t]?.hp ?? 120;
}
function blockExplosionResistance(t) {
  return terrainMaterials[t]?.explosion ?? 1;
}
function digDamage(slot, t, kind = 'bx01', zombie = false) {
  if (!diggable(t) || !([4, 7].includes(slot) || zombie)) return 0;
  const r = meleeRules(slot, zombie, kind),
    shovel = !zombie && (slot === 7 || kind === 'bx06');
  const physics = terrainMaterials[t];
  return Math.max(1, Math.round(r.block * (physics ? (shovel ? physics.shovel : physics.knife) : 1)));
}
function firearmBlockDamage(gun, t, distance = 0) {
  if (!diggable(t)) return 0;
  const key = String(gun).toUpperCase(),
    base = weaponDamageCatalog[key] || 28,
    group = key.slice(0, 2);
  const power = base * ({ PX: 0.6, MX: 0.67, KX: 0.86, VX: 1.05, HX: 0.94, EX: 0.88 }[group] ?? 0.75);
  const resistance = terrainMaterials[t]?.bullet ?? 1;
  const range = sideCatalog[key.toLowerCase()]?.range || primaryRange(key),
    fall = Math.max(0.58, 1 - (0.42 * Math.max(0, distance / range - 0.28)) / 0.72);
  return Math.max(1, Math.round(power * resistance * fall));
}
if (typeof module !== 'undefined')
  module.exports = {
    undergroundTerrain,
    digDamage,
    blockHP,
    meleeRules,
    SURFACE125: TERRAIN_SURFACE_HEIGHT,
    HEIGHT125: TERRAIN_DEFAULT_HEIGHT,
    originalTerrainProtected126: isOriginalTerrainProtected,
    terrainDamageAllowed126: isTerrainDamageAllowed
  };
