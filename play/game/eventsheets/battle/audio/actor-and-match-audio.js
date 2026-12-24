// Звук руху персонажів, падінь, влучань та бойових подій.

'use strict';

// Кроки, приземлення і прив’язка звуків до руху персонажа.

function stepSoundEngine(e, oldX, oldY, oldZ, dt, jump, wasGround, record, intent = true) {
  if (e.dead || e.awaitingDeployment) {
    finishFoot(e);
    record.air = 0;
    record.phase = 0;
    record.moving = false;
    return;
  }
  if (record.spawn !== e.spawn) {
    finishFoot(e);
    Object.assign(record, { spawn: e.spawn, air: 0, phase: 0, moving: false, ground: undefined });
  }
  const d = Math.hypot(e.x - oldX, e.z - oldZ),
    dy = e.y - oldY,
    speed = d / Math.max(0.001, dt);
  if (d > 2.5 || Math.abs(dy) > 3 || speed > 12 || dt > 0.18) {
    finishFoot(e);
    record.phase = 0;
    record.air = 0;
    record.moving = false;
    audioTiming.correctionSkips++;
    return;
  }
  const support = footSupport(e.x, e.y, e.z),
    ground = !!support && dy <= 0.035,
    prev = record.ground ?? wasGround;
  if (!ground) {
    if (prev && dy > 0.015) {
      finishFoot(e);
      const lift = footSupport(oldX, oldY, oldZ);
      if (lift) spatial('jump', e, 0.45, footContactSurface(oldX, oldY, oldZ, lift));
    }
    record.ground = false;
    record.air = (record.air || 0) + dt;
    record.moving = false;
    record.phase = 0;
    return;
  }
  record.ground = true;
  if (record.air > 0.14) {
    spatial('land', e, Math.min(0.86, 0.58 + record.air * 0.22), footContactSurface(e.x, e.y, e.z, support));
    record.air = 0;
    record.phase = 0;
    record.moving = false;
    return;
  }
  record.air = 0;
  if (!intent || speed < 0.2) {
    if (record.moving) {
      audioTiming.stops++;
      finishFoot(e);
    }
    record.moving = false;
    record.phase = 0;
    delete e.audioGait140;
    return;
  }
  const crouch = clamp(e.crouchAmount || 0, 0, 1),
    run = crouch < 0.2 && (e.sprint104 || speed > 6.3);
  const hz = gaitCadence(speed, run ? 1 : 0, crouch),
    before = record.phase || 0;

  const initial = record.moving ? before : Math.PI * 0.48,
    phase = initial + dt * hz * Math.PI * 2;
  record.moving = true;
  record.phase = phase % (Math.PI * 2);
  e.audioGait140 = { phase: record.phase, spawn: e.spawn, at: performance.now() };
  if (Math.floor(phase / Math.PI) > Math.floor(initial / Math.PI)) {
    spatial('step', e, crouch > 0.2 ? 0.36 : run ? 0.82 : 0.68, footContactSurface(e.x, e.y, e.z, support));
    audioTiming.steps++;
  }
}
function sampleFoot(e, x, y, z, dt, intent = true) {
  if (!e) return;
  let rec = combatAudioState.steps.get(e);
  if (!rec) {
    rec = {};
    combatAudioState.steps.set(e, rec);
  }
  stepSoundEngine(e, x, y, z, dt, false, rec.ground ?? !!footSupport(x, y, z), rec, intent);
}
footsteps = function () {};
const moveSoundEngine = move;
move = function (e, dx, dz, dt, jump = false) {
  const x = e.x,
    y = e.y,
    z = e.z,
    l = getSpatialAudioListener(),
    near =
      !netActive && l && (e === l || Math.hypot(e.x - l.x, e.z - l.z) < 26);
  const r = moveSoundEngine(e, dx, dz, dt, jump);
  if (near) {
    const intent = e !== player || !!(keys.KeyW || keys.KeyS || keys.KeyA || keys.KeyD);
    sampleFoot(e, x, y, z, dt, intent);
  } else if (!netActive) {
    if (footVoices.has(e)) finishFoot(e);
    combatAudioState.steps.delete(e);
    delete e.audioGait140;
  }
  return r;
};

// Бойові події, голос падіння, кроки віддалених гравців та налаштування.

// Визначаємо окремий голос за фактичною шкодою та причиною загибелі.
function playFallVoice(actor, fatal = false, teamChange = false) {
  // При власному падінні звук не залежить від переключення камери спостереження.
  const kind = fatal && !teamChange ? 'fallDeath334' : 'fallPain334';
  if (actor === player) sound(kind, fatal && !teamChange ? 0.85 : 1, 'KX12', 0, 20000, 0, 0, null, true);
  else if (actor) spatial(kind, actor, fatal && !teamChange ? 0.8 : 0.85);
}
// Перехоплюємо локальне падіння тільки якщо здоров'я справді зменшилося.
registerDamageLayer(
  'sound-engine',
  (hurtSoundEngine) =>
    function (e, d, a) {
      // Зберігаємо стан перед нанесенням шкоди.
      const alive = !e.dead,
        before = e.hp,
        fall = hitContext?.gun === 'FALL',
        teamChange = hitContext?.teamChange334 === true;
      const r = hurtSoundEngine(e, d, a);
      // Смерть завжди припиняє кроки, але звук залежить від причини.
      if (alive && e.dead) finishFoot(e);
      // Звичайне приземлення без втрати HP не відтворює голос.
      if (alive && fall && e.hp < before) playFallVoice(e, !!e.dead, teamChange);
      else if (alive && e.dead && !fall) spatial('death', e, e === player ? 1 : 0.8);
      return r;
    }
);
const respawnSoundEngine = respawn;
respawn = function () {
  respawnSoundEngine();
  combatAudioState.steps.delete(player);
  sound('spawn', 0.8);
};
const startSoundEngine = start;
start = function () {
  clearFoot();
  clearFlight();
  flightPlayed.clear();
  flashSoundIds.clear();
  stopLocalReload();
  combatAudioState.steps = new WeakMap();
  combatAudioState.remote.clear();
  combatAudioState.pending = [];
  combatAudioState.heartAt = 0;
  startSoundEngine();
  sound('spawn', 0.7);
};
// Онлайн використовує підтверджені хостом події шкоди і зміни команди.
const netEventSoundEngine = netEvent;
netEvent = function (e) {
  const r = netEventSoundEngine(e);
  if (e.type === 'fall104' && e.damage > 0) {
    const target = e.target === myId ? player : findRemoteActor(e.target);
    if (target) playFallVoice(target, !!e.fatal);
  }
  // Замість стандартного звуку смерті при зміні команди — короткий голос болю.
  else if (e.type === 'teamChange288') {
    const target = e.target === myId ? player : findRemoteActor(e.target);
    if (target) playFallVoice(target, true, true);
  } else if (e.type === 'kill') {
    const target = e.target === myId ? player : findRemoteActor(e.target);
    if (target) spatial('death', target, 0.8);
  }
  return r;
};
const updateAudio = update;
update = function (dt) {
  updateAudio(dt);
  updateFlightAudio();
  checkLocalReload();
  if (!player) return;
  combatAudioState.clock += dt;
  for (let i = combatAudioState.pending.length - 1; i >= 0; i--) {
    let ev = combatAudioState.pending[i];
    if (combatAudioState.clock >= ev.at) {
      spatial(ev.type, ev.e, 0.8);
      combatAudioState.pending.splice(i, 1);
    }
  }
  if (!player.dead && player.hp < (player.maxHp || classDef.hp) * 0.3 && combatAudioState.clock >= combatAudioState.heartAt) {
    combatAudioState.heartAt = combatAudioState.clock + 0.65;
    sound('heartbeat', 0.52);
  }
  if (netActive) remoteFootsteps(dt);
};
function remoteFootsteps(dt) {
  const listener = getSpatialAudioListener(),
    seen = new Set();
  for (const e of bots) {
    const id = e.id;
    seen.add(id);
    let r = combatAudioState.remote.get(id);
    if (!r || r.spawn !== e.spawn || r.actor !== e) {
      if (r?.actor) finishFoot(r.actor);
      r = { x: e.x, y: e.y, z: e.z, spawn: e.spawn, actor: e };
      combatAudioState.remote.set(id, r);
    } else if (
      !e.dead &&
      !e.audioCorrection141 &&
      listener &&
      Math.hypot(e.x - listener.x, e.z - listener.z) < 26
    ) {
      if (
        r.ground === true &&
        !r.air &&
        !r.moving &&
        Math.abs(e.x - r.x) + Math.abs(e.y - r.y) + Math.abs(e.z - r.z) < 0.0001
      )
        continue;
      stepSoundEngine(
        e,
        r.x,
        r.y,
        r.z,
        dt,
        false,
        r.ground ?? !!footSupport(r.x, r.y, r.z),
        r,
        e.moving !== false
      );
    } else {
      finishFoot(e);
      r.moving = false;
      r.phase = 0;
      r.air = 0;
      r.ground = undefined;
      delete e.audioGait140;
    }
    Object.assign(r, { x: e.x, y: e.y, z: e.z });
  }
  for (const [id, r] of combatAudioState.remote)
    if (!seen.has(id)) {
      finishFoot(r.actor);
      combatAudioState.remote.delete(id);
    }
  if (!isNetworkSnapshotFresh() || player.dead || player.awaitingDeployment) finishFoot(player);
}
const idleAudio = idleOnline;
idleOnline = function (dt) {
  idleAudio(dt);
  if (state === 'spectate') remoteFootsteps(dt);
};
const settingsAudio = settings;
settings = function (paused = false) {
  settingsAudio(paused);
  for (let [id, uk, en] of [
    ['world', "КРОКИ", 'Footsteps'],
    ['combat', "ЗВУКИ БОЮ", 'Combat sounds'],
    ['feedback', "ЗВУКОВІ СПОВІЩЕННЯ", 'Combat feedback']
  ]) {
    let row = document.createElement('div');
    row.className = 'setting';
    let label = uiElement('label', 'ui-soundEngine-label'),
      input = uiElement('input', 'ui-soundEngine-input');
    label.textContent = gameLanguage === 'en' ? en : uk;
    input.type = 'range';
    input.min = 0;
    input.max = 1;
    input.step = 0.05;
    input.value = cfg['audio_' + id] ?? 1;
    input.oninput = () => {
      cfg['audio_' + id] = +input.value;
      save();
    };
    label.htmlFor = input.id = 'audio_' + id;
    row.append(label, input);
    $('modalBody').append(row);
  }
};

