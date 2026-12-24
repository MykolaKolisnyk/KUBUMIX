// Події смерті, спостерігання, відродження та обробники вводу.
'use strict';

const DEATH_CAMERA_SWITCH_MS = 950,
  DEATH_PANEL_MS = 950,
  DEATH_FADE_END_MS = 1950,
  DEATH_PRESENTATION_MS = 3050;
let watch = null,
  deathAt = 0;
let lastKillerInfo = null,
  deathReady = false,
  deathOwner = null,
  spawnRequested = false,
  grenadesVisual = [],
  grenadeLast = -Infinity;
const deadPanel = nodeEquipmentCatalog('div', undefined, 'deadpanel');
deadPanel.hidden = true;
$('hud').append(deadPanel);
const grenadeHud = nodeEquipmentCatalog('div', undefined, 'grenadehud');
$('hud').append(grenadeHud);
function resetDeath(clearGrenades = true) {
  watchDuelDamage.clear();
  grenadeLast = -Infinity;
  spectatorCombatModels = null;
  watch = null;
  deathAt = 0;
  lastKillerInfo = null;
  deathReady = false;
  deathOwner = null;
  spawnRequested = false;
  deadPanel.hidden = true;
  if (clearGrenades) grenadesVisual = [];
}

// Реальна втрата здоров'я від кожного супротивника за поточне життя.
const watchDuelDamage = new Map();
function recordWatchDamage(opponent, ours, damage) {
  if (opponent == null || !Number.isFinite(damage) || damage <= 0) return;
  const key = String(opponent),
    row = watchDuelDamage.get(key) || { dealt: 0, taken: 0 };
  row[ours ? 'dealt' : 'taken'] += damage;
  watchDuelDamage.set(key, row);
  if (watchDuelDamage.size > 256) watchDuelDamage.delete(watchDuelDamage.keys().next().value);
}
const rivalries = new Map();
function rivalKey(a) {
  return a?.id != null ? 'id:' + String(a.id) : a?.name ? 'name:' + String(a.name) : null;
}
function rivalry(a) {
  const k = rivalKey(a);
  return (k && rivalries.get(k)) || { ours: 0, theirs: 0 };
}
function recordRival(a, ours) {
  const k = rivalKey(a);
  if (!k) return;
  const score = rivalries.get(k) || { ours: 0, theirs: 0 };
  score[ours ? 'ours' : 'theirs']++;
  rivalries.set(k, score);
}
registerDamageLayer(
  'death-and-respawn',
  (hurtBase) =>
    function (e, d, a) {
      let was = e === player && !e.dead,
        live = !e.dead,
        before = e.hp;
      let result = hurtBase(e, d, a);
      if (!netActive && live && a && a !== e) {
        if (a === player) recordWatchDamage(e.id ?? e.name, true, before - Math.max(0, e.hp));
        else if (e === player) recordWatchDamage(a.id ?? a.name, false, before - Math.max(0, e.hp));
      }
      if (was && e.dead) {
        deathAt = performance.now();
        lastKillerInfo =
          a && a !== e
            ? {
                ...a,
                deathWeapon: a.zombie ? 'MELEE' : hitContext?.gun,
                deathSpecial: hitContext?.special,
                deathDistance382: worldDistanceBlocks(a, e)
              }
            : null;
        deathReady = false;
        spawnRequested = false;
        deathOwner = player;
      }
      return result;
    }
);
const netEventBase = netEvent;
netEvent = function (e) {
  if (e.type === 'hit' && e.source !== e.target) {
    if (e.source === myId) recordWatchDamage(e.target, true, e.hpDamage149);
    else if (e.target === myId) recordWatchDamage(e.source, false, e.hpDamage149);
  }
  if (e.type === 'round') {
    rivalries.clear();
    watchDuelDamage.clear();
    grenadesVisual = [];
  }
  if (e.type === 'kill' && e.source && e.target && e.source !== e.target) {
    if (e.source === myId) recordRival({ id: e.target }, true);
    else if (e.target === myId) recordRival({ id: e.source }, false);
  }
  if (e.type === 'kill' && e.target === myId) {
    if (deathOwner !== player || !deathAt) {
      deathAt = performance.now();
      deathReady = false;
      spawnRequested = false;
      deathOwner = player;
    }
    lastKillerInfo =
      e.source !== myId
        ? {
            ...(findRemoteActor(e.source) || {}),
            ...(player?.killerInfo || {}),
            id: e.source,
            name: e.killer || findRemoteActor(e.source)?.name,
            team: e.killerTeam,
            deathWeapon: player?.killerInfo?.zombie ? 'MELEE' : e.weapon,
            deathSpecial: e.special,
            deathKnife: e.knife,
            deathDistance382: e.distance382 ?? player?.killerInfo?.deathDistance382
          }
        : null;
  }
  if (e.type === 'throwPrep149') {
    let a = findRemoteActor(e.source);
    if (a && !a.dead && (e.spawn == null || e.spawn === a.spawn)) {
      a.throwAt = performance.now() - (e.age258 === 220 ? 220 : 110);
      a.throwKind = e.kind;
    }
    return;
  }
  if (e.type === 'grenade102') {
    let a = findRemoteActor(e.source);
    if (a && !a.dead && (e.spawn == null || e.spawn === a.spawn)) {
      a.throwAt = performance.now() - 310;
      a.throwKind = e.g?.kind;
    }
    addNetworkProjectile(e.g);
    return;
  }
  if (e.type === 'blast102') {
    blastFX(e);
    return;
  }
  return netEventBase(e);
};
const applyOwnBase = applyOwn;
applyOwn = function (o) {
  applyOwnBase(o);
  if (o && Number.isInteger(o.grenades)) {
    ownedEquipmentState.grenades = Math.max(0, Math.min(20, o.grenades));
  }
};
const netHandle = handleNet;
handleNet = function (m) {
  if (m.type === 'joined') {
    rivalries.clear();
    resetDeath();
  }
  let oldSpawn = player?.spawn;
  let result = netHandle(m);
  if (m.type === 'state' && netActive && player?.spawn !== oldSpawn) {
    resetDeath(false);
  }
  return result;
};
const bodyTick = updateBodies;
updateBodies = function (dt) {
  if (!player) return;
  bodyTick(dt);
  for (let b of bodies) {
    if (b.age > 6 && !b.sleeping) {
      b.sleeping = true;
      for (let q of b.points) q.old = q.p.slice();
    }
  }
  bodies = bodies.filter((b) => b.age < 9);
  const maxBodies =
    typeof crowdPerformanceState !== 'undefined' && crowdPerformanceState.heavy ? (perfPerformance.level >= 2 ? 6 : 10) : 18;
  if (bodies.length > maxBodies) {
    const keep = bodies.slice(-maxBodies);
    if (ownBody && bodies.includes(ownBody) && !keep.includes(ownBody)) keep[0] = ownBody;
    bodies = keep;
  }
  if (player.dead) {
    if (deathOwner !== player) {
      deathOwner = player;
      deathAt = performance.now();
      watch = null;
      deathReady = false;
      spawnRequested = false;
    }
    if (!deathAt) deathAt = performance.now();
    if (!lastKillerInfo && player.killerInfo) lastKillerInfo = player.killerInfo;
    if (performance.now() - deathAt >= DEATH_PANEL_MS) {
      if (!deathReady) {
        deathReady = true;
        paintWatch();
      }
      if (
        !spawnRequested &&
        !(netActive && onlineWarmup() && !supportsManualRespawn) &&
        document.pointerLockElement === canvas
      )
        release();
    }
    deadPanel.hidden = !deathReady;
  } else {
    deathAt = 0;
    deadPanel.hidden = true;
    deathReady = false;
    spawnRequested = false;
    deathOwner = null;
    lastKillerInfo = null;
  }
};
const fallBase = fallenView;
function watchPool() {
  const live = bots.filter((b) => !b.dead && !b.awaitingDeployment && [b.x, b.y, b.z].every(Number.isFinite)),
    allies = live.filter((b) => b.team === player.team);
  if (state === 'spectate') {
    const groups = new Map();
    for (const b of live) {
      if (!groups.has(b.team)) groups.set(b.team, []);
      groups.get(b.team).push(b);
    }
    const ordered = [];
    const teams = [...groups.values()];
    for (let i = 0; i < Math.max(0, ...teams.map((g) => g.length)); i++)
      for (const group of teams) if (group[i]) ordered.push(group[i]);
    return ordered;
  }
  return [3, 5].includes(modeIndex) && !onlineWarmup() ? allies : allies.length ? allies : live;
}
function cycleWatch(step = 0) {
  const pool = watchPool(),
    i = pool.findIndex((b) => b === watch || (watch?.id != null && b.id === watch.id));
  watch = pool.length
    ? pool[i < 0 ? (step < 0 ? pool.length - 1 : 0) : (i + step + pool.length) % pool.length]
    : null;
  return watch;
}
function trySpawn(e) {
  if (
    state !== 'play' ||
    !player?.dead ||
    !deathReady ||
    performance.now() - deathAt < DEATH_PRESENTATION_MS ||
    ((modeIndex === 3 || modeIndex === 5) && !onlineWarmup()) ||
    (netActive && onlineWarmup() && !supportsManualRespawn)
  )
    return false;
  e.preventDefault();
  e.stopImmediatePropagation();
  if (e.repeat || spawnRequested) return true;
  spawnRequested = true;
  keys = {};
  mouse = [false, false];
  if (netActive) {
    send({ ...inputPacket(true), respawn: true });
    if (document.pointerLockElement !== canvas) lock();
    setTimeout(() => {
      if (player?.dead) spawnRequested = false;
    }, 1100);
  } else {
    respawn();
    resetDeath(false);
    if (document.pointerLockElement !== canvas) lock();
  }
  return true;
}
document.addEventListener(
  'keydown',
  (e) => {
    if (['Space', 'Enter'].includes(e.code) && trySpawn(e)) return;
    if (state === 'play' && player?.dead) {
      if (
        [cfg.deathPrev, cfg.deathNext].includes(e.code) &&
        deathReady &&
        [3, 5].includes(modeIndex) &&
        !e.repeat
      )
        cycleWatch(e.code === cfg.deathPrev ? -1 : 1);
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    if (e.code === 'KeyG' && state === 'play' && !e.repeat) {
      e.preventDefault();
      e.stopImmediatePropagation();
      throwGrenade(true);
    }
  },
  true
);
document.addEventListener(
  'mousedown',
  (e) => {
    if (state === 'play' && player?.dead && !deadPanel.contains(e.target)) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },
  true
);
