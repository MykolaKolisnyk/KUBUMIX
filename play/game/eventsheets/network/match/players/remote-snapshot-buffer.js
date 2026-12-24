// Буфери знімків віддалених гравців, екіпірування та облік пострілів.

'use strict';

const tracks = new Map();
let remoteTrackGeneration = 0;
const remotePresentationStats = {
  frames: 0,
  actorsSampled: 0,
  extrapolatedActors: 0,
  recoveries: 0,
  blockedCorrections: 0,
  resets: 0,
  shotQueued: 0,
  shotPresented: 0,
  shotForced: 0,
  shotExpired: 0
};
let remoteRenderAt = null,
  lastPacket = 0,
  lastServer = null,
  clockOffset = null,
  jitterBattleHud = 0,
  intervalBattleHud = 33,
  inputCommandSequence = 0,
  shotAt = 0,
  predicted = [],
  localShotPresentationHistory = [],
  predictedMelee = [],
  lastShotSpawn = null;
const sentPose = new Map();
const shotIds = new Map();
let localShotSerial = 0, lastFoleyWarm = -Infinity;
function newShot(e, now) {
  const serial = Number.isSafeInteger(e.shotId142);
  // Серверні ID монотонні в межах сесії; відсікаємо локальний повтор до серіалізації ключа.
  // Монотонний локальний ID уже повністю відсікає дублікати; не
  // створюємо JSON-ключ і не витісняємо з кешу постріли інших гравців.
  if (serial && e.source === myId) {
    if (e.shotId142 <= localShotSerial) return false;
    localShotSerial = e.shotId142;
    return true;
  }
  const key = serial
    ? JSON.stringify([e.source, e.spawn, e.shotId142])
    : JSON.stringify([e.source, e.spawn, e.gun, e.start, e.end]);
  const prev = shotIds.get(key);
  if (prev !== undefined && (serial || now - prev < 42)) return false;
  shotIds.set(key, now);
  while (shotIds.size > 512) shotIds.delete(shotIds.keys().next().value);
  return true;
}
function clearBattleHud() {
  shotIds.clear();
  localShotSerial = 0;
  localShotPresentationHistory = [];
  currentFirePress = 0;
  lastFoleyWarm = -Infinity;
  for (const k of Object.keys(remotePresentationStats)) remotePresentationStats[k] = 0;
  remoteRenderAt = null;
  tracks.clear();
  remoteTrackGeneration = 0;
  sentPose.clear();
  lastPacket = 0;
  lastServer = null;
  clockOffset = null;
  jitterBattleHud = 0;
  intervalBattleHud = 33;
  inputCommandSequence = 0;
  shotAt = 0;
  lastShotSpawn = null;
  predicted = [];
  predictedMelee = [];
  hudKeyBattleHud = '';
}
// Незмінне спорядження не копіюємо на кожному знімку. Записи, які вже
// належать іншим часовим точкам, ніколи не перезаписуємо.
function remoteLoadout(track, p) {
  const last = track.loadout314;
  if (last &&
      last.spawn === p.spawn &&
      last.cls === p.cls &&
      last.role === p.role &&
      last.primaryWeaponClass === p.primaryWeaponClass &&
      last.side110 === p.side110 &&
      last.optic116 === p.optic116 &&
      last.sideOptic116 === p.sideOptic116 &&
      last.finish110 === p.finish110 &&
      last.sideFinish110 === p.sideFinish110 &&
      last.knife123 === p.knife123 &&
      last.grenadeKind147 === p.grenadeKind147 &&
      last.specialKind147 === p.specialKind147 &&
      last.snapshotGrenadeCount === p.snapshotGrenadeCount &&
      last.snapshotSpecialAmmo === p.snapshotSpecialAmmo) return last;
  return (track.loadout314 = {
    spawn: p.spawn,
    cls: p.cls,
    role: p.role,
    primaryWeaponClass: p.primaryWeaponClass,
    side110: p.side110,
    optic116: p.optic116,
    sideOptic116: p.sideOptic116,
    finish110: p.finish110,
    sideFinish110: p.sideFinish110,
    knife123: p.knife123,
    grenadeKind147: p.grenadeKind147,
    specialKind147: p.specialKind147,
    snapshotGrenadeCount: p.snapshotGrenadeCount,
    snapshotSpecialAmmo: p.snapshotSpecialAmmo
  });
}
const handleBattleHud = handleNet;
handleNet = function (m) {
  if (m.type === 'joined') clearBattleHud();
  let now = performance.now();
  if (m.type === 'state' && netActive && Array.isArray(m.players)) {
    let gap = now - lastPacket,
      server = Number.isFinite(m.serverTime) ? m.serverTime * 1000 : null,
      step = server !== null && lastServer !== null ? server - lastServer : 0;
    if (lastPacket && gap >= 1000) {
      intervalBattleHud = 33;
      jitterBattleHud = 0;
    }
    if (lastPacket && gap < 1000) {
      const cadence = step > 0 && step < 300 ? step : gap;
      if (cadence >= 8 && cadence <= 300) intervalBattleHud = intervalBattleHud * 0.9 + cadence * 0.1;
      jitterBattleHud =
        jitterBattleHud * 0.9 +
        Math.min(200, Math.abs(gap - (step > 0 && step < 300 ? step : intervalBattleHud))) * 0.1;
    }
    if (server !== null) {
      const observed = now - server;
      if (clockOffset === null || step < 0 || gap > 1000 || Math.abs(observed - clockOffset) > 500) {
        clockOffset = observed;
        remoteRenderAt = null;
      } else clockOffset += clamp((observed - clockOffset) * 0.18, -8, 0.75);
    } else clockOffset = null;
    const snapshotTime = server === null ? now : server + clockOffset;
    lastServer = server;
    lastPacket = now;
    // Підготовка звуків лише наявного спорядження, поза обробкою пострілу.
    if (now - lastFoleyWarm >= 500 && typeof queueBattleShotFoley === 'function') {
      lastFoleyWarm = now;
      queueBattleShotFoley(m.players);
    }
    // Позначка належності до цього знімка замість нового Set на кожен пакет.
    const generation = ++remoteTrackGeneration;
    for (let p of m.players) {
      if (p.id === myId || p.awaitingDeployment) continue;
      let a = tracks.get(p.id);
      if (!a || a.spawn !== p.spawn || a.dead !== !!p.dead) {
        remotePresentationStats.shotExpired += a?.shots?.length || 0;
        a = { spawn: p.spawn, dead: !!p.dead, q: [] };
        tracks.set(p.id, a);
      }
      a.seenGeneration565 = generation;
      let q = a.q,
        t = snapshotTime;
      if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z)) continue;
      if (gap > 1000 || (q.length && Math.hypot(p.x - q.at(-1).x, p.y - q.at(-1).y, p.z - q.at(-1).z) > 8)) {
        q.length = 0;
        a.presentation = null;
        remotePresentationStats.shotExpired += a.shots?.length || 0;
        a.shots = [];
        remotePresentationStats.resets++;
        if (gap > 1000) remoteRenderAt = null;
      }
      if (q.length) {
        const minimumGap = step > 0 && step < 300 ? Math.max(1, step * 0.5) : 1;
        t = Math.max(t, q.at(-1).t + minimumGap);
      }
      q.push({
        t,
        x: p.x,
        y: p.y,
        z: p.z,
        yaw: Number.isFinite(p.yaw) ? p.yaw : 0,
        pitch: Number.isFinite(p.pitch) ? p.pitch : 0,
        crouch: clamp(Number(p.crouchAmount) || 0, 0, 1),
        vy152: Number.isFinite(p.vy) ? p.vy : null,
        reloadRemaining: Math.max(0, Number(p.reload) || 0),
        reloadTotal: Math.max(0, Number(p.reloadDurationSeconds) || 0),
        equipmentSlot: p.slot || 1,
        loadout86: remoteLoadout(a, p),
        reloadSlot: p.reloadSlot
      });
      while (q.length > 16 || (q.length > 2 && q[1].t < now - 700)) q.shift();
    }
    for (const [id, track] of tracks)
      if (track.seenGeneration565 !== generation) {
        remotePresentationStats.shotExpired += track.shots?.length || 0;
        tracks.delete(id);
      }
  }
  return handleBattleHud(m);
};
