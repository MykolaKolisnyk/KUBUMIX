// Політ снарядів, вибухи, перезарядження та очищення звуків бою.

'use strict';

// Проліт снарядів, мінометний свист і супровід польоту.

function blastGroup(kind) {
  if (['lx10', 'lx60', 'lx80'].includes(kind)) return kind;
  if (kind === 'gx03' || kind === 'qx03') return 'pulse';
  if (kind === 'gx04' || kind === 'qx02') return 'demo';
  if (kind === 'qx01') return 'mine';
  return 'frag';
}
let nearAt = -Infinity;
// Без проміжних масивів на кожний мережевий постріл.
function nearPass(start, end) {
  if (!player || player.dead || !Array.isArray(start) || !Array.isArray(end) ||
      start.length !== 3 || end.length !== 3 ||
      !start.every(Number.isFinite) || !end.every(Number.isFinite)) return false;
  const now = performance.now();
  if (now - nearAt < 110) return false;
  const cx = player.x, cy = player.y + eyeHeight(player), cz = player.z,
    dx = end[0] - start[0], dy = end[1] - start[1], dz = end[2] - start[2],
    len2 = dx * dx + dy * dy + dz * dz;
  if (len2 < 0.01) return false;
  const q = ((cx - start[0]) * dx + (cy - start[1]) * dy + (cz - start[2]) * dz) / len2;
  if (q <= 0.04 || q >= 0.97) return false;
  const dist = Math.hypot(cx - (start[0] + q * dx), cy - (start[1] + q * dy), cz - (start[2] + q * dz));
  if (dist < 0.26 || dist > 1.1) return false;
  if (Math.hypot(end[0] - cx, end[1] - cy, end[2] - cz) < 0.73) return false;
  nearAt = now;
  sound('near', 0.13 * (1 - dist / 1.5), 'air', 0, 4000);
  return true;
}

const flightAudio = new Map(),
  flightIds = new WeakMap();
let nextFlight = 0,
  flightUpdate = 0;
const flightPlayed = new Set();
function projectileAudioId(g) {
  if (Number.isInteger(g.netId1174)) return 'net:' + g.netId1174;
  if (!flightIds.has(g)) flightIds.set(g, 'local:' + ++nextFlight);
  return flightIds.get(g);
}
function stopFlight(key) {
  const v = flightAudio.get(key);
  if (!v) return;
  flightAudio.delete(key);
  try {
    v.gain.gain.setTargetAtTime(0, audio.currentTime, 0.015);
    v.src.stop(audio.currentTime + 0.065);
  } catch {}
}
function clearFlight() {
  for (const k of [...flightAudio.keys()]) stopFlight(k);
  flightUpdate = 0;
}
function stopBlastFlight(g) {
  for (const [key, v] of flightAudio)
    if (
      Number.isInteger(g.netId1174)
        ? key === 'net:' + g.netId1174
        : v.kind === g.kind && Math.hypot(v.x - g.x, v.y - g.y, v.z - g.z) < 3.4
    )
      stopFlight(key);
}
// Аудіозразок Incoming mortar 3 — Zagge28, CC0; джерело: https://freesound.org/people/Zagge28/sounds/241838/.
// Вбудований PCM 22050 Гц: свист не залежить від завантаження великого банку звуків.
// Кешуємо обидва оригінальні записи після першого декодування.
const mortarIncomingBufferCache = new Map();
// Повертаємо окремий буфер для близького падіння або прольоту поруч.
function mortarWhistle(variant = 'nearbyShellPass') {
  if (!audio) return null;
  if (mortarIncomingBufferCache.has(variant)) return mortarIncomingBufferCache.get(variant);
  const raw = atob(mortarIncomingRecordings[variant] || mortarIncomingRecordings.nearbyShellPass);
  const b = audio.createBuffer(1, raw.length / 2, 22050),
    out = b.getChannelData(0);
  // Відновлюємо моно PCM з оригінального запису.
  for (let i = 0; i < out.length; i++) {
    const n = raw.charCodeAt(i * 2) | (raw.charCodeAt(i * 2 + 1) << 8);
    out[i] = (n >= 32768 ? n - 65536 : n) / 32768;
  }
  mortarIncomingBufferCache.set(variant, b);
  return b;
}
// Оцінюємо близькість і час до завершення польоту ігрового снаряда.
function getMortarIncomingSoundTiming(g, listener) {
  const h = Math.max(0, g.y - listener.y);
  const speed = Math.max(0.15, -g.vy),
    gravity = launcherFlight(g.kind).gravity;
  // Обчислюємо час падіння та уточнюємо зіткнення з дахом або землею.
  let remaining = (Math.sqrt(speed * speed + 2 * gravity * h) - speed) / gravity;
  // Перевіряємо прогноз траєкторії лише в доступному воксельному світі.
  if (typeof get === 'function') {
    const horizon = Math.min(3, Math.max(remaining, 0.1) + 0.6);
    for (let t = 0.08; t <= horizon; t += 0.08) {
      const x = g.x + (g.vx || 0) * t,
        y = g.y + g.vy * t - 0.5 * gravity * t * t,
        z = g.z + (g.vz || 0) * t;
      const voxel = get(Math.floor(x), Math.floor(y), Math.floor(z));
      if (voxel && voxel !== 24) {
        remaining = t;
        break;
      }
    }
  }
  const distance = Math.hypot(
    g.x + (g.vx || 0) * remaining - listener.x,
    g.z + (g.vz || 0) * remaining - listener.z
  );
  return { remaining, variant: distance <= 8.5 ? 'closeShellApproach' : 'nearbyShellPass', distance };
}
function updateFlightAudio(force = false) {
  const now = performance.now(),
    listener = typeof getSpatialAudioListener === 'function' ? getSpatialAudioListener() : player;
  if (
    !audio ||
    !master ||
    audio.state !== 'running' ||
    !cfg.volume ||
    !(cfg.audio_combat ?? 1) ||
    !listener ||
    !(['play', 'chat', 'spectate'].includes(state) || (state === 'teamselect' && !!battleRedeploy))
  ) {
    clearFlight();
    return;
  }

  if (!grenadesVisual.length) {
    if (flightAudio.size) clearFlight();
    return;
  }
  const candidates = [];
  for (const g of grenadesVisual) {
    if (g.life <= 0 || g.visualStopped266 || !['lx10', 'lx80'].includes(g.kind)) continue;
    if (g.kind === 'lx80' && g.vy > 0) continue;
    const d = Math.hypot(g.x - listener.x, g.y - listener.y - eyeHeight(listener), g.z - listener.z);
    if (d < (g.kind === 'lx80' ? 80 : 35)) candidates.push({ g, d, key: projectileAudioId(g) });
  }
  const alive = new Set(candidates.map((c) => c.key));
  for (const key of [...flightAudio.keys()]) if (!alive.has(key)) stopFlight(key);
  if (!force && now - flightUpdate < 85) return;
  flightUpdate = now;
  candidates.sort((a, b) => a.d - b.d);
  const nearest = candidates.slice(0, 4),
    selected = new Set(nearest.map((c) => c.key));
  for (const key of [...flightAudio.keys()]) if (!selected.has(key)) stopFlight(key);
  for (const { g, d, key } of nearest) {
    const m = spatialMetrics(
      listener,
      { x: g.x, y: g.y - 0.85, z: g.z },
      g.kind === 'lx80' ? 'mortarFlight' : 'flight'
    );
    if (!m) continue;
    const down = g.vy < 0,
      approach =
        ((listener.x - g.x) * (g.vx || 0) +
          (listener.y + eyeHeight(listener) - g.y) * (g.vy || 0) +
          (listener.z - g.z) * (g.vz || 0)) /
        Math.max(1, d);
    const mortar = g.kind === 'lx80',
      fallBlend = mortar ? clamp(-(g.vy || 0) / 16, 0, 1) : 0;

    const incoming = clamp(approach / 24, 0, 1);
    const distanceGain = Math.min(0.95, 1 / (1 + 0.055 * d + 0.0022 * d * d));
    // Гучність залежить від прогнозованої відстані падіння, а не лише швидкості міни.
    const timing = mortar ? getMortarIncomingSoundTiming(g, listener) : null;
    const missGain = mortar ? 1 / (1 + Math.max(0, timing.distance - 6) * 0.072) : 0;
    const gain =
      (mortar
        ? Math.min(
            1.25,
            Math.max(distanceGain, 0.6 * incoming * missGain) * (0.85 + 0.65 * fallBlend) * missGain
          )
        : distanceGain * 0.3) *
      Math.pow(mortar ? 0.84 : 0.6, m.blocked) *
      (cfg.audio_combat ?? 1);
    let v = flightAudio.get(key);
    if (!v) {
      if (flightPlayed.has(key)) continue;
      // Використовуємо той самий прогноз для вибору запису.
      // Вибираємо зразок відповідно до місця падіння.
      const b = mortar ? mortarWhistle(timing.variant) : getFoley('rocketFlight136');
      if (!b) continue;
      // Починаємо свист заздалегідь, щоб гравець міг почути наближення міни.
      if (mortar && timing.remaining > b.duration + 0.06) continue;
      // Якщо снаряд уже близько, починаємо з відповідної частини запису.
      const offset = mortar
        ? Math.max(
            0,
            Math.min(
              timing.variant === 'nearbyShellPass' ? Math.min(1.05, b.duration - 0.12) : b.duration - 0.12,
              b.duration - timing.remaining
            )
          )
        : 0;
      try {
        const src = audio.createBufferSource(),
          gainNode = audio.createGain(),
          low = audio.createBiquadFilter(),
          pan = audio.createStereoPanner ? audio.createStereoPanner() : null;
        src.buffer = b;
        src.loop = false;
        gainNode.gain.value = mortar ? Math.min(1.25, gain) : 0;
        low.type = 'lowpass';
        low.Q.value = 0.55;
        low.frequency.value = mortar ? Math.max(4800, m.cutoff) : Math.min(7500, m.cutoff);
        if (pan) pan.pan.value = m.pan;
        src.connect(low);
        low.connect(gainNode);
        const dest = battleAudioBus() || master;
        if (pan) {
          gainNode.connect(pan);
          pan.connect(dest);
        } else gainNode.connect(dest);
        v = { src, gain: gainNode, low, pan, kind: g.kind, x: g.x, y: g.y, z: g.z };
        flightAudio.set(key, v);
        src.onended = () => {
          src.disconnect();
          low.disconnect();
          gainNode.disconnect();
          pan?.disconnect();
          if (flightAudio.get(key) === v) {
            flightAudio.delete(key);
          }
        };
        src.start(0, offset);
        flightPlayed.add(key);
        if (flightPlayed.size > 2048) flightPlayed.delete(flightPlayed.values().next().value);
        combatAudioState.events.projectileFlight136 = (combatAudioState.events.projectileFlight136 || 0) + 1;
      } catch {
        continue;
      }
    }
    const t = audio.currentTime;
    v.x = g.x;
    v.y = g.y;
    v.z = g.z;
    v.gain.gain.setTargetAtTime(mortar ? Math.min(1.25, gain) : gain, t, 0.06);
    v.low.frequency.setTargetAtTime(mortar ? Math.max(4800, m.cutoff) : Math.min(7500, m.cutoff), t, 0.08);
    if (v.pan) v.pan.pan.setTargetAtTime(m.pan, t, 0.06);
    v.src.playbackRate.setTargetAtTime(
      mortar ? 1 : clamp(1 + approach * 0.003 + (down ? 0.015 : -0.015), 0.9, 1.1),
      t,
      mortar ? 0.07 : 0.085
    );
  }
}

// Перезарядження, очищення звуків матчу, вибухи та обладнання.

function stopLocalReload() {
  const r = localReloadSound;
  if (!r) return;
  localReloadSound = null;
  try {
    r.gain.gain.setTargetAtTime(0, audio.currentTime, 0.012);
    r.src.stop(audio.currentTime + 0.045);
  } catch {}
}
function checkLocalReload() {
  const r = localReloadSound;
  if (
    r &&
    (r.owner !== player ||
      player?.dead ||
      player?.spawn !== r.spawn ||
      slot !== r.slot ||
      state !== 'play' ||
      (performance.now() - r.at > 180 &&
        (r.slot === 8
          ? typeof rocketReloadRemaining === 'function' && rocketReloadRemaining() <= 0
          : reload <= 0)))
  )
    stopLocalReload();
}
function clearBattleAudio() {
  clearFoot();
  clearFlight();
  flightPlayed.clear();
  flashSoundIds.clear();
  for (const b of bots || []) stopRemoteReload(b);
  stopLocalReload();
  clearConcussion();
  for (const src of combatAudioState.voices) {
    try {
      src.stop();
    } catch {}
  }
  combatAudioState.voices.clear();
  voicePriority.clear();
  footVoices.clear();
  localDraw = null;
  combatAudioState.steps = new WeakMap();
  combatAudioState.remote.clear();
  combatAudioState.pending = [];
  combatAudioState.heartAt = 0;
  combatAudioState.clock = 0;
}
const menuFlight = menu;
menu = function () {
  clearFlight();
  flightPlayed.clear();
  flashSoundIds.clear();
  for (const b of bots || []) stopRemoteReload(b);
  stopLocalReload();
  clearConcussion();
  return menuFlight();
};
const frameAudio = frame;
frame = function (now) {
  if (audio && (recoveryContext !== audio || !foleyPCM || audio.state !== 'running')) recoverAudio();
  if (state !== 'play' || document.hidden || document.pointerLockElement !== canvas) {
    if (typeof adsAudio !== 'undefined')
      updateAdsAudio(adsAudio, null, 0, false, false, null, sound);
  }
  if (
    !(['play', 'chat', 'spectate'].includes(state) || (state === 'teamselect' && !!battleRedeploy)) &&
    flightAudio.size
  )
    clearFlight();
  else if (netActive && (state === 'spectate' || (state === 'teamselect' && battleRedeploy)))
    updateFlightAudio();
  checkLocalReload();
  if (
    concussion &&
    (player !== concussion.owner ||
      player?.dead ||
      player?.spawn !== concussion.spawn ||
      state === 'menu')
  )
    clearConcussion();
  updateConcussionMix(now);
  return frameAudio(now);
};

function playBlast(g) {
  stopBlastFlight(g);
  if (!player || ![g.x, g.y, g.z].every(Number.isFinite)) return;
  const listener = getSpatialAudioListener();
  if (!listener) return;
  const d = Math.hypot(g.x - listener.x, g.y - listener.y - eyeHeight(listener), g.z - listener.z);
  if (d <= 96) spatial('blast134', { x: g.x, y: g.y - 0.85, z: g.z }, 1.6, g.kind);
}
const flashSoundIds = new Map();
function flashSound(g) {
  const key = Number.isInteger(g.netId1174)
    ? 'id:' + g.netId1174
    : [Math.round(g.x * 4), Math.round(g.y * 4), Math.round(g.z * 4)].join(':');
  const now = performance.now();
  for (const [k, t] of flashSoundIds) if (now - t > 800) flashSoundIds.delete(k);
  if (flashSoundIds.has(key)) return false;
  flashSoundIds.set(key, now);
  spatial('flashPop', { x: g.x, y: g.y - 0.85, z: g.z }, 1.35);
  return true;
}
function playGrenadeBounceSound(g, contact) {
  if (
    !g ||
    g.life <= 0 ||
    isMine(g.kind) ||
    isLauncher(g.kind) ||
    g.pendingPayment130 ||
    !contact ||
    !(contact.speed > 1.5)
  )
    return;
  const now = performance.now();
  if (now - (g.lastBounceAudio136 || -1000) < 95) return;
  g.lastBounceAudio136 = now;
  const material = impactMaterial(contact.material || 1, contact.y);
  spatial(
    'grenadeBounce136',
    { x: contact.x, y: contact.y - 0.85, z: contact.z },
    Math.min(0.52, 0.12 + contact.speed * 0.033),
    material
  );
}

// 238: тихий запис оточення; згасає при укритті та зміні сцени.
function stopRemoteReload(b) {
  const r = b?.reloadVoice238;
  if (!r) return;
  delete b.reloadVoice238;
  try {
    r.gain.gain.setTargetAtTime(0, audio.currentTime, 0.018);
    r.src.stop(audio.currentTime + 0.065);
  } catch {}
}
function equipmentKind(b, n) {
  return n === 1
    ? b?.primaryWeaponClass || classes[b?.cls || b?.role]?.gun || 'KX12'
    : n === 2
      ? b?.side110 || 'PX05'
      : n === 3
        ? 'BLOCKS'
        : n === 4
          ? b?.knife123 || 'BX01'
          : n === 6
            ? b?.grenadeKind147 || 'GX01'
            : n === 7
              ? 'BX06'
              : n === 8
                ? b?.specialKind147 || 'SPECIAL'
                : 'MEDKIT';
}
