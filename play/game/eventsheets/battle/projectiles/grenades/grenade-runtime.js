// Підготовка та підтвердження використання гранат, оновлення і відображення снарядів.
'use strict';

let grenadeThrowSerial = 0;
function grenadeActionValid(action) {
  return !!(
    action &&
    action.owner === player &&
    !player.dead &&
    action.spawn === player.spawn &&
    action.epoch === lifeSupplyEpoch &&
    state === 'play' &&
    action.online130 === netActive &&
    (!netActive || action.round === serverRound)
  );
}
function discardGrenade(action) {
  const g = action?.visualGrenade130;
  if (g) {
    g.life = 0;
    grenadesVisual = grenadesVisual.filter((q) => q !== g);
    action.visualGrenade130 = null;
  }
}
function grenadeFailureNotice(reason) {
  const messages = {
    busy: ['Зачекайте: попередня дія ще триває', 'Previous equipment action still pending'],
    cooldown: ['Зачекайте перед наступним кидком', 'Wait before the next throw'],
    limit: ['Ліміт гранат за життя вичерпано', 'Grenade limit for this life reached'],
    stock: ['Гранат немає в запасі', 'No grenades in stock'],
    sync: ['Запас гранат ще синхронізується', 'Grenade stock is synchronizing'],
    server: ['Сервер не підтвердив витрату гранати', 'Server did not confirm grenade consumption'],
    inactive: ['Кидок скасовано', 'Throw cancelled']
  };
  notice((messages[reason] || messages.server)[gameLanguage === 'uk' ? 0 : 1], 1.8);
}
function grenadeFailureReason() {
  if (!player || player.dead) return 'inactive';
  if (supplyBusy || ((netActive || studioRangeSession) && !shopEconomy.hasReservedBattleStock() && shopEconomy.spending)) return 'busy';
  if (performance.now() - grenadeLast < 900) return 'cooldown';
  if (lifeGrenadesUsed >= 2) return 'limit';
  if (!shopEconomy.hasReservedBattleStock() && !shopEconomy.equipmentReady && (netActive || studioRangeSession)) return 'sync';
  if (shopEconomy.quantity('grenade:' + selectedGrenadeKind) <= 0 || ownedEquipmentState.grenades <= 0) return 'stock';
  return null;
}
async function prepareGrenadePayment(action) {
  if (action.payment) return;
  const reason = grenadeFailureReason();
  if (reason) {
    action.payment = 'denied';
    grenadeFailureNotice(reason);
    return;
  }
  const epoch = lifeSupplyEpoch,
    kind = selectedGrenadeKind;
  action.payment = 'pending';
  action.kind = kind;
  action.epoch = epoch;
  action.round = netActive ? serverRound : null;
  action.online130 = netActive;
  if (shopEconomy.hasReservedBattleStock()) {
    // Немає запиту до БД при підготовці чи кидку з серверного резерву.
    // Скасування до відпускання не витрачає запаси.
    action.payment = 'paid';
    action.equipmentReceipt158 = null;
    if (action.released) commitGrenade(action);
    return;
  }
  supplyBusy = true;
  try {
    const ok = await shopEconomy.consume('grenade:' + kind);
    if (!ok) {
      action.payment = 'denied';
      discardGrenade(action);
      grenadeFailureNotice(
        !shopEconomy.equipmentReady ? 'sync' : shopEconomy.quantity('grenade:' + kind) <= 0 ? 'stock' : 'server'
      );
      return;
    }

    if (!grenadeActionValid(action) || (!action.released && throwAction !== action)) {
      action.payment = 'denied';
      discardGrenade(action);
      syncCombatSupplies();
      return;
    }
    recordCombatSupply();
    action.payment = 'paid';
    action.equipmentReceipt158 = typeof ok === 'string' ? ok : null;
    if (action.released) commitGrenade(action);
  } catch {
    action.payment = 'denied';
    discardGrenade(action);
    grenadeFailureNotice(
      !shopEconomy.equipmentReady ? 'sync' : shopEconomy.quantity('grenade:' + kind) <= 0 ? 'stock' : 'server'
    );
  } finally {
    supplyBusy = false;
  }
}
function commitGrenade(action) {
  if (action.committed130 || action.payment !== 'paid' || !grenadeActionValid(action)) return false;
  const g = action.visualGrenade130;
  if (!g) return false;
  action.committed130 = true;
  player.safeUntil = 0;
  delete g.pendingPayment130;
  if (!netActive) {
    if (g.life <= 0) {
      g.life = 0.001;
      if (!grenadesVisual.includes(g)) grenadesVisual.push(g);
    }
  } else {
    g.predictUntil258 = performance.now() + (netServer?.official && !shopEconomy.hasReservedBattleStock() ? 6500 : 2200);
    if (shopEconomy.hasReservedBattleStock()) ownedEquipmentState.grenades = Math.max(0, ownedEquipmentState.grenades - 1);
    if (g.pendingRelease266) {
      const solid = (x, y, z) => get(Math.floor(x), Math.floor(y), Math.floor(z));
      Object.assign(
        g,
        makeGrenade(
          { ...player, yaw: action.releaseYaw, pitch: action.releasePitch },
          action.kind,
          solid,
          !supportsUpdatedPhysics,
          supportsExtendedGrenades
        )
      );
      delete g.pendingRelease266;
    }
    send({
      ...inputPacket(false),
      yaw: action.releaseYaw,
      pitch: action.releasePitch,
      grenade: true,
      equipmentPaid207: true,
      equipmentReceipt158: action.equipmentReceipt158,
      throwId258: g.localThrowId258
    });
  }
  return true;
}
function throwGrenade(action) {
  if (
    !grenadeActionValid(action) ||
    !['pending', 'paid'].includes(action.payment) ||
    action.visualGrenade130
  )
    return false;
  const actor = player,
    kind = action.kind,
    solid = (x, y, z) => get(Math.floor(x), Math.floor(y), Math.floor(z));
  grenadeLast = performance.now();
  action.releaseYaw = actor.yaw;
  action.releasePitch = actor.pitch;
  const g = makeGrenade(
    actor,
    kind,
    solid,
    netActive && !supportsUpdatedPhysics,
    !netActive || supportsExtendedGrenades
  );
  g.team = actor.team;
  g.ownerTacticalHud = actor;
  g.pendingPayment130 = action.payment !== 'paid';
  if (netActive) {
    g.source = myId;
    g.localThrowId258 = ++grenadeThrowSerial;
    g.predictUntil258 = performance.now() + 30000;
    g.knownIds258 = new Set(grenadesVisual.map((q) => q.netId1174).filter(Number.isInteger));
  }
  action.visualGrenade130 = g;
  if (netActive) g.pendingRelease266 = true;
  else grenadesVisual.push(g);
  if (action.payment === 'paid') commitGrenade(action);
  return true;
}

const updateBase = update;
update = function (dt) {
  let priorPlayer = player;
  updateBase(dt);
  if (!player || player !== priorPlayer || state === 'end') return;
  let solid = (x, y, z) => get(Math.floor(x), Math.floor(y), Math.floor(z));
  for (let g of grenadesVisual) {
    const contact = !isLauncher(g.kind) && !isMine(g.kind) && !g.rest153 ? {} : null;
    if (
      (netActive || g.projectilePreviewOnly
        ? advanceNetworkProjectile(g, dt, solid, contact)
        : stepGrenade(g, dt, solid, g.pendingPayment130 ? [] : [player, ...bots], false, contact)) &&
      !netActive &&
      !g.pendingPayment130 &&
      !g.projectilePreviewOnly
    ) {
      const source = g.ownerTacticalHud || player;
      if (g.kind === 'gx02') {
        showFlashEffect(g, solid);
        continue;
      }
      scheduleMineChain(g, grenadesVisual, solid);
      blastFX(g);
      if (modeIndex !== TRAINING_MODE_ID)
        for (let b of [player, ...bots]) {
          if (b.dead || (b !== source && b.team === (g.team ?? source.team))) continue;
          let damage = blastVisible(g, b, solid);
          if (damage && shieldLeft(b) <= 0) {
            hitContext = { gun: 'blast', special: g.kind, x: g.x, y: g.y, z: g.z };
            try {
              if (b === player) {
                hurt(b, damage, source === b ? null : source);
              } else {
                let absorb = Math.min(b.armor || 0, damage * 0.55);
                b.armor = Math.max(0, (b.armor || 0) - absorb);
                hurt(b, damage - absorb, source === b ? null : source);
              }
            } finally {
              hitContext = null;
            }
          }
        }
      if (modeIndex !== TRAINING_MODE_ID) {
        for (let { x, y, z, t, damage } of blastBlocks(g, N, H, get, canDamageTerrainAt, (x,y,z) => locallyPlacedBlocks.has(idx(x,y,z)))) {
          if (!get(x, y, z)) continue;
          const k = idx(x, y, z),
            total = (voxelDamage.get(k) || 0) + damage;
          if (total < blockHP(t)) {
            voxelDamage.set(k, total);
            continue;
          }
          set(x, y, z, 0);
          dirty = true;
          blastDebris(x, y, z, t, [g.x, g.y, g.z]);
        }
      }
    }
    if (contact?.speed) playGrenadeBounceSound(g, contact);
    if (netActive && (g.visualProjectile || g.spinCorrection266)) decayProjectileOffset(g, dt, solid);
  }
  grenadesVisual = grenadesVisual.filter(
    (g) =>
      g.life > 0 &&
      (!(g.localThrowId258 || g.localSpecialId266) || (netActive && performance.now() < g.predictUntil258))
  );
};
function grenadeAxes(g) {
  const t = Math.max(0, 2.4 - g.life),
    x = (g.spinX149 ?? t * 7.4) + (g.spinCorrection266?.[0] || 0),
    y = (g.spinY149 ?? t * 3.1) + (g.spinCorrection266?.[1] || 0),
    z = (g.spinZ149 ?? t * 4.8) + (g.spinCorrection266?.[2] || 0);
  const cx = Math.cos(x),
    sx = Math.sin(x),
    cy = Math.cos(y),
    sy = Math.sin(y),
    cz = Math.cos(z),
    sz = Math.sin(z);
  return [
    [cy * cz, cy * sz, -sy],
    [sx * sy * cz - cx * sz, sx * sy * sz + cx * cz, sx * cy],
    [cx * sy * cz + sx * sz, cx * sy * sz - sx * cz, cx * cy]
  ];
}
const uploadBase = upload;
upload = function (m) {
  const preview = m === dynamic && typeof mineRenderPreview === 'function' ? mineRenderPreview() : null;
  if (m === dynamic && state !== 'menu')
    for (let g of preview ? [...grenadesVisual, preview] : grenadesVisual) {
      if (!g.life || g.visualStopped266) continue;
      const visualEye =
          (typeof battleEye !== 'undefined' && battleEye) ||
          (player && [player.x, player.y + 1.5, player.z]),
        launcher = isLauncher(g.kind);
      if (visualEye) {
        const delta = vsub([g.x, g.y, g.z], visualEye),
          distance = Math.hypot(...delta),
          view = typeof getRenderViewDistance === 'function' ? getRenderViewDistance() : Number(cfg.viewDistance) || 68,
          range =
            launcher && typeof worldFXRange === 'function' ? worldFXRange() : Math.max(48, view) + 12;
        if (
          distance > range ||
          (launcher &&
            distance > view + 10 &&
            ray(...visualEye, ...vmul(delta, 1 / distance), distance).t < distance - 0.15)
        )
          continue;
      }
      const mesh = isLauncher(g.kind)
        ? projectileArt(g.kind)
        : isMine(g.kind)
          ? specialMesh(g.kind)
          : grenadeModel(g.kind);
      const a = isLauncher(g.kind) ? Math.atan2(g.vx, -g.vz) : Math.atan2(g.vx || 0, -(g.vz || 1)),
        pitch = isLauncher(g.kind) ? Math.atan2(g.vy, Math.hypot(g.vx, g.vz)) : 0,
        f = [Math.sin(a) * Math.cos(pitch), Math.sin(pitch), -Math.cos(a) * Math.cos(pitch)],
        up = [-Math.sin(a) * Math.sin(pitch), Math.cos(pitch), Math.cos(a) * Math.sin(pitch)],
        side = [Math.cos(a), 0, Math.sin(a)],
        A = isLauncher(g.kind)
          ? [
              f,
              vadd(vmul(up, Math.cos(g.spinX149 || 0)), vmul(side, Math.sin(g.spinX149 || 0))),
              vadd(vmul(side, Math.cos(g.spinX149 || 0)), vmul(up, -Math.sin(g.spinX149 || 0)))
            ]
          : isMine(g.kind)
            ? [f, up, side]
            : grenadeAxes(g),
        scale = isLauncher(g.kind) ? 0.25 : isMine(g.kind) ? MINE_MODEL_SCALE : 0.32;
      for (const q of mesh) {
        const v = [(q.x + q.w / 2) * scale, (q.y + q.h / 2) * scale, (q.z + q.d / 2) * scale];
        emitMeshPrimitives(
          m.data,
          [g.x, g.y, g.z].map(
            (x, i) => x + (g.visualProjectile?.[i] || 0) + A[0][i] * v[0] + A[1][i] * v[1] + A[2][i] * v[2]
          ),
          A,
          [q.w * scale, q.h * scale, q.d * scale],
          isMine(g.kind) && q.c[0] > 0.8 && q.c[1] < 0.3
            ? g.arm > 0
              ? [0.9, 0.65, 0.16]
              : [0.38, 0.82, 0.28]
            : q.c,
          q.shape
        );
      }
      if (isLauncher(g.kind) && cfg.effects !== false && !g.projectilePreviewOnly) {
        const center = [g.x, g.y, g.z].map((v, i) => v + (g.visualProjectile?.[i] || 0));
        launcherExhaust(
          g.kind,
          A,
          center,
          scale,
          (...args) => emitMeshPrimitives(m.data, ...args),
          performance.now()
        );
        if (typeof launcherTrail === 'function') launcherTrail(g, center, f);
      }
    }
  return uploadBase(m);
};
