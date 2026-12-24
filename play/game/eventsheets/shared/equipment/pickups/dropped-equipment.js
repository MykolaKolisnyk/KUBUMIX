// Створення, падіння, фізика та підбирання спорядження.
'use strict';

const bodyEquipmentRuntime = createBody;
createBody = function (a) {
  let b = bodyEquipmentRuntime(a);
  if (!netActive && !a.zombie) {
    let own = a === player || a.own === true || (!!a.id && a.id === myId),
      info = equipmentEquipmentRuntime(own ? player : a, (own ? slot : a.slot) === 2 ? 2 : 1);
    if (info.kind !== 'gear') {
      let q = b.points[8].p.slice(),
        f = a.deathImpact,
        dx = f ? a.x - f.x : Math.sin(a.yaw || 0),
        dz = f ? a.z - f.z : -Math.cos(a.yaw || 0),
        l = Math.hypot(dx, dz) || 1,
        force = clamp(f?.force || 2, 1, 8);
      heldEquipmentVisualState.drops.push({
        p: q,
        v: [(dx / l) * force * 0.48, 1.8 + force * 0.12, (dz / l) * force * 0.48],
        yaw: a.yaw || 0,
        team: a.team,
        pitch: 0.1,
        spin: 2.6,
        life: 9,
        body: b,
        info,
        loot29:
          info.kind === 'primary' || info.kind === 'side'
            ? {
                key:
                  info.kind === 'primary'
                    ? own
                      ? equipped
                      : visualLoadout(a).primaryWeaponClass
                    : own
                      ? ownedEquipmentState.side
                      : visualLoadout(a).side110,
                optic:
                  info.kind === 'primary'
                    ? own
                      ? primaryOpticSelection
                      : visualLoadout(a).optic116
                    : own
                      ? sideOpticSelection
                      : visualLoadout(a).sideOptic116,
                finish:
                  info.kind === 'primary'
                    ? own
                      ? primaryFinishSelection
                      : visualLoadout(a).finish110 || 0
                    : own
                      ? sideFinishSelection
                      : visualLoadout(a).sideFinish110 || 0,
                upgrades: own ? lootUpgrades(info.kind === 'primary' ? 0 : 1) : {},
                mag: own
                  ? mag[info.kind === 'primary' ? 0 : 1]
                  : Array.isArray(a.mag)
                    ? a.mag[info.kind === 'primary' ? 0 : 1]
                    : info.kind === 'primary'
                      ? Number.isFinite(a.ammo)
                        ? a.ammo
                        : Number.isFinite(a.mag)
                          ? a.mag
                          : 0
                      : 0,
                reserve: own
                  ? reserve[info.kind === 'primary' ? 0 : 1]
                  : Array.isArray(a.reserve)
                    ? a.reserve[info.kind === 'primary' ? 0 : 1]
                    : info.kind === 'primary' && Number.isFinite(a.spare)
                      ? a.spare
                      : 0
              }
            : null,
        rest: false
      });
      heldEquipmentVisualState.created++;
    }
  }
  return b;
};
function solidDrop(x, y, z) {
  return (
    x < 0.12 ||
    x > N - 0.12 ||
    z < 0.12 ||
    z > N - 0.12 ||
    y < 0 ||
    !!get(Math.floor(x), Math.floor(y), Math.floor(z))
  );
}
function advanceDrop(w, dt, solid = solidDrop) {
  w.life -= dt;
  if (w.rest) {
    if (!solid(w.p[0], w.p[1] - 0.19, w.p[2])) w.rest = false;
    else return;
  }
  let n = Math.max(1, Math.ceil(Math.min(dt, 0.15) / 0.012)),
    h = Math.min(dt, 0.15) / n;
  for (let i = 0; i < n; i++) {
    w.v[1] -= 9.8 * h;
    for (let ax of [0, 2, 1]) {
      let next = w.p.slice(),
        d = w.v[ax] * h;
      next[ax] += d;
      let test = next.slice();
      test[ax] += Math.sign(d) * 0.14;
      if (solid(...test)) {
        if (ax === 1 && w.v[1] < 0) {
          w.v[0] *= 0.67;
          w.v[2] *= 0.67;
          w.spin *= 0.65;
          if (Math.abs(w.v[1]) < 1.1) {
            w.v[1] = 0;
            if (Math.hypot(w.v[0], w.v[2]) < 0.2) {
              w.rest = true;
              w.pitch = 0;
              return;
            }
          } else w.v[1] *= -0.28;
        } else w.v[ax] *= -0.35;
      } else w.p = next;
    }
    w.yaw += w.spin * h;
    w.pitch = clamp(w.pitch + w.spin * h * 0.25, -0.6, 0.6);
  }
}
const tickDrops = updateBodies;
updateBodies = function (dt) {
  tickDrops(dt);
  if (!netActive) {
    for (let w of heldEquipmentVisualState.drops) advanceDrop(w, dt);
    heldEquipmentVisualState.drops = heldEquipmentVisualState.drops.filter((w) => w.life > 0);
  }
};
let originalLoot = null;
function restoreLoot() {
  carriedLootUpgrades = [null, null];
  if (!originalLoot) return;
  ({ equipped, classDef, opticChoice116: primaryOpticSelection, sideOpticChoice116: sideOpticSelection, finish133: primaryFinishSelection, sideFinish133: sideFinishSelection } = originalLoot);
  ownedEquipmentState.side = originalLoot.side;
  if (player && originalLoot.role === undefined) delete player.localClassRole;
  else if (player) player.localClassRole = originalLoot.role;
  originalLoot = null;
}
let autoPickupAnchor = null,
  autoPickupTime = -Infinity;
function tryAutomaticPickup() {
  if (
    !cfg.autoPickup ||
    !player ||
    player.dead ||
    player.awaitingDeployment ||
    player.zombie ||
    reload ||
    mouse[0] ||
    mouse[1] ||
    document.pointerLockElement !== canvas
  )
    return;
  const now = performance.now();
  if (now - autoPickupTime < 1500) return;
  if (
    autoPickupAnchor?.actor === player &&
    autoPickupAnchor.spawn === player.spawn &&
    Math.hypot(player.x - autoPickupAnchor.x, player.z - autoPickupAnchor.z) < 1.4
  )
    return;
  if (!targetLoot()) return;
  autoPickupTime = now;
  autoPickupAnchor = { actor: player, spawn: player.spawn, x: player.x, z: player.z };
  beginPickup();
}
function targetLoot() {
  return lootTarget(player, heldEquipmentVisualState.drops, (o, d, l) => ray(...o, ...d, l).t < l - 0.18);
}
let pickupAt = -10000,
  pickupLower = -10000;
function beginPickup() {
  if (performance.now() - pickupLower < 400) return;
  if (!targetLoot()) {
    notice(gameLanguage === 'uk' ? 'Наведіть приціл на зброю' : 'Aim at a weapon', 1.2);
    return;
  }
  const actor = player,
    spawn = player.spawn;
  pickupLower = performance.now();
  aim = false;
  mouse[0] = false;
  setTimeout(() => {
    if (player !== actor || player.spawn !== spawn || state !== 'play' || player.dead) return;
    if (!pickup()) notice(gameLanguage === 'uk' ? 'Зброя недоступна' : 'Weapon unavailable', 1.2);
  }, 150);
}

function pickup() {
  if (state !== 'play' || !player || player.dead || player.zombie) return false;
  let best = targetLoot();
  if (!best) return false;
  if (netActive) {
    send(inputPacket(false));
    send({ type: 'pickup30', id: best.id });
    return true;
  }
  let loot = best.loot29,
    primary = best.info.kind === 'primary',
    i = primary ? 0 : 1;
  if (primary && loot.key === 'vx91' && !shopEconomy.premium.active) return false;
  if (primary ? !classes[loot.key] : !sideCatalog[loot.key]) return false;
  if (!originalLoot)
    originalLoot = {
      equipped,
      classDef,
      opticChoice116: primaryOpticSelection,
      sideOpticChoice116: sideOpticSelection,
      finish133: primaryFinishSelection,
      sideFinish133: sideFinishSelection,
      side: ownedEquipmentState.side,
      role: player.localClassRole
    };
  let currentSlot = slot;
  slot = i + 1;
  let oldInfo = equipmentEquipmentRuntime(player);
  slot = currentSlot;
  let oldLoot = {
    key: primary ? equipped : ownedEquipmentState.side,
    optic: primary ? primaryOpticSelection : sideOpticSelection,
    finish: primary ? primaryFinishSelection : sideFinishSelection,
    mag: mag[i],
    reserve: reserve[i],
    upgrades: lootUpgrades(i)
  };
  if (primary) {
    player.localClassRole = classIdentity(player, classDef.gun);
    let original = classDef;
    equipped = loot.key;
    classDef = {
      ...combatStats(equipped, classes),
      speed: original.speed,
      hp: original.hp,
      armor: original.armor
    };
    primaryOpticSelection = allowedOptic(classDef.gun, loot.optic);
    primaryFinishSelection = clamp(loot.finish | 0, 0, finishesWeaponFinishes.length - 1);
  } else {
    ownedEquipmentState.side = loot.key;
    sideOpticSelection = allowedOptic('PISTOL', loot.optic);
    sideFinishSelection = clamp(loot.finish | 0, 0, finishesWeaponFinishes.length - 1);
  }
  carriedLootUpgrades[i] = Object.fromEntries(
    Object.keys(upgradeSpecs).map((k) => [k, clamp(loot.upgrades?.[k] | 0, 0, 5)])
  );
  let cap = primary ? getLocalMagazineCapacity(0) : getLocalMagazineCapacity(1);
  mag[i] = clamp(Number(loot.mag) || 0, 0, cap);
  reserve[i] = clamp(Number(loot.reserve) || 0, 0, 100000);
  heldEquipmentVisualState.drops.splice(heldEquipmentVisualState.drops.indexOf(best), 1);
  heldEquipmentVisualState.drops.push({
    p: [player.x + Math.sin(player.yaw) * 0.65, player.y + 0.95, player.z - Math.cos(player.yaw) * 0.65],
    v: [Math.sin(player.yaw) * 1.7, 1.1, -Math.cos(player.yaw) * 1.7],
    yaw: player.yaw,
    team: player.team,
    pitch: 0.12,
    spin: 1.2,
    life: 9,
    body: null,
    info: oldInfo,
    loot29: oldLoot,
    rest: false
  });
  equip(i + 1);
  cancelAimOnEquip();
  pickupAt = performance.now();
  raiseAt = pickupAt;
  weaponSwap = 1;

  notice(gameLanguage === 'uk' ? 'Зброю підібрано' : 'Weapon picked up', 1.5);
  return true;
}
