// Голоси, звуки механізмів, падіння і вибір конкретного звукового зразка.

'use strict';
// Оригінальний багатошаровий синтез голосу: нерівномірні імпульси голосових зв'язок, резонанси й дихання.
function zombieVoicePCM(variant = 0, breath = false, rate = 32000) {
  const duration = breath ? 0.83 : 1.48 + 0.09 * variant,
    n = Math.floor(duration * rate),
    out = new Float32Array(n);
  let seed = (0x528147 + variant * 1949 + (breath ? 791 : 0)) >>> 0,
    phase = 0,
    previous = 0,
    noiseLP = 0,
    peak = 0;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (seed / 4294967296) * 2 - 1;
  };
  const resonances = [
    { hz: 390 + variant * 22, q: 2.4, g: 1.1 },
    { hz: 850 - variant * 32, q: 3.4, g: 0.85 },
    { hz: 1400 + variant * 60, q: 4, g: 0.48 },
    { hz: 2350, q: 4.8, g: 0.21 }
  ].map((f) => {
    const w = (2 * Math.PI * f.hz) / rate,
      alpha = Math.sin(w) / (2 * f.q);
    return {
      ...f,
      b: alpha / (1 + alpha),
      a1: (-2 * Math.cos(w)) / (1 + alpha),
      a2: (1 - alpha) / (1 + alpha),
      x1: 0,
      x2: 0,
      y1: 0,
      y2: 0
    };
  });
  for (let i = 0; i < n; i++) {
    const t = i / rate,
      k = t / duration,
      air = random();
    noiseLP += 0.16 * (air - noiseLP);
    const f0 =
      (breath ? 53 : 84 + variant * 5) *
        (1 -
          0.34 * k +
          0.1 * Math.sin(2 * Math.PI * (2.3 * t + 0.07 * variant)) +
          0.07 * Math.sin(2 * Math.PI * 13 * t) +
          0.045 * Math.sin(2 * Math.PI * 27 * t)) +
      noiseLP * 9;
    phase += f0 / rate;
    const u = phase % 1,
      cycle = Math.floor(phase);
    const pulse =
      (u < 0.61 ? Math.sin((Math.PI * u) / 0.61) ** 2 : 0) *
      (cycle % 2 ? 0.53 : 1) *
      (0.83 + 0.17 * Math.sin(t * 39));
    const rasp = (pulse - previous) * 9;
    previous = pulse;
    const source =
      (breath ? 0.28 : 1) * (rasp + 0.26 * pulse) + noiseLP * (breath ? 0.8 : 0.33) + air * 0.055;
    let voice = 0;
    for (const f of resonances) {
      const y = f.b * (source - f.x2) - f.a1 * f.y1 - f.a2 * f.y2;
      f.x2 = f.x1;
      f.x1 = source;
      f.y2 = f.y1;
      f.y1 = y;
      voice += y * f.g;
    }
    const envelope =
      Math.sin((Math.PI / 2) * Math.min(1, t / (breath ? 0.15 : 0.18))) ** 2 *
      Math.sin((Math.PI / 2) * Math.min(1, (duration - t) / 0.38)) ** 2;
    const throat = 0.1 * Math.sin(phase * Math.PI * 2) + 0.12 * Math.sin(phase * Math.PI);
    const v =
      envelope *
      (0.74 + 0.26 * Math.sin(t * 10 + variant) ** 2) *
      Math.tanh((voice * 2.5 + throat * (breath ? 0.35 : 1) + noiseLP * 0.13) * 1.6);
    out[i] = v;
    peak = Math.max(peak, Math.abs(v));
  }
  for (let i = 0; i < n; i++) out[i] *= (breath ? 0.54 : 0.84) / Math.max(peak, 0.001);
  return out;
}
const zombieVoiceCache = new Map();
function zombieVoiceBuffer(type, variant) {
  const key = type + '|' + variant;
  if (zombieVoiceCache.has(key)) return zombieVoiceCache.get(key);
  const pcm = zombieVoicePCM(variant, type === 'zombieBreath194'),
    buffer = audio.createBuffer(1, pcm.length, 32000);
  buffer.getChannelData(0).set(pcm);
  zombieVoiceCache.set(key, buffer);
  return buffer;
}
// Записи CC0: BigSoundBank — гільзи; Freesound — холості спуски гвинтівок і пістолетів. Вбудований PCM дає змогу не підміняти їх синтезованими звуками під час завантаження.

const mechanicsCache = new Map();
function mechanicSample(key) {
  if (mechanicsCache.has(key)) return mechanicsCache.get(key);
  if (typeof recordedMechanics === 'undefined') return null;
  const raw = atob(recordedMechanics[key]),
    n = raw.length / 2,
    b = audio.createBuffer(1, n, 32000),
    out = b.getChannelData(0);
  for (let i = 0; i < n; i++)
    out[i] = (((raw.charCodeAt(2 * i) | (raw.charCodeAt(2 * i + 1) << 8)) << 16) >> 16) / 32768;
  mechanicsCache.set(key, b);
  return b;
}
// Резервні оригінальні записи працюють навіть до завантаження великих звукових банків.

// Декодуємо запис лише при першому відтворенні.
function fallVoiceBuffer(key) {
  if (typeof fallVoiceBackup === 'undefined') return null;
  const encoded = fallVoiceBackup[key];
  if (!encoded || !audio) return null;
  const raw = atob(encoded),
    buffer = audio.createBuffer(1, raw.length / 2, 32000),
    out = buffer.getChannelData(0);
  // Перетворюємо 16-бітний PCM на WebAudio Float32.
  for (let i = 0; i < out.length; i++)
    out[i] = (((raw.charCodeAt(2 * i) | (raw.charCodeAt(2 * i + 1) << 8)) << 16) >> 16) / 32768;
  foley.set(key, buffer);
  return buffer;
}

// Вбудований резерв — той самий 130-мс дерев'яний запис blockHit137_wood_1
// із повного OGG. Він потрібен, коли великий банк ще не декодовано; без синтезу.
const blockDepletedPCM =
  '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BQAHAAgACgALAA0ADgAQABEAEwAUABYAFwAYABkAGgAaABwAHAAcAB0AHQAeAB4AHgAeAB0AHQAcABwAGwAaABoAGAAXABYAFQAUABIAEQAPAA4ADAALAAkACAAGAAUAAwACAAEA/v/+//3/+//6//n/9//2//X/9P/z//L/8v/w//H/7//u/+7/7v/t/+3/7P/s/+z/7P/s/+v/6//r/+v/7P/s/+z/7f/t/+7/7//u//D/8P/x//L/8//0//b/9//4//j/+//7//z//f/+//7/AAABAAIAAwACAAQAAwAGAAUABgAGAAYABwAIAAcACAAIAAcACAAHAAgABwAGAAYABQAFAAQAAwACAAIAAQAAAAEAAAAAAAAAAAD//////v/+//7//f/9//3//f/+//7//v//////AQAAAAEAAQACAAMAAwAEAAQABQAGAAYABwAHAAgACAAIAAkACQAJAAkACQAJAAgACAAHAAcABgAFAAUABAACAAIAAAAAAAAA///+//3//P/7//v/+f/5//j/9//3//f/9//3//f/9//3//j/9//5//r/+v/7//z//v//////AAACAAMABAAGAAcACQAKAAwADQAOABAAEQARABIAEwATABMAEwATABMAEgARABEAEAAPAA4ADAALAAkABwAFAAQAAQAAAP3/+//6//f/9v/0//L/8P/v/+3/6//p/+j/5v/l/+T/4//i/+L/4f/h/+D/4P/g/+D/4f/i/+L/5P/l/+f/6P/p/+v/7P/u//D/8f/z//X/9//4//r/+//+//7/AAAAAAIAAwAFAAYACAAJAAoACwAMAA4ADwAPABAAEQASABMAFAAUABUAFgAXABcAGAAZABkAGgAaABsAHAAcAB0AHQAeAB4AHgAeAB8AHwAfAB8AHwAfAB4AHgAdABwAHAAaABkAGAAXABYAFAATABEADwANAAsACQAFAAQAAQD+//z/+v/3//T/8f/u/+z/6f/m/+T/4f/f/9z/2v/Y/9b/1P/S/9H/z//O/83/zP/L/8v/y//L/8z/y//N/83/z//Q/9L/0//V/9f/2v/d/9//4v/l/+j/6//u//H/9P/4//v//v8BAAQABwAKAA0AEAATABYAGQAbAB4AIAAiACQAJgAoACkAKgArACwALQAtAC4ALgAtAC0ALQAtACwALAAqACoAKAAoACYAJQAkACEAIAAeABwAGwAZABcAFgAUABIAEAANAAsACgAIAAgABQACAAEAAAD+//3//P/7//n/+P/2//X/8//y//L/8P/v/+7/7P/r/+r/6v/p/+j/5v/l/+T/4//i/+H/4P/f/9//3v/d/9z/3P/b/9v/2//b/9v/2//b/9r/3P/c/9z/3f/e/9//4P/h/+L/5P/l/+j/6f/s/+7/8P/z//b/+P/7//7/AAADAAYACQAMAA4AEQAUABcAGQAcAB4AIQAjACUAJwAoACoAKwAsAC0ALgAuAC8ALwAuAC4ALQAsACsAKgAoACYAJAAiACEAHQAbABgAFQASABAADAAJAAcAAwABAP7//P/5//b/9P/y//D/7v/s/+r/6P/n/+X/5P/j/+L/4v/h/+H/4f/h/+H/4f/i/+L/4//k/+X/5v/n/+j/6v/r/+z/7v/v//H/8v/0//X/9v/4//n/+v/7//z//v///wAAAAAAAAEAAgACAAMABAAEAAUABgAGAAYABwAHAAcACAAIAAgACQAJAAkACgAKAAsACwAMAAwADAANAA0ADQAOAA4ADgAOAA8ADwAPAA8ADgAOAA4ADgANAA0ADAALAAsACgAJAAgABwAGAAQAAwACAAEAAAD///3//P/7//n/+P/3//b/9f/z//L/8f/w/+//7v/u/+3/7v/u/+3/7f/t/+7/7f/u/+//8P/x//H/8//z//T/9f/3//j/+f/6//z//f/+/wAAAQACAAMABAAFAAYABwAIAAkACgAKAAsADAAMAA4ADQANAA4ADgAOAA4ADwAOAA0ADQANAA0ADQAMAAwADAALAAsACwALAAoACgAKAAkACQAJAAkACAAIAAgACAAIAAcABwAHAAYABgAFAAUABAAEAAMAAgABAAAAAAD///7//f/8//v/+v/5//j/9//1//T/8//x//D/7//t/+z/6//q/+n/6P/n/+b/5v/m/+X/5f/l/+b/5v/n/+f/6P/p/+r/7P/t/+//8P/z//X/9//5//v//f///wAAAwAFAAcACQALAAwADgAQABEAEwAUABUAFgAXABgAGQAZABkAGQAZABkAGAAYABcAFwAWABUAFAASABEAEAAPAA0ADAALAAkACAAHAAYABQADAAIAAQAAAAAAAAD///7//v/+//3//f/9//3//f/9//3//f/9//3//f/+//7//v/+//7//v/+///////+//7//v/+//7//f/9//3//P/8//v/+//6//r/+f/5//j/9//2//b/9f/1//T/9P/z//L/8//z//P/8v/z//P/8//z//T/9P/1//b/9//3//j/+f/6//v//f/+////AAAAAAEAAwAEAAUABgAGAAcACAAJAAoACwALAAwADAAMAA0ADQANAA0ADQANAAwADAAMAAsACwAKAAkACQAIAAcABwAGAAUABQAEAAMAAgACAAEAAAAAAAAAAAAAAP///////////v/+//7//v/+//7//v/+//7//v/+//7//v///////////////////////v/+//7//v/+//7//v/+//7//f/9//3//f/8//z//P/7//v/+//7//v/+//6//r/+v/6//r/+//7//v/+//7//v//P/8//3//f/+//7//////wAAAAAAAAAAAQABAAEAAgACAAMAAwADAAQABAAEAAQABQAFAAUABQAFAAUABQAFAAQABAAEAAQABAADAAMAAwACAAIAAQABAAEAAAAAAAAAAAAAAAAAAAAAAP///////////////////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQABAAEAAQABAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//////////////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAQABAAEAAQABAAEAAQABAAEAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAAAAAAAgACAAIAAwADAAMAAwACAAIAAQABAAAA//////7//v////////8AAAEAAQABAAEAAgACAAEAAQABAAAAAQABAAAAAAAAAAAAAAAAAAAA/////wAA//////7//v/9//3//f/9//3//v8AAAEAAwADAAQABAADAAIAAAD+//z/+//5//j/9v/2//b/9//3//j/+v/8//3///8BAAIAAwADAAQABAAEAAYABwAIAAoACwALAAwADAALAAoACgAIAAYAAwD///z/+f/2//P/8v/w/+//7v/t/+z/6//p/+j/5v/m/+X/5P/k/+T/5P/l/+T/4//i/+D/3f/Z/9b/0v/P/8z/yv/I/8b/xf/D/8D/v/+8/7r/uP+3/7f/uf+9/8H/xf/L/9D/2P/g/+j/8P/2//v/AQAFAAgACQALAAwADAALAAoADQAMAA==';
let blockDepletedBuffer = null, blockDepletedContext = null;
function blockDepletedRecording() {
  if (!audio) return null;
  if (blockDepletedBuffer && blockDepletedContext === audio) return blockDepletedBuffer;
  const raw = atob(blockDepletedPCM),
    buffer = audio.createBuffer(1, raw.length / 2, 32000),
    out = buffer.getChannelData(0);
  for (let i = 0; i < out.length; i++)
    out[i] = (((raw.charCodeAt(i * 2) | (raw.charCodeAt(i * 2 + 1) << 8)) << 16) >> 16) / 32768;
  blockDepletedContext = audio;
  return (blockDepletedBuffer = buffer);
}
function chooseSoundSample(type, gun, preferred) {
  // Глухий дерев'яний стук звучить навіть без завантажених бойових банків.
  if (type === 'blockDepleted') {
    let recorded = null;
    try { recorded = getFoley('blockHit137_wood_1'); } catch {}
    return recorded || blockDepletedRecording();
  }
  if (type === 'fallPain334' || type === 'fallDeath334') return getFoley(type) || fallVoiceBuffer(type);
  if (type === 'empty')
    return (
      mechanicSample(gun === 'PISTOL' || /^PX/i.test(gun) ? 'pistol' : 'rifle') ||
      sampleSoundEngine(type, gun, preferred)
    );
  if (type === 'casing280')
    return mechanicSample('case' + ((preferred ?? 0) % 3)) || sampleSoundEngine(type, gun, preferred);
  if (type === 'infectionModelScale')
    return getFoley('infectionVoice196') || zombieVoiceBuffer(type, preferred ?? 0);
  if (type === 'zombieBreath194') return zombieVoiceBuffer(type, preferred ?? 0);
  const impact = updatedImpactKey(type, gun);
  if (impact) {
    const recorded = getFoley(impact);
    if (recorded) return recorded;
  }
  const exact = getFoley(foleyKey(type, gun, preferred));
  if (exact) return exact;
  if (['draw157', 'gearDraw138'].includes(type))
    return (
      getFoley('draw243_' + String(gun).toUpperCase()) ||
      getFoley('draw243_KX12') ||
      sampleSoundEngine('draw157', gun, 0)
    );
  if (type === 'shot') {
    const recorded = getFoley('shot_' + weaponFoley(gun) + '_0') || getFoley('shot_rifle_0');
    if (recorded) return recorded;
    return sampleSoundEngine('shot', gun, preferred ?? 0);
  }
  // Помилка або очікування звукового банку не вимикає звуки бою. За готовності використовуємо записаний банк.
  {
    const fallback =
      {
        bulletImpact: 'impact',
        blockHit137: 'block',
        grenadeBounce136: 'impact',
        gearDraw138: 'draw157',
        throw: 'grenadeThrow124',
        adsIn144: 'equip',
        adsOut144: 'equip'
      }[type] || type;
    if (
      [
        'shot',
        'step',
        'jump',
        'land',
        'reload',
        'reloadDone',
        'equip',
        'empty',
        'knife',
        'block',
        'impact',
        'characterImpact',
        'helmetHit',
        'helmetDetach',
        'helmetLand',
        'hitMarker',
        'kill',
        'death',
        'body',
        'win',
        'lose',
        'wave',
        'spawn',
        'heal',
        'heartbeat',
        'grenadePin124',
        'grenadeThrow124',
        'blast134',
        'flashPop',
        'rocket1101',
        'draw157',
        'mine156',
        'ringEquipmentPreviews',
        'dig125',
        'break122',
        'place122',
        'near'
      ].includes(fallback)
    )
      return sampleSoundEngine(fallback, gun, preferred ?? 0);
  }
  return null;
}
