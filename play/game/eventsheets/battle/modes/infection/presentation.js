// Відображення зараження, хвиль та HUD режиму.
'use strict';

const zombieShade = uiElement('div', 'ui-modelScale-zombieShade-div');
zombieShade.id = 'zombieShade';
document.body.append(zombieShade);
const infectionPulse = uiElement('div', 'ui-modelScale-infectionPulse-div');
infectionPulse.id = 'infectionPulse';
document.body.append(infectionPulse);
let infectionFx = [],
  infectionActor = null;
function resetInfection() {
  infectionFx = [];
  $('hud').classList.remove('infectedModelScale');
  zombieShade.style.opacity = '0';
  infectionPulse.style.opacity = '0';
  infectOverlay.style.opacity = '0';
}
const transformModelScale = infectedGameModes;
infectedGameModes = function (e, source = null) {
  if (!e || e.zombie) return;
  const r = transformModelScale(e, source);
  if (!e.zombie) return r;
  const d = player ? Math.hypot(e.x - player.x, e.y - player.y, e.z - player.z) : Infinity;
  if (e === player) {
    zBreath = performance.now();
    sound('infectionModelScale', 0.82);
  } else if (d < 30) spatial('infectionModelScale', e, 0.84);
  if (!netActive && modeIndex === 5) addInfectionFeed(e, source);
  return r;
};

let waveActor = null,
  waveSeen = new Map(),
  wavePulses = [],
  waveRound = null;
const zombieBurstCanvas = document.createElement('canvas');
zombieBurstCanvas.id = 'infectionBurstCanvas';
zombieBurstCanvas.hidden = true;
document.body.append(zombieBurstCanvas);
const zombieBurstCtx = zombieBurstCanvas.getContext('2d');
function resetWave() {
  waveActor = null;
  waveSeen.clear();
  wavePulses = [];
  waveRound = null;
  zombieBurstCanvas.hidden = true;
}
function queueZombie(a, now, round = netActive ? serverRound : 0) {
  if (!a || ![a.x, a.y, a.z].every(Number.isFinite)) return;
  if (waveRound !== round) {
    resetWave();
    waveRound = round;
    waveActor = player;
  }
  if (wavePulses.some((f) => now - f.at < 180 && Math.hypot(a.x - f.x, a.y - f.y, a.z - f.z) < 1.25))
    return;
  wavePulses.push({ x: a.x, y: a.y, z: a.z, at: now });
  wavePulses = wavePulses.slice(-80);
}
function observeWave(now) {
  if (!player || !['play', 'chat', 'pause', 'teamselect'].includes(state) || ![3, 5].includes(modeIndex)) {
    resetWave();
    return;
  }
  const round = netActive ? serverRound : 0;
  if (waveRound !== round || (!netActive && waveActor !== player)) {
    resetWave();
    waveRound = round;
    waveActor = player;
  }
  const baseline = (state === 'teamselect' && !battleRedeploy) || state === 'pause',
    next = new Map(),
    fresh = [];
  for (const a of [player, ...bots]) {
    if (!a) continue;
    const key = a === player ? 'self' : (a.id ?? a);
    const infected = !!a.zombie && !a.dead && !a.awaitingDeployment;
    const life = infected ? String(a.spawn ?? 0) : null;
    next.set(key, life);
    if (
      !baseline &&
      infected &&
      waveSeen.get(key) !== life &&
      Number.isFinite(a.x) &&
      Number.isFinite(a.y) &&
      Number.isFinite(a.z)
    )
      fresh.push(a);
  }
  waveSeen = next;
  for (const a of fresh) {
    const self = a === player;
    if (netActive && modeIndex === 5) {
      if (self) {
        zBreath = now;
        sound('infectionModelScale', 0.82);
      } else if (Math.hypot(a.x - player.x, a.y - player.y, a.z - player.z) < 30)
        spatial('infectionModelScale', a, 0.82);
    }
    if (!netActive) queueZombie(a, now, round);
  }
  wavePulses = wavePulses.filter((f) => now - f.at < 3400).slice(-80);
}
function paintInfectionRadar(c, now) {
  if (![3, 5].includes(modeIndex)) return;
  const k = radarSize / Math.max(1, N);
  c.save();
  for (const f of wavePulses) {
    let t = (now - f.at) / 3400;
    if (t < 0 || t >= 1) continue;
    let x = f.x * k,
      z = f.z * k;
    c.globalAlpha = (1 - t) * 0.85;
    c.strokeStyle = '#ff4b42';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(x, z, Math.max(2, t * 13 * k), 0, Math.PI * 2);
    c.stroke();
    c.globalAlpha = 1 - t;
    c.fillStyle = '#ff8c74';
    c.fillRect(x - 2, z - 2, 4, 4);
  }
  c.restore();
}
function paintZombieBurst(now, eye, yaw, pitch, zoom, roll) {
  const cv = zombieBurstCanvas,
    c = zombieBurstCtx,
    events = wavePulses.filter((f) => now - f.at >= 0 && now - f.at < 1250);
  if (!c || !events.length || !['play', 'chat'].includes(state)) {
    cv.hidden = true;
    return;
  }
  const ratio = Math.min(1, 960 / gameViewport.width, 540 / gameViewport.height),
    W = Math.max(1, Math.round(gameViewport.width * ratio)),
    H = Math.max(1, Math.round(gameViewport.height * ratio));
  if (cv.width !== W || cv.height !== H) {
    cv.width = W;
    cv.height = H;
  }
  c.clearRect(0, 0, W, H);
  const vp = battleCamera(...eye, yaw, pitch, zoom, roll),
    reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  for (const f of events) {
    const t = (now - f.at) / 1250,
      fade = Math.pow(1 - t, 1.4),
      pos = [f.x, f.y + 2.1, f.z],
      d = Math.hypot(...pos.map((v, i) => v - eye[i]));
    const q = projectEquipmentPreviews(vp, pos, W, H),
      top = projectEquipmentPreviews(vp, [f.x, f.y + 11, f.z], W, H);
    const pad = Math.min(25, W * 0.07, H * 0.07);
    if (!q || q[0] < pad || q[0] > W - pad || q[1] < pad || q[1] > H - pad) {
      let angle = Math.atan2(f.x - eye[0], -(f.z - eye[2])) - yaw;
      let dx = Math.sin(angle),
        dy = -Math.cos(angle) * 0.65;
      if (q) {
        dx = (q[0] - W / 2) / (W / 2);
        dy = (q[1] - H / 2) / (H / 2);
      }
      if (d < 2.5) {
        dx = 0;
        dy = -1;
      }
      const k = 1 / Math.max(0.001, Math.abs(dx), Math.abs(dy)),
        x = W / 2 + dx * k * (W / 2 - pad),
        y = H / 2 + dy * k * (H / 2 - pad);
      c.save();
      c.globalAlpha = fade * 0.9;
      c.translate(x, y);
      c.rotate(Math.atan2(dy, dx));
      c.fillStyle = '#ff564a';
      c.beginPath();
      c.moveTo(8, 0);
      c.lineTo(-4, -5);
      c.lineTo(-4, 5);
      c.closePath();
      c.fill();
      c.restore();
      continue;
    }
    const [x, y] = q,
      rad = clamp((H * 1.7) / Math.max(2, d), 14, H * 0.14) * (reduce ? 0.65 : 0.75 + 0.35 * t);

    if (top) {
      const g = c.createLinearGradient(x, y, top[0], top[1]);
      g.addColorStop(0, 'rgba(255,73,49,' + 0.85 * fade + ')');
      g.addColorStop(1, 'rgba(255,40,24,0)');
      c.strokeStyle = g;
      c.lineWidth = Math.max(2, rad * 0.19);
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(top[0], top[1]);
      c.stroke();
    }
    const halo = c.createRadialGradient(x, y, 0, x, y, rad);
    halo.addColorStop(0, 'rgba(255,219,184,' + 0.92 * fade + ')');
    halo.addColorStop(0.2, 'rgba(255,54,37,' + 0.85 * fade + ')');
    halo.addColorStop(1, 'rgba(255,15,0,0)');
    c.fillStyle = halo;
    c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    c.save();
    c.globalAlpha = fade * 0.8;
    c.strokeStyle = '#ff6755';
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(x, y, rad * (0.3 + 0.55 * t), 0, Math.PI * 2);
    c.stroke();
    c.restore();
  }
  cv.hidden = false;
}
const worldZombieBurst = drawWorld;
drawWorld = function (eye, yaw, pitch, zoom, roll = 0) {
  const r = worldZombieBurst(eye, yaw, pitch, zoom, roll);
  paintZombieBurst(performance.now(), eye, yaw, pitch, zoom, roll);
  return r;
};
function infectionPresentation(now) {
  const active = !!player && ['play', 'chat', 'pause'].includes(state) && modeIndex === 5;
  if (!active) {
    resetInfection();
    infectionActor = null;
    return;
  }
  if (infectionActor !== player) {
    infectionActor = player;
  }
  const live = !player.dead && !player.awaitingDeployment,
    z = live && player.zombie;
  $('hud').classList.toggle('infectedModelScale', !!z);
  zombieShade.style.opacity = z ? String(0.87 + 0.045 * Math.sin(now * 0.0025)) : '0';
  infectionPulse.style.opacity = '0';
  infectionFx = infectionFx.filter((f) => now - f.at < 1100);
}

const frameModelScale = frame;
frame = function (now) {
  observeWave(now);
  frameModelScale(now);
  infectionPresentation(now);
};
const resetMenu = menu;
menu = function () {
  resetWave();
  resetInfection();
  infectionActor = null;
  spectatorCombatModels = null;
  return resetMenu();
};


// Єдиний підрахунок живих для обох індикаторів зараження, без копій складу.
function liveInfectionCounts() {
  let humans = 0, infected = 0;
  for (let i = -1; i < bots.length; i++) {
    const a = i < 0 ? player : bots[i];
    if (a.dead) continue;
    if (a.zombie) infected++;
    else humans++;
  }
  return [humans, infected];
}
function infectionScores() {
  const [humans, infected] = liveInfectionCounts(), uk = gameLanguage === 'uk';
  return `<div class="score infectionScoreHumans"><small class="ui-visibilityCulling-infectionScores-small">${uk ? 'ЛЮДИ' : 'HUMANS'}</small><b class="ui-visibilityCulling-infectionScores-b">${humans}</b></div><div class="score infectionScoreZombies"><small class="ui-visibilityCulling-infectionScores-small">${uk ? 'ЗАРАЖЕНІ' : 'INFECTED'}</small><b class="ui-visibilityCulling-infectionScores-b">${infected}</b></div>`;
}
function infectionTimer() {
  let uk = gameLanguage === 'uk';
  return infectionRoundStarted
    ? String(Math.floor(Math.max(0, Math.ceil(gameDuration() - matchElapsed)) / 60)).padStart(2, '0') +
        ':' +
        String(Math.max(0, Math.ceil(gameDuration() - matchElapsed)) % 60).padStart(2, '0')
    : (uk ? 'ПІДГОТОВКА ' : 'START IN ') + Math.max(0, Math.ceil(MODE_START_DELAY_SECONDS - matchElapsed)) + 's';
}

