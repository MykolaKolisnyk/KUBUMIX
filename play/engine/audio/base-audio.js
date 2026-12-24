// Створення AudioContext, базові звуки і кроки.

'use strict';


let gameMediaAllowed = true, gameHostPaused = false, hostAudioGate = null;
window.addEventListener('kubumix:media-state', e => {
  gameMediaAllowed = e.detail?.allowed !== false;
  gameHostPaused = e.detail?.paused === true;
  if (hostAudioGate && audio) hostAudioGate.gain.setValueAtTime(gameMediaAllowed ? 1 : 0, audio.currentTime);
});
let audioLimiter = null,
  master = null,
  noiseBuffer = null,
  stepClock = 0;
function unlockAudio() {
  // Зберігаємо контекст лише після створення робочого звукового тракту; за помилки він не має залишатися в стані running.
  if (!audio || audio.state === 'closed' || !master) {
    const old = audio;
    let context = null;
    try {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      context = new Context();
      const gain = context.createGain();
      gain.gain.value = Math.max(0, Math.min(1, Number(cfg.volume) || 0)) * 0.78;
      const gate = context.createGain();
      gate.gain.value = gameMediaAllowed ? 1 : 0;
      gate.connect(context.destination);
      let limiter = null;
      if (context.createDynamicsCompressor) {
        try {
          const node = context.createDynamicsCompressor();
          node.threshold.value = -5;
          node.knee.value = 9;
          node.ratio.value = 4;
          node.attack.value = 0.002;
          node.release.value = 0.075;
          node.connect(gate);
          gain.connect(node);
          limiter = node;
        } catch {
          try {
            gain.disconnect();
          } catch {}
          gain.connect(gate);
        }
      } else gain.connect(gate);
      const noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate),
        d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      audio = context;
      master = gain;
      hostAudioGate = gate;
      audioLimiter = limiter;
      noiseBuffer = noise;
      if (old && old !== context && old.state !== 'closed')
        try {
          old.close().catch(() => {});
        } catch {}
    } catch (e) {
      if (context && context !== audio)
        try {
          context.close().catch(() => {});
        } catch {}
      if (!master || audio?.state === 'closed') {
        audio = null;
        master = null;
        audioLimiter = null;
      }
      return;
    }
  }
  if (audio && audio.state !== 'running' && audio.state !== 'closed')
    try {
      audio.resume().catch(() => {});
    } catch {}
  return audio;
}
function sound(type, volume = 1, gun = 'KX12', pan = 0) {
  if (!cfg.volume || !audio || !master) return;
  try {
    let t = audio.currentTime;
    master.gain.setTargetAtTime(cfg.volume * 0.65, t, 0.025);
    let mix = audio.createGain();
    mix.gain.value = volume;
    let dest = master;
    if (audio.createStereoPanner) {
      let p = audio.createStereoPanner();
      p.pan.value = clamp(pan, -1, 1);
      p.connect(master);
      dest = p;
    }
    mix.connect(dest);
    function noise(delay, dur, freq, gain, kind = 'lowpass') {
      let s = audio.createBufferSource(),
        f = audio.createBiquadFilter(),
        g = audio.createGain();
      s.buffer = noiseBuffer;
      f.type = kind;
      f.frequency.value = freq;
      g.gain.setValueAtTime(gain, t + delay);
      g.gain.exponentialRampToValueAtTime(0.0001, t + delay + dur);
      s.connect(f);
      f.connect(g);
      g.connect(mix);
      s.start(t + delay, Math.random() * 0.8, dur);
    }
    function tone(delay, dur, f1, f2, gain, w = 'sine') {
      let o = audio.createOscillator(),
        g = audio.createGain();
      o.type = w;
      o.frequency.setValueAtTime(f1, t + delay);
      o.frequency.exponentialRampToValueAtTime(f2, t + delay + dur);
      g.gain.setValueAtTime(gain, t + delay);
      g.gain.exponentialRampToValueAtTime(0.0001, t + delay + dur);
      o.connect(g);
      g.connect(mix);
      o.start(t + delay);
      o.stop(t + delay + dur);
    }
    if (type === 'shot') {
      let spec = {
        KX12: [0.19, 1600, 0.65],
        SIDEARM: [0.12, 2450, 0.45],
        MX09: [0.11, 3100, 0.42],
        EX11: [0.14, 2100, 0.48],
        VX10: [0.32, 1000, 0.9],
        HX36: [0.23, 1250, 0.75]
      }[gun] || [0.19, 1600, 0.65];
      noise(0, 0.045, 4500, 0.35, 'highpass');
      noise(0, spec[0], spec[1], spec[2]);
      tone(0, 0.12, 105, 39, 0.25);
      noise(0.07, 0.16, 720, 0.07);
    } else if (type === 'reload') {
      noise(0, 0.08, 2700, 0.35, 'bandpass');
      noise(0.28, 0.11, 1400, 0.4, 'bandpass');
      tone(0.52, 0.07, 220, 110, 0.2, 'triangle');
      noise(0.7, 0.12, 3200, 0.24, 'highpass');
    } else if (type === 'reloadDone' || type === 'equip') {
      noise(0, 0.085, 2300, 0.25, 'bandpass');
      tone(0.01, 0.06, 180, 100, 0.1, 'triangle');
    } else if (type === 'step') {
      noise(0, 0.12, 580, 0.23);
      tone(0, 0.065, 95, 42, 0.06);
    } else if (type === 'block') {
      noise(0, 0.16, 950, 0.48);
      tone(0, 0.1, 120, 55, 0.14);
    } else if (type === 'knife') {
      noise(0, 0.17, 2100, 0.3, 'bandpass');
    } else if (type === 'damage') {
      noise(0, 0.13, 490, 0.33);
      tone(0, 0.13, 95, 48, 0.2);
    } else if (type === 'hit') {
      tone(0, 0.075, 920, 520, 0.2, 'triangle');
    } else if (type === 'kill' || type === 'win' || type === 'wave') {
      [440, 660, 880].forEach((f, i) => tone(i * 0.08, 0.22, f, f * 0.97, 0.13, 'triangle'));
    } else if (type === 'lose') {
      tone(0, 0.4, 330, 100, 0.18, 'triangle');
    } else if (type === 'heal') {
      tone(0, 0.15, 440, 660, 0.15);
      tone(0.12, 0.2, 660, 880, 0.15);
    } else tone(0, 0.06, 550, 400, 0.1);
    setTimeout(() => {
      try {
        mix.disconnect();
        if (dest !== master) dest.disconnect();
      } catch {}
    }, 1500);
  } catch {}
}
function footsteps(dt, moving, run, p) {
  stepClock -= dt;
  let crouch = p.crouchAmount || 0;
  if (moving && stepClock <= 0 && collides(p.x, p.y - 0.08, p.z, 0.29, 1.72 - 0.45 * crouch)) {
    sound('step', crouch > 0.2 ? 0.26 : run ? 0.8 : 0.55);
    stepClock = crouch > 0.2 ? 0.63 : run ? 0.25 : 0.39;
  }
}
