// Мережева синхронізація снарядів.

'use strict';

const projectileSyncStats = {
  snapshots: 0,
  matched: 0,
  smoothed: 0,
  blocked: 0,
  duplicateEvents: 0,
  roundResets: 0
};
function validNetworkProjectile(g) {
  if (!g || typeof g !== 'object' || typeof g.kind !== 'string' ||
      !(Object.hasOwn(grenadeTypes, g.kind) || isMine(g.kind) || isLauncher(g.kind))) return false;
  if (![g.x, g.y, g.z].every(v => Number.isFinite(v) && Math.abs(v) <= 100000) ||
      !Number.isFinite(g.life) || g.life <= 0 || g.life > 60.001) return false;
  // Нерухомі міни від старих хостів можуть не мати швидкості; летючі снаряди — ні.
  for (const k of ['vx', 'vy', 'vz'])
    if (!(isMine(g.kind) && g[k] == null) && (!Number.isFinite(g[k]) || Math.abs(g[k]) > 200))
      return false;
  // Пошкоджений накопичувач не повинен запускати необмежений цикл фіксованих кроків.
  if (g.acc1101 != null && (!Number.isFinite(g.acc1101) || g.acc1101 < 0 || g.acc1101 > 0.25))
    return false;
  for (const k of ['spinX149', 'spinY149', 'spinZ149', 'wx149', 'wy149', 'wz149', 'arm', 'chainDelay147'])
    if (g[k] != null && (!Number.isFinite(g[k]) || Math.abs(g[k]) > 100000)) return false;
  return true;
}
function projectileActionKey(g) {
  const id = isMine(g.kind) || isLauncher(g.kind) ? g.specialActionId266 : g.throwId258;
  return Number.isSafeInteger(id) && g.source != null ? JSON.stringify([String(g.source), g.kind, id]) : null;
}
function predictedThrowMatches(p, g) {
  if (String(p.source) !== String(g.source) || p.kind !== g.kind) return false;
  if (p.localSpecialId266)
    return Number.isSafeInteger(g.specialActionId266)
      ? g.specialActionId266 === p.localSpecialId266
      : !p.projectilePreviewOnly && Number.isInteger(g.netId1174) && !p.knownIds258?.has(g.netId1174);
  return (
    !p.pendingPayment130 &&
    !!p.localThrowId258 &&
    (Number.isSafeInteger(g.throwId258)
      ? g.throwId258 === p.localThrowId258
      : Number.isInteger(g.netId1174) && !p.knownIds258?.has(g.netId1174))
  );
}
function addNetworkProjectile(g) {
  if (!validNetworkProjectile(g)) return false;
  const actionKey = projectileActionKey(g);
  if (
    grenadesVisual.some(
      (q) =>
        (Number.isInteger(g.netId1174) && q.netId1174 === g.netId1174) ||
        (actionKey && projectileActionKey(q) === actionKey)
    )
  ) {
    projectileSyncStats.duplicateEvents++;
    return false;
  }
  const index = grenadesVisual.findIndex((p) => predictedThrowMatches(p, g));
  if (index >= 0) {
    const prior = grenadesVisual[index],
      next = { ...g },
      offset = [prior.x - g.x, prior.y - g.y, prior.z - g.z];
    if (safeProjectileOffset(next, offset, (x, y, z) => get(Math.floor(x), Math.floor(y), Math.floor(z))))
      next.visualProjectile = offset;
    grenadesVisual[index] = next;
    return true;
  }
  if (grenadesVisual.length >= 160) return false;
  grenadesVisual.push({ ...g });
  return true;
}
function safeProjectileOffset(g, offset, solid) {
  if (typeof solid !== 'function' || !offset.every(Number.isFinite)) return false;
  const distance = Math.hypot(...offset);
  if (distance >= (isLauncher(g.kind) ? 4.0 : 1.8)) return false;
  if (distance < 0.002) return true;
  const n = Math.ceil(distance / 0.13),
    radius = isLauncher(g.kind) ? 0.08 : 0.16;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    if (
      grenadeSphereIntersectsTerrain(
        g.x + offset[0] * t,
        g.y + offset[1] * t,
        g.z + offset[2] * t,
        solid,
        radius
      )
    )
      return false;
  }
  return true;
}
function projectileLead(m, now = performance.now()) {
  if (!Number.isFinite(m.serverTime)) return 0;
  const transit = Math.max(0, Math.min(100, (movementPrediction.RTT || 0) * 0.5));
  const late = Number.isFinite(clockOffset)
    ? Math.max(0, Math.min(70, now - (m.serverTime * 1000 + clockOffset)))
    : 0;
  return Math.min(0.12, (transit + late) / 1000);
}
function advanceNetworkProjectile(g, dt, solid, contact = null) {
  if (g.visualStopped266) return false;
  if (stepGrenade(g, dt, solid, [], !supportsUpdatedPhysics, contact) || g.life <= 0) {
    g.life = 0.001;
    g.visualStopped266 = true;
  }
  return false;
}
function reconcileProjectiles(current, incoming, reset = false, solid = null, lead = 0) {
  const pending = reset
    ? []
    : current.filter(
        (p) =>
          (p.localThrowId258 || p.localSpecialId266) && p.life > 0 && performance.now() < p.predictUntil258
      );
  const matched = new Set();
  const old = new Map();
  if (!reset)
    for (const g of current)
      if (Number.isInteger(g.netId1174) && !old.has(g.netId1174)) old.set(g.netId1174, g);
  const result = [],
    seen = new Set(),
    actions = new Set();
  for (const g of incoming) {
    if (!validNetworkProjectile(g)) continue;
    const actionKey = projectileActionKey(g);
    if (actionKey) {
      if (actions.has(actionKey)) continue;
      actions.add(actionKey);
    }
    const identified = Number.isInteger(g.netId1174);
    if (identified) {
      if (seen.has(g.netId1174)) continue;
      seen.add(g.netId1174);
    }
    let prior = old.get(g.netId1174);
    let prediction;
    // Без локальних прогнозів не створюємо callback для кожного знімка.
    for (const p of pending) {
      if (!matched.has(p) && predictedThrowMatches(p, g)) { prediction = p; break; }
    }
    if (prediction) {
      matched.add(prediction);
      prior = prior || prediction;
    }
    const next = { ...g };
    if (lead > 0 && (!isMine(next.kind) || next.falling29)) advanceNetworkProjectile(next, lead, solid);
    if (prior?.lastBounceAudio136) next.lastBounceAudio136 = prior.lastBounceAudio136;
    if (prior && prior.kind === g.kind && (!isMine(g.kind) || g.falling29 || prior.falling29)) {
      projectileSyncStats.matched++;
      const offset = [prior.x - next.x, prior.y - next.y, prior.z - next.z].map(
        (v, i) => v + (prior.visualProjectile?.[i] || 0)
      );
      if (safeProjectileOffset(next, offset, solid)) {
        if (Math.hypot(...offset) > 0.002) {
          next.visualProjectile = offset;
          projectileSyncStats.smoothed++;
        }
      } else projectileSyncStats.blocked++;
      if (!isLauncher(g.kind) && !isMine(g.kind)) {
        next.spinCorrection266 = ['spinX149', 'spinY149', 'spinZ149'].map((key, i) => {
          const d = (prior[key] || 0) + (prior.spinCorrection266?.[i] || 0) - (next[key] || 0);
          return Math.atan2(Math.sin(d), Math.cos(d));
        });
      }
    }
    result.push(next);
    if (result.length >= 160) break;
  }
  for (const p of pending) if (!matched.has(p) && result.length < 160) result.push(p);
  return result;
}
function decayProjectileOffset(g, dt, solid) {
  const k = Math.exp(-Math.max(0, dt) * 12);
  // Корекція належить цьому снаряду; не створюємо масив у кожному кадрі.
  const spin = g.spinCorrection266;
  if (spin) for (let i = 0; i < spin.length; i++) spin[i] *= k;
  const o = g.visualProjectile;
  if (!o) return;
  for (let i = 0; i < 3; i++) o[i] *= k;
  if (Math.hypot(...o) < 0.002 || !safeProjectileOffset(g, o, solid)) delete g.visualProjectile;
}
const projectileEvents = new Set();
const projectileEvent = netEvent;
netEvent = function (e) {
  if (e.type === 'round') {
    projectileEvents.clear();
    clearFlight();
    flightPlayed.clear();
  }
  let key = null;
  if (e.type === 'grenade102') {
    if (!validNetworkProjectile(e.g)) return;
    if (Number.isInteger(e.g.netId1174)) key = JSON.stringify([e.type, e.g.netId1174]);
  } else if (['blast102', 'flashDetonation136', 'flash147'].includes(e.type) && Number.isInteger(e.netId1174))
    key = JSON.stringify([e.type, e.netId1174, e.target ?? null]);
  else if (e.type === 'special165' && Number.isSafeInteger(e.actionId266))
    key = JSON.stringify([e.type, e.source, e.spawn, e.actionId266]);
  if (key) {
    if (projectileEvents.has(key)) return;
    projectileEvents.add(key);
    if (projectileEvents.size > 512) projectileEvents.delete(projectileEvents.values().next().value);
  }
  if (['blast102', 'flashDetonation136'].includes(e.type) && Number.isInteger(e.netId1174)) {
    grenadesVisual = grenadesVisual.filter((g) => g.netId1174 !== e.netId1174);
    stopBlastFlight(e);
  }
  // Вставкою керує обробник бойової події; додавання тут дублювало кожен кидок.
  return projectileEvent(e);
};
const netFinal = handleNet;
handleNet = function (m) {
  const sync = m.type === 'joined' || (m.type === 'state' && netActive);
  const before = sync && grenadesVisual.length ? grenadesVisual.slice() : [],
    roundBefore = serverRound;
  if (m.type === 'joined') {
    projectileEvents.clear();
    clearFlight();
    flightPlayed.clear();
  }
  const result = netFinal(m);
  if (sync && netActive && Array.isArray(m.grenades102)) {
    const reset =
      m.type === 'joined' || roundBefore !== serverRound || m.events?.some((e) => e.type === 'round');
    if (m.type === 'joined') for (const k of Object.keys(projectileSyncStats)) projectileSyncStats[k] = 0;
    else if (reset) projectileSyncStats.roundResets++;
    projectileSyncStats.snapshots++;
    // Без старих або нових снарядів результат завжди порожній. Не створюємо
    // Map/Set, фільтри та прогноз польоту кожні 33–50 мс у звичайній перестрілці.
    if (before.length === 0 && m.grenades102.length === 0) {
      grenadesVisual = [];
      return result;
    }
    const solid = (x, y, z) => get(Math.floor(x), Math.floor(y), Math.floor(z));
    grenadesVisual = reconcileProjectiles(
      before,
      m.grenades102.filter(
        (g) =>
          validNetworkProjectile(g) &&
          !projectileEvents.has(JSON.stringify(['blast102', g.netId1174, null])) &&
          !projectileEvents.has(JSON.stringify(['flashDetonation136', g.netId1174, null]))
      ),
      reset,
      solid,
      reset ? 0 : projectileLead(m)
    );
  }
  return result;
};

function clearInput() {
  keys = {};
  mouse = [false, false];
  heldTeamDeployment = false;
  reloadRequested = false;
  if (netActive && player) sendIdle();
}
window.addEventListener('blur', clearInput);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) clearInput();
});
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement !== canvas && !isMovementInputFocused()) clearInput();
});
