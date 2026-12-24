// Спільне виконання спеціального предмета, витрата запасу та мережеве підтвердження.
'use strict';

async function useSpecialEquipment(mineAction = null) {
  const kind = selectedSpecialKind,
    actor = player,
    life = actor.spawn,
    epoch = lifeSupplyEpoch;
  const launchActor = {
    ...actor,
    pitch: kind === 'lx80' && heavyAction ? heavyAction.pitch : actor.pitch
  };
  const online = netActive,
    confirmed = online && supportsSpecialActions,
    directLaunch = confirmed && shopEconomy.hasReservedBattleStock() && (kind === 'lx10' || kind === 'lx60');
  const a = {
    id: ++specialActionSerial,
    owner: actor,
    life,
    kind,
    round: online ? serverRound : null,
    committed: false
  };
  const stillValid = () =>
    actor === player &&
    !actor.dead &&
    actor.spawn === life &&
    epoch === lifeSupplyEpoch &&
    state === 'play' &&
    slot === 8 &&
    selectedSpecialKind === kind &&
    netActive === online &&
    (!online || serverRound === a.round);
  const packet = () => ({
    ...inputPacket(false),
    yaw: launchActor.yaw,
    pitch: launchActor.pitch,
    slot: 8,
    fire: false,
    tap: false,
    run: false
  });
  const solid = (x, y, z) => get(Math.floor(x), Math.floor(y), Math.floor(z));
  const localProjectile = specialProjectile(launchActor, kind, solid);
  if (isMine(kind) && !localProjectile) {
    setSpecialCooldown(0.18);
    specialActionNotice('placement');
    return false;
  }
  if (kind === 'lx80' && !localProjectile) {
    setSpecialCooldown(0.25);
    specialActionNotice(mortarRoofBlocked(launchActor, solid) ? 'roof' : 'placement');
    return false;
  }
  const g = confirmed ? null : localProjectile;
  if (mineAction && confirmed && localProjectile) {
    mineAction.preview = { ...localProjectile, arm: 1 };
    mineAction.knownIds = new Set(
      grenadesVisual.filter((q) => q.source === myId && q.kind === kind).map((q) => q.netId1174)
    );
  }
  if (!confirmed && !g) {
    setSpecialCooldown(0.25);
    specialActionNotice('placement');
    return false;
  }
  supplyBusy = true;
  specialAction = a;
  setSpecialCooldown(heavyTypes[kind]?.cool || 0.55);
  let launchVisual = localProjectile,
    visual = null,
    accepted = false;
  try {
    if ((kind === 'lx10' || kind === 'lx60') && localProjectile && (confirmed || !online)) {
      if (!online) {
        visual = { ...localProjectile, team: actor.team, ownerTacticalHud: actor, projectilePreviewOnly: true };
        grenadesVisual.push(visual);
      }
      a.presented266 = true;
      heavyShotAt = performance.now();
      actor.heavyShot71 = { at: heavyShotAt, life, kind, actionId: a.id };
      sound('rocket1101', 0.96, kind);
    }
    if (confirmed && !directLaunch) {
      let ready = await awaitSpecialAction(a, 'specialActionReady', {
        ...packet(),
        specialPrepare: true,
        specialActionId: a.id,
        ...(mineAction ? { minePrep149: true } : {})
      });
      for (
        let retry = 0;
        kind === 'lx80' && ready?.reason === 'stance' && retry < 5 && stillValid();
        retry++
      ) {
        await new Promise((resolve) => setTimeout(resolve, 100));
        if (!stillValid()) return false;
        ready = await awaitSpecialAction(a, 'specialActionReady', {
          ...packet(),
          specialPrepare: true,
          specialActionId: a.id
        });
      }
      if (!ready?.ok) {
        specialActionNotice(ready?.reason || 'timeout');
        return false;
      }
      if (ready.projectile && ready.projectile.kind === kind && validNetworkProjectile(ready.projectile)) {
        launchVisual = ready.projectile;
        if (mineAction) {
          mineAction.preview = { ...ready.projectile, arm: 1 };
          mineAction.knownIds ??= new Set(
            grenadesVisual.filter((q) => q.source === myId && q.kind === kind).map((q) => q.netId1174)
          );
        }
      }
    }
    if (!stillValid()) return false;
    if (mineAction && !confirmed && !mineTargetStillValid(actor, localProjectile, solid)) {
      specialActionNotice('placement');
      return false;
    }
    if (
      kind === 'lx80' &&
      mortarRoofBlocked(
        { ...actor, pitch: launchActor.pitch, yaw: launchActor.yaw },
        solid,
        localProjectile
      )
    ) {
      specialActionNotice('roof');
      return false;
    }
    // Офіційні та локальні бої використовують підтверджений резерв.
    // Лише приватний хост поки зберігає попередній облік.
    const receipt = shopEconomy.hasReservedBattleStock() ? true : await shopEconomy.consume('special:' + kind);
    if (!receipt) {
      specialActionNotice('inventory');
      return false;
    }
    if (mineAction && !confirmed) {
      const left = minePreparationMs - (performance.now() - mineAction.at);
      if (left > 0) await new Promise((resolve) => setTimeout(resolve, left));
    }
    if (!stillValid()) return false;
    if (
      kind === 'lx80' &&
      mortarRoofBlocked(
        { ...actor, pitch: launchActor.pitch, yaw: launchActor.yaw },
        solid,
        localProjectile
      )
    ) {
      specialActionNotice('roof');
      return false;
    }
    if (online) {
      const m = {
        ...packet(),
        equipmentSpecial207: true,
        equipmentPaid207: true,
        ...(directLaunch ? { specialPrepare: true } : {}),
        equipmentReceipt158: typeof receipt === 'string' ? receipt : null
      };
      if (confirmed) {
        a.committed = true;

        if (visual) {
          delete visual.projectilePreviewOnly;
          visual.predictUntil258 = performance.now() + 2200;
          setSpecialCooldown(heavyTypes[kind]?.cool || 0.55);
          if (selectedSpecialAmmo <= 1)
            heavyEnd = {
              actor,
              life,
              kind,
              until: Math.max(performance.now() + 100, heavyShotAt + toolMotion.heavy(0, kind).duration)
            };
        } else if (isLauncher(kind) && !a.presented266) {
          a.presented266 = true;
          heavyShotAt = performance.now();
          actor.heavyShot71 = { at: heavyShotAt, life, kind, actionId: a.id };
          sound('rocket1101', 0.96, kind);
          setSpecialCooldown(heavyTypes[kind]?.cool || 0.55);
          if (selectedSpecialAmmo <= 1)
            heavyEnd = { actor, life, kind, until: heavyShotAt + toolMotion.heavy(0, kind).duration };
        }
        if (isLauncher(kind) && selectedSpecialAmmo <= 1 && a.presented266)
          heavyEnd = {
            actor,
            life,
            kind,
            until: Math.max(performance.now() + 100, heavyShotAt + toolMotion.heavy(0, kind).duration)
          };
        const result = await awaitSpecialAction(a, 'specialActionResult', { ...m, specialActionId: a.id });
        if (!result?.ok) {
          specialActionNotice(result?.reason || (result ? 'equipment' : 'timeout'));
          return false;
        }
        accepted = true;
        if (!stillValid()) return false;
      } else {
        recordCombatSupply(kind);
        send(m);
      }
    } else {
      // Після перевірок стійки/поверхні/затримки підготовки: без await БД.
      recordCombatSupply(kind);
      actor.safeUntil = 0;
      if (visual) {
        delete visual.projectilePreviewOnly;
        delete visual.visualStopped266;
        accepted = true;
        setSpecialCooldown(heavyTypes[kind]?.cool || 0.55);
        if (!selectedSpecialAmmo)
          heavyEnd = {
            actor,
            life,
            kind,
            until: Math.max(performance.now() + 100, heavyShotAt + toolMotion.heavy(0, kind).duration)
          };
      } else {
        g.team = actor.team;
        grenadesVisual.push(g);
        sound(isMine(kind) ? 'mine156' : 'rocket1101', 0.96, kind);
      }
    }
    if (!a.presented266) heavyShotAt = performance.now();
    if (isLauncher(kind) && !a.presented266) {
      actor.heavyShot71 = { at: heavyShotAt, life, kind };
      setSpecialCooldown(heavyTypes[kind].cool, actor);
      if (!selectedSpecialAmmo)
        heavyEnd = { actor, life, kind, until: heavyShotAt + toolMotion.heavy(0, kind).duration };
    }
    setSpecialCooldown(heavyTypes[kind]?.cool || 0.55, actor);
    if (kind === 'lx10') rocketShot(actor);
    return true;
  } finally {
    if (visual && !accepted) {
      grenadesVisual = grenadesVisual.filter((q) => q !== visual);
      if (actor.heavyShot71?.actionId === a.id) {
        actor.heavyShot71 = null;
        if (heavyEnd?.actor === actor && heavyEnd.kind === kind) heavyEnd = null;
      }
    }
    if (confirmed && !a.committed && stillValid())
      send({ ...packet(), specialCancel: true, specialActionId: a.id });
    if (specialAction === a) specialAction = null;
    supplyBusy = false;
    if (actor === player && slot === 8 && !selectedSpecialAmmo && !mineAction && !heavyEnd) equip(1);
  }
}
const equipBeforeMinePlacement = equip;
equip = function (n, ...args) {
  if (specialAction || isMinePlacementActive()) return;
  return equipBeforeMinePlacement(n, ...args);
};
const inputBeforeMinePlacement = inputPacket;
inputPacket = function (idle = false) {
  const m = inputBeforeMinePlacement(idle);
  if (specialAction || isMinePlacementActive()) {
    if (!isMinePlacementActive() || mineMotionActive()) m.run = false;
    m.fire = false;
    m.tap = false;
    m.alt = false;
    m.reload = false;
  }
  return m;
};
document.addEventListener(
  'mousedown',
  (e) => {
    if (
      e.button === 0 &&
      slot === 8 &&
      netActive &&
      isCombatInputFocused()
    )
      fire();
  },
  true
);
const respTacticalHud = respawn;
respawn = function () {
  flashUntil = 0;
  if (player) {
    player.specialCooldownUntil236 = 0;
    player.rocketReloadUntil231 = 0;
    player.rocketUnloaded285 = false;
    player.rocketSound285 = false;
  }
  return respTacticalHud();
};
