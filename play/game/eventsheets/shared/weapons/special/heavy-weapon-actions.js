// Підготовка важкої зброї, крок симуляції, приціл і бойова дія.
'use strict';

function heavyCrouch() {
  return !!(
    heavyAction &&
    heavyAction.owner === player &&
    heavyAction.life === player?.spawn &&
    !player.dead &&
    slot === 8 &&
    selectedSpecialKind === 'lx80' &&
    state === 'play' &&
    !document.hidden &&
    document.pointerLockElement === canvas
  );
}
function tickHeavy(now) {
  tickRocketReload(now);
  if (heavyEnd) {
    const e = heavyEnd;
    if (
      player !== e.actor ||
      player?.spawn !== e.life ||
      player.dead ||
      slot !== 8 ||
      selectedSpecialKind !== e.kind
    )
      heavyEnd = null;
    else if (now >= e.until) {
      heavyEnd = null;
      if (!selectedSpecialAmmo) equip(1);
    }
  }
  const a = heavyAction;
  if (!a) return;
  if (!heavyCrouch()) {
    heavyAction = null;
    return;
  }
  if (a.phase === 'ready' && now - a.at >= 300 && (player.crouchAmount || 0) >= 0.95) {
    a.phase = 'firing';
    useSpecialEquipment().finally(() => {
      if (heavyAction === a) {
        a.phase = 'recover';
        a.until = performance.now() + 400;
      }
    });
  } else if (a.phase === 'ready' && now - a.at > 3500) {
    heavyAction = null;
    notice(
      gameLanguage === 'uk' ? 'Не вдалося перейти в положення для пострілу' : 'Could not kneel to fire',
      1.8
    );
  } else if (a.phase === 'recover' && now >= a.until) heavyAction = null;
}
const heavyFrame = frame;
frame = function (now) {
  tickMinePlacement(performance.now());
  tickHeavy(performance.now());
  return heavyFrame(now);
};
const ownTacticalHud = applyOwn;
applyOwn = function (o) {
  ownTacticalHud(o);
  syncRocketReload(o);
  if (netActive && player?.spawn !== ownSupplyLife) {
    ownSupplyLife = player?.spawn;
    lifeGrenadesUsed = 0;
    lifeSpecialUses = 0;
    lifeMultiGrenadeUses = 0;
    specialUsageByKind = Object.create(null);
    lifeSupplyEpoch++;
    heavyAction = null;
  }
  if (Number.isInteger(o?.lifeSupplyUsed207))
    lifeGrenadesUsed = Math.max(lifeGrenadesUsed, o.lifeSupplyUsed207); // Об'єднуємо підтверджені витрати окремих предметів; старий пакет не зменшує лічильник.
  if (o?.specialSpent332 && typeof o.specialSpent332 === 'object')
    for (const [kind, count] of Object.entries(o.specialSpent332)) {
      if (/^(lx10|lx60|lx80|qx0[1-3])$/.test(kind) && Number.isInteger(count) && count >= 0)
        specialUsageByKind[kind] = Math.max(specialKindUsage(specialUsageByKind, kind), count);
    }
  else if (Number.isInteger(o?.specialUsed104) && selectedSpecialKind !== 'lx60')
    specialUsageByKind[selectedSpecialKind] = Math.max(specialUsage(), o.specialUsed104);
  else if (selectedSpecialKind === 'lx60' && Number.isInteger(o?.mglUsed70))
    specialUsageByKind.lx60 = Math.max(specialUsage(), o.mglUsed70);
  if (Number.isInteger(o?.specialAmmo147) && (!o.specialKind332 || o.specialKind332 === selectedSpecialKind))
    selectedSpecialAmmo = Math.min(
      o.specialAmmo147,
      shopEconomy.quantity('special:' + selectedSpecialKind),
      specialKindRemaining(selectedSpecialKind, specialUsageByKind)
    );
  ownedEquipmentState.grenades = Math.min(
    ownedEquipmentState.grenades,
    shopEconomy.quantity('grenade:' + selectedGrenadeKind),
    Math.max(0, 2 - lifeGrenadesUsed)
  );
};
const fireTacticalHud = fire;
fire = function () {
  if (slot !== 8) return fireTacticalHud();
  if (specialCooldownRemaining() || (selectedSpecialKind === 'lx10' && rocketReloadRemaining())) return;
  if (selectedSpecialKind === 'lx10' && rocketNeedsReload()) return;
  if (
    !player ||
    player.dead ||
    isLocalPlayerSprinting() ||
    cool > 0 ||
    reload > 0 ||
    !selectedSpecialAmmo ||
    supplyBusy ||
    !specialKindRemaining(selectedSpecialKind, specialUsageByKind) ||
    heavyAction ||
    isMinePlacementActive()
  )
    return;
  if (isMine(selectedSpecialKind)) {
    const target = mineGhostTarget();
    if (!target) {
      specialActionNotice('placement');
      setSpecialCooldown(0.18);
      return;
    }
    minePlacementAction = {
      target,
      owner: player,
      life: player.spawn,
      kind: selectedSpecialKind,
      at: performance.now(),
      epoch: lifeSupplyEpoch,
      online: netActive,
      round: netActive ? serverRound : null,
      started: false,
      done: false,
      placed: false
    };
    aim = false;
    setSpecialCooldown(0.36);
    if (netActive && !supportsSpecialActions) send({ ...inputPacket(false), minePrep149: true });
    tickMinePlacement(performance.now());
    return;
  }
  if (selectedSpecialKind === 'lx80') {
    if (mortarRoofBlocked(player, (x, y, z) => get(Math.floor(x), Math.floor(y), Math.floor(z)))) {
      setSpecialCooldown(0.35);
      specialActionNotice('roof');
      return;
    }
    heavyAction = {
      owner: player,
      life: player.spawn,
      at: performance.now(),
      phase: 'ready',
      pitch: player.pitch
    };
    if (netActive) send(inputPacket(false));
    return;
  }
  useSpecialEquipment();
};
