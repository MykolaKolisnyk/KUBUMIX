// Мікшер, просторові обчислення й відтворення звуків.

'use strict';

// Мікшер: пріоритети голосів, гучність, контузія та відтворення звуку.

const voicePriority = new Map(),
  footVoices = new Map();
function finishFoot(e, fade = 0.035) {
  const v = footVoices.get(e);
  if (!v) return;
  footVoices.delete(e);
  try {
    const t = audio.currentTime,
      end = t + fade;
    v.gain.gain.cancelScheduledValues(t);
    v.gain.gain.setTargetAtTime(0, t, Math.max(0.005, fade / 4));
    v.src.stop(end);
  } catch {}
}
function clearFoot() {
  for (const e of footVoices.keys()) finishFoot(e, 0.012);
}
function getSpatialAudioListener() {
  if (state === 'spectate' || player?.dead) {
    const target = typeof spectatorCombatModels !== 'undefined' ? spectatorCombatModels : null;
    if (target && !target.dead) return target;
    if (state === 'spectate' && typeof bots !== 'undefined')
      return bots.find((b) => !b.dead && !b.awaitingDeployment) || player;
  }
  return player;
}
const audioTiming = { steps: 0, stops: 0, correctionSkips: 0, remoteShots: 0 };
let localDraw = null;
let masterLevel = -1,
  localReloadSound = null;
let concussion = null,
  ringVoice = null;
let concussionBus = null;
function battleAudioBus() {
  if (typeof audio === 'undefined' || !audio || !master) return null;
  if (!concussionBus || concussionBus.ctx !== audio || concussionBus.out !== master) {
    const low = audio.createBiquadFilter(),
      gain = audio.createGain();
    low.type = 'lowpass';
    low.frequency.value = 20000;
    low.Q.value = 0.4;
    gain.gain.value = 1;
    low.connect(gain);
    gain.connect(master);
    concussionBus = { ctx: audio, out: master, low, gain, power: -1 };
  }
  updateConcussionMix();
  return concussionBus.low;
}
function updateConcussionMix(now = performance.now()) {
  const b = concussionBus;
  if (!b || b.ctx !== audio) return;
  const power = activeConcussion(now);
  if (Math.abs(power - b.power) < 0.012 && power !== 0) return;
  if (power === b.power) return;
  b.power = power;
  b.low.frequency.setTargetAtTime(20000 * Math.pow(0.055, power), audio.currentTime, 0.035);
  b.gain.gain.setTargetAtTime(1 - 0.56 * power, audio.currentTime, 0.035);
}

function concussionPower(g, listener, sample = get) {
  if (
    !g ||
    !listener ||
    listener.dead ||
    ![g.x, g.y, g.z, listener.x, listener.y, listener.z].every(Number.isFinite)
  )
    return 0;
  const d = Math.hypot(g.x - listener.x, g.y - listener.y - eyeHeight(listener), g.z - listener.z);
  const power = clamp(1 - d / 18, 0, 1),
    q = spatialMetrics(listener, { x: g.x, y: g.y - 0.7, z: g.z }, 'blast134', sample);
  return power * (q?.blocked ? (d <= 4 ? 0.78 : Math.pow(0.66, q.blocked)) : 1);
}
function activeConcussion(now = performance.now()) {
  const c = concussion;
  if (
    !c ||
    c.owner !== player ||
    player?.dead ||
    player?.spawn !== c.spawn ||
    !['play', 'chat'].includes(state) ||
    now >= c.at + c.duration
  )
    return 0;
  return c.power * clamp(1 - (now - c.at) / c.duration, 0, 1);
}
function applyConcussion(g) {
  if (!['play', 'chat'].includes(state) || !player || player.dead) return;
  const strength = concussionPower(g, player);
  if (strength < 0.12) return;
  const now = performance.now(),
    power = Math.max(strength, activeConcussion(now));
  const duration = Math.min(2600, 500 + 2100 * power);
  concussion = { owner: player, spawn: player.spawn, at: now, power, duration };
  if (ringVoice) {
    try {
      const t = audio.currentTime;
      ringVoice.gain.gain.setTargetAtTime(0, t, 0.012);
      ringVoice.src.stop(t + 0.04);
    } catch {}
    ringVoice = null;
  }
  updateConcussionMix(now);
  sound('ringEquipmentPreviews', 0.35 + 0.6 * power, 'KX12', 0, 20000, 0.045);
}
function clearConcussion() {
  concussion = null;
  updateConcussionMix();
  if (ringVoice) {
    try {
      ringVoice.src.stop();
    } catch {}
    ringVoice = null;
  }
}

const footVariant = new Map();
function selectAudioVariant(type, gun) {
  if (type === 'draw157' || type === 'gearDraw138') return 0;
  if (!['step', 'jump', 'land', 'shot', 'rocket1101', 'blast134'].includes(type))
    return Math.floor(Math.random() * 3);
  const n = type === 'step' ? (gun === 'gravel' ? 4 : 6) : 3,
    k = type + '|' + gun,
    prev = footVariant.get(k);
  const v =
    prev === undefined ? Math.floor(Math.random() * n) : (prev + 1 + Math.floor(Math.random() * (n - 1))) % n;
  footVariant.set(k, v);
  return v;
}
function audioGroup(type) {
  return ['step', 'jump', 'land'].includes(type)
    ? 'world'
    : [
          'kill',
          'win',
          'lose',
          'wave',
          'spawn',
          'characterImpact',
          'helmetHit',
          'helmetDetach',
          'helmetLand',
          'hitMarker',
          'blockDepleted',
          'equip',
          'heartbeat',
          'heal',
          'infectionModelScale',
          'zombieBreath194',
          'fallPain334',
          'fallDeath334'
        ].includes(type)
      ? 'feedback'
      : 'combat';
}
// Згасаючі голоси ще навантажують AudioContext після видалення з активного набору.
const retiringVoices = new Set();
let remoteVoiceDrops = 0;
sound = function (
  type,
  volume = 1,
  gun = 'KX12',
  pan = 0,
  cutoff = 20000,
  delay = 0,
  reloadSeconds = 0,
  emitter = null,
  focusImpact = false,
  spatialDistance = 0
) {
  if (!cfg.volume || volume < 0.025 || type === 'equip') return;
  if (!audio || !master || audio.state !== 'running') {
    recoverAudio();
    if (!audio || !master || audio.state !== 'running') return;
  }
  if (recoveryContext !== audio) recoverAudio(true);
  const blast = type === 'blast134' || type === 'flashPop',
    step = ['step', 'jump', 'land'].includes(type);
  const originalLocal = cutoff >= 20000;

  const local = originalLocal,
    gunfire = type === 'shot' || type === 'rocket1101',
    far = !local && spatialDistance >= 24 && (gunfire || blast);

  const mix = step
    ? (local ? 0.4 : 0.62) * 1
    : far
      ? blast
        ? 0.83
        : 0.76
      : blast
        ? 1.04
        : gunfire
          ? 1.14
          : 1;
  const v = volume * (cfg['audio_' + audioGroup(type)] ?? 1) * mix;
  if (v < 0.018) return;

  const essential =
    local &&
    [
      'shot',
      'empty',
      'blockDepleted',
      'reload',
      'rocket1101',
      'grenadePin124',
      'grenadeThrow124',
      'gearDraw138',
      'draw157',
      'knife',
      'adsIn144',
      'adsOut144'
    ].includes(type);
  const priority =
    local && ['fallPain334', 'fallDeath334'].includes(type)
      ? 8 + v
      : blast
        ? 7 + Math.min(2, v)
        : type === 'ringEquipmentPreviews'
          ? 11 + v
          : focusImpact
            ? 6 + Math.min(1, v)
            : type === 'infectionModelScale'
              ? 3.8 + v
              : essential
                ? 4 + Math.min(2, v)
                : type === 'shot' || type === 'rocket1101'
                  ? 1.35 + v * 2.2
                  : step && v > 0.12
                    ? 0.35 + v * (local ? 1.8 : 1)
                    : v * (local ? 2 : 1) * (type === 'bulletImpact' ? 0.45 : 1);
  if (combatAudioState.voices.size >= 26 && priority < 0.18) return;
  if (step && !local && combatAudioState.voices.size >= 18 && footVoices.size >= 6 && !footVoices.has(emitter))
    return;
  try {
    const voiceCap =
      typeof crowdPerformanceState !== 'undefined' && crowdPerformanceState.heavy ? (perfPerformance.level >= 2 ? 26 : 30) : 36;
    // Не відкидаємо власний постріл, влучання та інші важливі сигнали.
    if (!local && !focusImpact && !blast && retiringVoices.size >= 8 &&
        combatAudioState.voices.size >= voiceCap - 2) {
      remoteVoiceDrops++;
      return;
    }
    let weakest = null,
      lowest = Infinity;
    // Віддалені звуки дограють до кінця, а не замінюють один одного. Інші звукові канали залишаємо для ближнього бою та інтерфейсу.
    if (far) {
      let farCount = 0;
      for (const src of combatAudioState.voices) if (src._audioDistantVoice && src._audioBlastKey === blast) farCount++;
      if (farCount >= (blast ? 15 : 10) || combatAudioState.voices.size >= voiceCap - (blast ? 2 : 5)) return;
    }
    if (combatAudioState.voices.size >= voiceCap) {
      for (const [src, rank] of voicePriority) {
        const score =
          rank + (src._audioDistantVoice ? 0.3 : 0) + (src._audioPriorityVoice ? 0.65 : 0) + (src._audioBlastKey ? 1.25 : 0);
        if (score < lowest) {
          weakest = src;
          lowest = score;
        }
      }
      if (!weakest || lowest >= priority) return;
    }
    let buffer = null;
    const variant = selectAudioVariant(type, gun);
    try {
      buffer = chooseSoundSample(type, gun, variant);
    } catch (e) {
      console.warn('Audio sample unavailable:', type, e.message);
      // Для порожніх блоків не підміняємо запис синтетичним звуком.
      if (type !== 'blockDepleted')
        try {
          buffer = sampleSoundEngine(type, gun, variant);
        } catch {}
    }
    if (!buffer) return;
    if (type === 'step' && emitter) finishFoot(emitter, 0.045);
    if (weakest) {
      try {
        const t = audio.currentTime;
        weakest._audioMixGain?.gain.setTargetAtTime(0, t, weakest._audioBlastKey ? 0.07 : 0.018);
        weakest.stop(t + (weakest._audioBlastKey ? 0.3 : 0.045));
        retiringVoices.add(weakest);
      } catch {}
      combatAudioState.voices.delete(weakest);
      voicePriority.delete(weakest);
    }
    const s = audio.createBufferSource(),
      g = audio.createGain(),
      p = Math.abs(pan) > 0.025 && audio.createStereoPanner ? audio.createStereoPanner() : null;
    s._audioMixGain = g;
    s._audioDistantVoice = far;
    s._audioBlastKey = blast;
    s._audioPriorityVoice = essential || blast;
    if (masterLevel !== cfg.volume) {
      master.gain.setTargetAtTime(cfg.volume * 0.78, audio.currentTime, 0.025);
      masterLevel = cfg.volume;
    }
    const ownReload =
      type === 'reload' &&
      local &&
      state === 'play' &&
      !!player &&
      !player.dead &&
      (!emitter || emitter === player);
    if (ownReload) stopLocalReload();
    if (local && ['draw157', 'gearDraw138'].includes(type) && state === 'play' && !player?.dead) {
      if (localDraw) {
        try {
          const t = audio.currentTime;
          localDraw.gain.gain.setTargetAtTime(0, t, 0.015);
          localDraw.src.stop(t + 0.06);
        } catch {}
      }
      localDraw = { src: s, gain: g };
    }
    s.buffer = buffer;
    s.playbackRate.value = ['fallPain334', 'fallDeath334', 'blockDepleted'].includes(type)
      ? 1
      : type === 'reload'
        ? buffer.duration /
          (ownReload && slot !== 8 && reload > 0.05
            ? reload
            : Number.isFinite(reloadSeconds) && reloadSeconds > 0.05 && reloadSeconds < 8
              ? reloadSeconds
              : reloadDurationSeconds(gun, false))
        : gunfire || blast || type === 'draw157' || type === 'gearDraw138'
          ? 1
          : 0.97 + Math.random() * 0.06;
    if (ownReload)
      localReloadSound = {
        src: s,
        gain: g,
        owner: player,
        spawn: player.spawn,
        slot,
        at: performance.now()
      };
    g.gain.value = Math.min(blast ? 1.55 : gunfire ? 1.45 : 1.15, v);
    let filter = null;
    if (cutoff < 18000) {
      filter = audio.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = clamp(cutoff, 350, 18000);
      filter.Q.value = 0.55;
      s.connect(filter);
      filter.connect(g);
    } else s.connect(g);
    const destination =
      type === 'ringEquipmentPreviews' || audioGroup(type) === 'feedback'
        ? master
        : battleAudioBus() || master;
    if (p) {
      p.pan.value = clamp(pan, -1, 1);
      g.connect(p);
      p.connect(destination);
    } else g.connect(destination);
    combatAudioState.voices.add(s);
    voicePriority.set(s, priority);
    combatAudioState.events[type] = (combatAudioState.events[type] || 0) + 1;
    if (type === 'step' && emitter) footVoices.set(emitter, { src: s, gain: g });
    s.onended = () => {
      retiringVoices.delete(s);
      if (ringVoice?.src === s) ringVoice = null;
      if (emitter && footVoices.get(emitter)?.src === s) footVoices.delete(emitter);
      if (localReloadSound?.src === s) localReloadSound = null;
      if (localDraw?.src === s) localDraw = null;
      combatAudioState.voices.delete(s);
      voicePriority.delete(s);
      s.disconnect();
      filter?.disconnect();
      g.disconnect();
      p?.disconnect();
    };
    const start = audio.currentTime + Math.max(0, delay);
    try {
      s.start(start);
    } catch (e) {
      s.onended();
      throw e;
    }
    if (type === 'ringEquipmentPreviews' && concussion) {
      const end =
        start +
        Math.min(buffer.duration / s.playbackRate.value, Math.max(0.1, (concussion.duration - 45) / 1000));
      ringVoice = { src: s, gain: g };
      g.gain.setTargetAtTime(0, Math.max(start, end - 0.32), 0.075);
      s.stop(end);
    }

    if (type === 'step' && emitter) {
      const end = start + Math.min(buffer.duration / s.playbackRate.value, 0.29);
      g.gain.setTargetAtTime(0, Math.max(start, end - 0.075), 0.02);
      s.stop(end);
    }
    return { src: s, gain: g };
  } catch (e) {
    console.warn('Audio effect:', e.message);
  }
};

// Просторове затухання, напрямок, чутність та звуки влучання в персонажів.

function spatialMetrics(listener, e, type, sample = get) {
  const step = type === 'step' || type === 'land' || type === 'jump',
    blast = type === 'blast134' || type === 'flashPop',
    gunfire = type === 'shot' || type === 'rocket1101';
  const ear = listener.y + 1.35,
    sy = Number.isFinite(e.y) ? e.y + (step ? 0.18 : 0.85) : ear,
    dy = sy - ear,
    dx = e.x - listener.x,
    dz = e.z - listener.z,
    d = Math.hypot(dx, dy, dz);
  const handling = [
    'reload',
    'reloadDone',
    'equip',
    'draw157',
    'gearDraw138',
    'adsIn144',
    'adsOut144',
    'empty',
    'grenadePin124',
    'grenadeThrow124',
    'knife'
  ].includes(type);
  const range = blast
    ? 96
    : gunfire
      ? 85
      : step
        ? 21
        : handling
          ? 18
          : type === 'bulletImpact'
            ? 16
            : type === 'mortarFlight'
              ? 80
              : type === 'flight'
                ? 55
                : 35;
  if (!Number.isFinite(d) || d > range) return null;
  const pan =
    (Math.cos(listener.yaw || 0) * dx + Math.sin(listener.yaw || 0) * dz) / Math.max(3, Math.hypot(dx, dz));
  let blocked = 0;
  if (d > 1.4) {
    // Звичайна карта — плоский буфер. Довільний sampler (наприклад,
    // знімок світу перед вибухом) надалі викликається без змін.
    const world = sample === get ? blocks : null, size = N, height = H;
    let px = NaN,
      py = NaN,
      pz = NaN,
      n = Math.min(36, Math.ceil(d * 1.15));
    for (let i = 1; i < n; i++) {
      const t = i / n,
        x = Math.floor(listener.x + dx * t),
        y = Math.floor(ear + dy * t),
        z = Math.floor(listener.z + dz * t);
      if (x === px && y === py && z === pz) continue;
      px = x;
      py = y;
      pz = z;
      const material = world
        ? (x >= 0 && z >= 0 && x < size && z < size && y >= 0 && y < height ? world[x + size * (z + size * y)] : 0)
        : sample(x, y, z);
      if (material && ++blocked >= 3) break;
    }
  }
  const falloff = blast
    ? 1 / (1 + d * 0.018 + d * d * 0.00049)
    : gunfire
      ? 1 / (1 + d * 0.02 + d * d * 0.00067)
      : step
        ? 1 / (1 + d * 0.16 + d * d * 0.007)
        : handling
          ? 1 / (1 + d * 0.22 + d * d * 0.012)
          : 1 / (1 + d * 0.12 + d * d * 0.003);
  const edge = clamp((range - d) / (step ? 5 : 10), 0, 1);
  const nearShot = gunfire && d <= 5,
    actualBlocked = nearShot ? Math.max(0, blocked - 1) : blocked;
  return {
    distance: d,
    pan: clamp(pan * (gunfire || blast ? 1 - 0.4 * clamp((d - 12) / 48, 0, 1) : 1), -1, 1),
    gain:
      falloff *
      edge *
      Math.pow(blast ? 0.93 : step ? 0.63 : gunfire ? 0.9 : 0.73, actualBlocked) *
      (nearShot ? 1.22 : 1),
    cutoff: actualBlocked
      ? blast
        ? Math.max(4000, 10500 / (blocked * 0.85))
        : gunfire
          ? Math.max(4200, 9800 / (blocked * 0.85))
          : Math.max(2200, 6500 / (blocked * 0.9))
      : Math.max(blast ? 4600 : gunfire ? 5200 : 4500, 19500 - d * (blast ? 170 : gunfire ? 180 : 230)),
    blocked
  };
}
// Незмінні підписи не створюємо для кожного просторового звуку.
const spatialCueLabels = {
    shot: ["GUNFIRE", "ПОСТРІЛИ"],
    rocket1101: ["ROCKET", "РАКЕТА"],
    blast134: ["EXPLOSION", "ВИБУХ"],
    flashPop: ["EXPLOSION", "ВИБУХ"],
    step: ["FOOTSTEPS", "КРОКИ"],
    land: ["FOOTSTEPS", "КРОКИ"],
    reload: ["RELOAD", "ПЕРЕЗАРЯДКА"]
};
function showSpatialCue(type, e, listener, q, vol) {
  if (!cfg.visualSounds || state !== 'play' || !q || vol * q.gain < 0.018) return;
  const label = spatialCueLabels[type];
  if (!label) return;
  const dx = e.x - listener.x,
    dz = e.z - listener.z,
    yaw = listener.yaw || 0,
    lateral = Math.cos(yaw) * dx + Math.sin(yaw) * dz,
    forward = Math.sin(yaw) * dx - Math.cos(yaw) * dz;
  const dir =
    Math.abs(lateral) > Math.abs(forward)
      ? lateral > 0
        ? ['→', "RIGHT", "ПРАВОРУЧ"]
        : ['←', "LEFT", "ЛІВОРУЧ"]
      : forward > 0
        ? ['↑', "AHEAD", "ПОПЕРЕДУ"]
        : ['↓', "BEHIND", "ПОЗАДУ"];
  const hud = document.getElementById('hud');
  if (!hud) return;
  let box = document.getElementById('visualSoundCuePanel');
  if (!box) {
    box = document.createElement('div');
    box.id = 'visualSoundCuePanel';
    hud.append(box);
  }
  const key = label[0] + dir[0];
  let cue = null;
  for (const child of box.children) {
    if (child.dataset.key === key) { cue = child; break; }
  }
  if (!cue) {
    cue = document.createElement('div');
    cue.dataset.key = key;
    box.append(cue);
    while (box.children.length > 3) {
      clearTimeout(box.firstChild.hide270);
      box.firstChild.remove();
    }
  }
  const text = dir[0] + ' ' + localizedGameText(...label) + ' — ' + localizedGameText(dir[1], dir[2]);
  // Однаковий напис не породжує DOM-мутацію та повторну локалізацію.
  if (cue.textContent !== text) cue.textContent = text;
  cue.expires270 = performance.now() + 950;
  if (cue.hide270 === undefined) {
    const expire = () => {
      if (!cue.isConnected) return;
      const remaining = cue.expires270 - performance.now();
      if (remaining > 0) cue.hide270 = setTimeout(expire, remaining);
      else { cue.hide270 = undefined; cue.remove(); }
    };
    cue.hide270 = setTimeout(expire, 950);
  }
}
function spatial(type, e, vol = 1, gun = 'KX12', delay = 0, reloadSeconds = 0) {
  const listener = getSpatialAudioListener();
  if (!listener || !e || (!cfg.volume && !cfg.visualSounds)) return;
  const q = listener === e ? null : spatialMetrics(listener, e, type);
  if (cfg.visualSounds && listener !== e) showSpatialCue(type, e, listener, q, vol);
  if (!cfg.volume) return;
  if (!audio || audio.state !== 'running') {
    recoverAudio();
    if (!audio || audio.state !== 'running') return;
  }
  if (e === listener) {
    return sound(
      type,
      vol,
      gun,
      0,
      20000,
      delay,
      reloadSeconds,
      ['step', 'reload'].includes(type) ? e : null
    );
  }
  if (q && vol * q.gain >= 0.018)
    return sound(
      type,
      vol * q.gain,
      gun,
      q.pan,
      q.cutoff,
      delay,
      reloadSeconds,
      ['step', 'reload'].includes(type) ? e : null,
      false,
      q.distance
    );
}
function playCharacterImpact(
  target,
  source,
  zone,
  helmet = false,
  broken = false,
  armor = false,
  melee = false
) {
  if (!player || !target) return;
  const own = target === player,
    shooter = source === player;
  if (helmet) {
    // Зворотний зв'язок для обох учасників має бути чутним на тлі пострілів.
    if (own) sound('helmetHit', 0.45, 'metal:self', 0, 5600, 0, 0, null, true);
    else if (shooter) {
      const q = spatialMetrics(player, target, 'helmetHit');
      sound(
        'helmetHit',
        0.4,
        'metal',
        q?.pan ?? 0,
        Math.min(10000, Math.max(6500, q?.cutoff ?? 10000)),
        0.045,
        0,
        null,
        true
      );
    } else spatial('helmetHit', target, 0.25, 'metal');
    if (broken) {
      if (own) sound('helmetDetach', 0.36, 'metal', 0, 12500, 0.15, 0, null, true);
      else if (shooter)
        sound(
          'helmetDetach',
          0.33,
          'metal',
          spatialMetrics(player, target, 'helmetHit')?.pan ?? 0,
          14000,
          0.18,
          0,
          null,
          true
        );
      else spatial('helmetDetach', target, 0.24, 'metal', 0.15);
    }
    return;
  }
  const type = melee ? 'knifeHit123' : 'characterImpact',
    region = melee
      ? 'MELEE'
      : (['head', 'arm', 'leg'].includes(zone) ? zone : armor ? 'armor' : 'body') + (own ? ':self' : '');
  if (own) sound(type, 0.6, region, 0, 6500);
  else if (shooter) {
    const q = spatialMetrics(player, target, type);
    sound(type, 0.46, region, q?.pan ?? 0, 6500);
  } else spatial(type, target, 0.38, region);
}

// Локальна діагностика аудіо без телеметрії.
window.combatAudioDiagnostics320 = () => ({active: combatAudioState.voices.size, retiring: retiringVoices.size, overloadDrops: remoteVoiceDrops});
