// Стан звукового рушія, матеріали під ногами та синтез резервних звуків.

'use strict';

const combatAudioState = {
  bank: new Map(),
  bankBytes: 0,
  voices: new Set(),
  events: {},
  steps: new WeakMap(),
  remote: new Map(),
  pending: [],
  heartAt: 0,
  clock: 0
};

const footOffsets = [
  [0.22, 0],
  [-0.22, 0],
  [0, 0.22],
  [0, -0.22],
  [0.2, 0.2],
  [-0.2, 0.2],
  [0.2, -0.2],
  [-0.2, -0.2]
];
function footSupport(x, y, z) {
  const floor = Math.floor(y - 0.085),
    cx = Math.floor(x),
    cz = Math.floor(z);
  let t = get(cx, floor, cz);
  if (t && resolvedBlockId(t) !== 24) return t;
  for (const [dx, dz] of footOffsets) {
    const a = Math.floor(x + dx),
      b = Math.floor(z + dz);
    if (a === cx && b === cz) continue;
    t = get(a, floor, b);
    if (t && resolvedBlockId(t) !== 24) return t;
  }
  return 0;
}
// Вода не є твердою підлогою: звук відтворюється від рідини навколо ніг.
function footInWater(x, y, z) {
  const cx = Math.floor(x), cz = Math.floor(z);
  return resolvedBlockId(get(cx, Math.floor(y + 0.08), cz)) === 24 ||
    resolvedBlockId(get(cx, Math.floor(y + 0.35), cz)) === 24;
}
function footContactSurface(x, y, z, support) {
  return footInWater(x, y, z) ? 'water' : footSurface(support);
}
function footSurface(t) {
  const id = resolvedBlockId(t);
  if ([1, 16, 39].includes(id)) return 'earth';
  if ([12, 18, 21].includes(id)) return 'grass';
  if ([19, 22].includes(id)) return 'snow';
  if (id === 20) return 'sand';
  if (id === 38) return 'gravel';
  if (id === 23) return 'ice';
  if (id === 24) return 'water';
  if ([5, 28, 29].includes(id)) return 'wood';
  if ([6, 13, 14, 33, 36, 37, 42].includes(id)) return 'metal';

  return 'stone';
}

function helmetFoley(type, region, variant, rate) {
  const self = region === 'metal:self',
    length = type === 'helmetHit' ? (self ? 0.16 : 0.14) : type === 'helmetDetach' ? 0.19 : 0.25;
  const a = new Float32Array(Math.ceil(rate * length));
  let seed = (0x91ac13 + Math.imul(variant + 1, 0x9e3779b9)) >>> 0;
  const white = () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 2147483648 - 1;
  };
  const pitch = 1 + (variant - 3) * 0.012;
  function contact(at, amp, dur, low, high) {
    let lo = 0,
      hi = 0,
      off = Math.round(at * rate),
      n = Math.round(dur * rate),
      kl = 1 - Math.exp((-2 * Math.PI * low) / rate),
      kh = 1 - Math.exp((-2 * Math.PI * high) / rate);
    for (let i = 0; i < n && off + i < a.length; i++) {
      let w = white();
      lo += kl * (w - lo);
      hi += kh * (w - hi);
      let t = i / rate;
      a[off + i] += (hi - lo) * amp * Math.min(1, t / 0.0006) * Math.exp(-t / (dur * 0.2));
    }
  }
  function shell(at, gain, modes) {
    const off = Math.round(at * rate);
    for (const [f, amp, decay] of modes) {
      const phase = white() * 0.29;
      for (let i = 0; i < a.length - off && i < Math.ceil(decay * 7 * rate); i++) {
        const t = i / rate;
        a[off + i] +=
          Math.sin(2 * Math.PI * f * pitch * t + phase) *
          amp *
          gain *
          Math.min(1, t / 0.0008) *
          Math.exp(-t / decay);
      }
    }
  }
  const steel = [
    [545, 0.22, 0.021],
    [883, 0.31, 0.019],
    [1427, 0.2, 0.014],
    [2168, 0.16, 0.01],
    [3143, 0.09, 0.006],
    [4721, 0.055, 0.0038]
  ];
  const lining = [
    [135, 0.39, 0.026],
    [228, 0.34, 0.018],
    [391, 0.24, 0.015],
    [675, 0.18, 0.012],
    [1075, 0.1, 0.009]
  ];
  if (type === 'helmetHit') {
    if (self) {
      contact(0, 0.94, 0.023, 500, 4200);
      shell(0.001, 1.0, lining);
      shell(0, 0.56, steel);
      contact(0.012, 0.19, 0.045, 110, 1050);
    } else {
      contact(0, 1.15, 0.018, 1000, 9200);
      shell(0, 1, steel);
      contact(0.003, 0.3, 0.025, 220, 2100);
    }
  } else if (type === 'helmetDetach') {
    contact(0, 0.55, 0.025, 380, 4300);
    shell(0, 0.35, lining);
    contact(0.034, 0.46, 0.02, 850, 6600);
    shell(0.034, 0.32, steel);
    contact(0.067, 0.3, 0.055, 230, 2400);
    contact(0.105, 0.19, 0.025, 700, 3900);
  } else {
    contact(0, 1.0, 0.022, 520, 7400);
    shell(0, 0.78, steel);
    shell(0.002, 0.6, lining);
    contact(0.061, 0.53, 0.017, 600, 4800);
    shell(0.061, 0.36, steel);
    contact(0.125, 0.19, 0.016, 520, 3800);
    shell(0.125, 0.13, steel);
  }
  let peak = 0;
  for (let i = 0; i < a.length; i++) peak = Math.max(peak, Math.abs(a[i]));
  const target = type === 'helmetHit' ? (self ? 0.83 : 0.75) : type === 'helmetLand' ? 0.64 : 0.52;
  for (let i = 0; i < a.length; i++)
    a[i] *= (target / Math.max(0.001, peak)) * Math.min(1, (a.length - 1 - i) / (rate * 0.009));
  return a;
}
function sampleSoundEngine(type, gun, variant) {
  let key = type + '|' + gun + '|' + variant;
  if (combatAudioState.bank.has(key)) {
    const saved = combatAudioState.bank.get(key);
    combatAudioState.bank.delete(key);
    combatAudioState.bank.set(key, saved);
    return saved;
  }
  let rate = 32000,
    dur = 0.24,
    layers = [];
  const n = (at, d, cut, g, hi = false) => layers.push({ at, d, cut, g, hi });
  const t = (at, d, f, end, g) => layers.push({ at, d, f, end, g });
  let surf = {
    stone: [1700, 0.48, 95],
    wood: [1000, 0.43, 155],
    metal: [3800, 0.4, 290],
    snow: [2400, 0.4, 55],
    sand: [850, 0.42, 65],
    grass: [2200, 0.32, 75],
    water: [2800, 0.45, 110]
  };
  if (type === 'step' || type === 'land' || type === 'jump') {
    let [f, g, h] = surf[gun] || surf.stone;
    dur = type === 'land' ? 0.32 : 0.22;
    let m = type === 'land' ? 1.5 : type === 'jump' ? 0.65 : 1;
    n(0, 0.038, f, g * 0.82 * m);
    n(0.028, 0.105, f * 0.72, g * 0.58 * m, true);
    t(0, 0.065, h, h * 0.55, 0.19 * m);
    n(0.084, 0.065, f * 0.44, g * 0.19 * m);
    n(0.008, 0.019, f * 1.55, g * 0.28 * m, true);
    n(0.11, 0.055, f * 0.5, g * 0.16 * m);
    if (gun === 'metal' || gun === 'wood') t(0.025, 0.12, h * 3.1, h * 2.7, 0.12);
    if (gun === 'water') {
      n(0.025, 0.17, 3600, 0.34, true);
      n(0.065, 0.13, 1450, 0.32);
      t(0.03, 0.1, 170, 65, 0.14);
    }
  } else if (type === 'shot') {
    gun = String(gun).toUpperCase();
    let a = {
      KX77: [0.18, 1600, 110, 0.55, 0.3],
      KX66: [0.37, 2100, 95, 0.94, 0.68],
      VX62: [0.6, 1520, 70, 1.05, 0.76],
      MX47: [0.18, 3900, 155, 0.57, 0.32],
      EX60: [0.5, 1300, 69, 1.02, 0.76],
      HX80: [0.46, 1750, 79, 1.05, 0.72],
      PX12: [0.26, 2800, 125, 0.7, 0.43],
      PX17: [0.21, 3150, 145, 0.64, 0.36],
      PX20: [0.24, 2900, 135, 0.68, 0.42],
      PX01: [0.22, 3300, 140, 0.65, 0.42],
      PX02: [0.3, 2400, 105, 0.87, 0.58],
      PX03: [0.19, 4100, 180, 0.52, 0.31],
      PX04: [0.42, 1550, 80, 1.0, 0.72],
      KX50: [0.3, 2650, 105, 0.79, 0.57],
      VX55: [0.67, 1620, 69, 1.12, 0.8],
      MX38: [0.19, 3650, 151, 0.6, 0.36],
      EX44: [0.54, 1290, 65, 1.12, 0.8],
      HX64: [0.41, 1700, 84, 0.97, 0.68],
      KX31: [0.29, 2900, 112, 0.78, 0.55],
      KX42: [0.39, 1800, 88, 0.94, 0.65],
      VX42: [0.71, 1550, 65, 1.15, 0.81],
      VX91: [0.71, 1550, 65, 1.15, 0.81],
      VX19: [0.48, 2100, 80, 0.96, 0.71],
      MX05: [0.21, 3300, 137, 0.64, 0.38],
      MX30: [0.18, 3900, 160, 0.59, 0.34],
      EX24: [0.52, 1350, 64, 1.08, 0.78],
      EX32: [0.4, 1750, 79, 1.0, 0.74],
      HX25: [0.35, 1850, 92, 0.91, 0.64],
      HX52: [0.43, 1450, 78, 1.02, 0.76],
      KX12: [0.26, 2500, 108, 0.75, 0.56],
      KX07: [0.35, 1850, 82, 0.94, 0.66],
      KX18: [0.24, 3300, 115, 0.68, 0.49],
      KX24: [0.32, 2100, 93, 0.88, 0.6],
      VX10: [0.43, 2050, 75, 0.98, 0.65],
      VX24: [0.37, 2700, 94, 0.84, 0.56],
      VX90: [0.86, 1250, 54, 1.3, 0.95],
      MX09: [0.16, 3900, 145, 0.53, 0.33],
      MX13: [0.13, 4600, 170, 0.48, 0.27],
      MX21: [0.15, 3500, 155, 0.57, 0.32],
      EX11: [0.22, 3000, 115, 0.72, 0.45],
      EX16: [0.48, 1400, 61, 1.08, 0.82],
      EX08: [0.55, 1100, 67, 1.16, 0.82],
      HX36: [0.34, 1600, 87, 0.94, 0.71],
      HX44: [0.3, 1950, 100, 0.89, 0.59],
      PX05: [0.19, 4500, 150, 0.67, 0.35],
      PX06: [0.25, 3000, 116, 0.88, 0.48],
      PX07: [0.36, 2450, 91, 1.08, 0.62],
      SIDEARM: [0.19, 4500, 150, 0.67, 0.35]
    }[gun] || [0.26, 2500, 108, 0.75, 0.56];
    dur = a[0] + 0.18;
    n(0, 0.012, 6200, a[3] * 0.85, true);
    n(0.002, 0.032, 1950, a[3] * 0.45);
    n(0.095, a[0] * 0.72, 950, a[4] * 0.22);
    n(0, a[0] * 0.65, a[1], a[3]);
    t(0, a[0] * 0.42, a[2], 28, a[4]);
    n(0.06, a[0] * 0.82, gun === 'VX90' ? 410 : 750, a[4] * 0.43);
    n(0.027, 0.028, 4100, 0.17, true);
    n(0.16, a[0] * 0.7, 540, a[4] * 0.12);
    n(0.009, 0.019, 4900, a[3] * 0.23, true);
    n(0.11, a[0] * 0.78, 380, a[4] * 0.17);
    if (['VX90', 'EX08', 'EX16', 'PX07'].includes(gun)) n(0.13, a[0] * 0.72, 1100, 0.17);
  } else if (type === 'mine156') {
    dur = 0.22;
    t(0, 0.13, 950, 950, 0.25);
    t(0.13, 0.075, 1400, 1400, 0.13);
  } else if (type === 'ringEquipmentPreviews') {
    dur = 1.55;
    t(0, 1.55, 2350, 2180, 0.13);
    n(0, 0.7, 450, 0.11);
  } else if (type === 'blast134') {
    dur = 1.55;
    n(0, 0.027, 5200, 0.95, true);
    n(0, 0.45, 840, 1.25);
    t(0, 0.7, 85, 31, 1.05);
    n(0.09, 1.23, 320, 0.79);
    n(0.22, 0.95, 1250, 0.29, true);
    n(0.35, 0.38, 2900, 0.16, true);
    n(0.13, 0.86, 155, 0.27);
    t(0.045, 0.31, 115, 42, 0.21);
  } else if (type === 'place122') {
    dur = 0.14;
    n(0, 0.09, 1450, 0.64);
    t(0, 0.11, 155, 63, 0.33);
    n(0.03, 0.045, 3500, 0.17, true);
  } else if (type === 'dig125') {
    dur = 0.27;
    n(0, 0.055, 3100, 0.35, true);
    n(0.035, 0.16, 720, 0.75);
    t(0.035, 0.12, 130, 51, 0.25);
    n(0.1, 0.13, 1600, 0.31);
  } else if (type === 'break122') {
    dur = 0.22;
    n(0, 0.13, 2300, 0.64);
    n(0.06, 0.12, 950, 0.38);
    t(0, 0.09, 120, 50, 0.22);
  } else if (type === 'reload') {
    let key = String(gun).toUpperCase(),
      heavy = ['VX90', 'VX42', 'VX91', 'HX36', 'HX44', 'HX25', 'HX52', 'HX64', 'VX55'].includes(key),
      pump = ['EX08', 'EX16', 'EX24', 'EX32', 'EX44'].includes(key),
      pistol = Object.hasOwn(sideCatalog, key.toLowerCase());
    dur = heavy ? 1.55 : pump ? 1.35 : pistol ? 0.72 : 1.05;
    let c = heavy ? 1450 : pistol ? 3800 : 2350;
    n(0, 0.13, c, 0.45, true);
    n(dur * 0.24, 0.15, c * 0.73, 0.55);
    t(dur * 0.3, 0.1, heavy ? 140 : 240, 90, 0.16);
    if (pump) {
      n(dur * 0.5, 0.12, 1800, 0.43);
      n(dur * 0.67, 0.12, 3000, 0.4, true);
    }
    n(dur * 0.8, 0.1, c * 1.4, 0.5, true);
    n(dur * 0.39, 0.045, c * 1.6, 0.18, true);
    t(dur * 0.82, 0.055, 390, 170, 0.13);
  } else if (type === 'empty') {
    dur = 0.085;
    n(0, 0.009, 3800, 0.92, true);
    n(0.002, 0.017, 1800, 1.0);
    t(0.002, 0.024, 1260, 770, 0.48);
    n(0.023, 0.009, 2900, 0.48, true);
    n(0.025, 0.013, 1250, 0.48);
  } else if (type === 'casing280') {
    dur = 0.17;
    n(0, 0.007, 4400, 0.6, true);
    t(0, 0.055, 4100, 3850, 0.38);
    t(0.002, 0.065, 6600, 6100, 0.22);
    n(0.06, 0.005, 5100, 0.21, true);
    t(0.06, 0.049, 3200, 3010, 0.19);
  } else if (type === 'draw157') {
    dur = 0.32;
    n(0, 0.037, 3800, 0.45, true);
    t(0.017, 0.06, 570, 240, 0.15);
    n(0.12, 0.06, 1900, 0.32, true);
    t(0.18, 0.08, 290, 100, 0.12);
  } else if (type === 'reloadDone' || type === 'equip') {
    dur = 0.16;
    n(0, 0.075, 3600, 0.35, true);
    t(0.012, 0.065, 240, 95, 0.2);
  } else if (type === 'block' || type === 'impact') {
    dur = 0.27;
    n(0, 0.19, gun === 'metal' ? 4200 : 1400, 0.65);
    t(0, 0.1, 160, 50, 0.28);
    if (gun === 'metal') t(0.02, 0.24, 840, 710, 0.18);
  } else if (type === 'hitMarker') {
    dur = 0.08;
    let f = gun === 'kill' ? 1220 : gun === 'head' ? 1650 : 1420;
    n(0, 0.018, 3900, 0.2, true);
    t(0.003, 0.044, f, f * 0.79, 0.31);
  } else if (type === 'helmetHit' || type === 'helmetDetach' || type === 'helmetLand') {
    dur = type === 'helmetHit' ? (gun === 'metal:self' ? 0.16 : 0.14) : type === 'helmetDetach' ? 0.19 : 0.25;
  } else if (type === 'characterImpact') {
    const self = gun.endsWith(':self'),
      zone = gun.split(':')[0];
    const profile = {
      head: [0.2, 4500, 1750, 580, 165, 0.78, 0.58],
      body: [0.25, 3000, 820, 250, 90, 0.4, 0.88],
      arm: [0.15, 3200, 1240, 450, 135, 0.45, 0.6],
      leg: [0.23, 2300, 660, 310, 105, 0.32, 0.81],
      armor: [0.24, 5200, 2300, 720, 185, 0.72, 0.62]
    }[zone] || [0.25, 3000, 820, 250, 90, 0.4, 0.88];
    const [len, click, mid, low, f, attack, weight] = profile;
    dur = len + (self ? 0.04 : 0);
    n(0, 0.012, click, attack, true);
    n(0.003, len * 0.4, mid, weight);
    n(0.018, len * 0.79, low, weight * 0.71);
    t(0, 0.06, f, f * 0.48, 0.23);
    if (zone === 'armor') {
      n(0.025, 0.075, 1650, 0.36, true);
      t(0.006, 0.12, 460, 280, 0.22);
    }
    if (zone === 'arm') n(0.038, 0.075, 1850, 0.22, true);
    if (zone === 'leg') n(0.08, 0.095, 190, 0.24);
    if (self) {
      n(0.012, len * 0.85, 240, 0.48);
      t(0.005, 0.1, 82, 36, 0.22);
    }
  } else if (type === 'kill') {
    dur = 0.36;
    n(0, 0.015, 3400, 0.42, true);
    n(0, 0.09, 1000, 0.75);
    n(0.018, 0.17, 270, 0.83);
    n(0.115, 0.15, 550, 0.27);
    t(0.025, 0.11, 85, 37, 0.22);
  } else if (type === 'death') {
    dur = 0.62;
    n(0, 0.07, 480, 0.52);
    n(0.07, 0.2, 220, 0.51);
    n(0.22, 0.03, 2400, 0.26, true);
    n(0.24, 0.25, 680, 0.62);
    n(0.28, 0.2, 240, 0.65);
    t(0.25, 0.11, 70, 30, 0.18);
  } else if (type === 'body') {
    dur = 0.32;
    n(0, 0.025, 1600, 0.25, true);
    n(0, 0.14, 460, 0.65);
    n(0.025, 0.22, 190, 0.72);
    t(0, 0.075, 74, 31, 0.16);
  } else if (type === 'win' || type === 'wave' || type === 'spawn' || type === 'heal') {
    dur = 0.48;
    let fs = type === 'spawn' ? [330, 440, 660] : type === 'heal' ? [440, 660] : [440, 550, 740];
    fs.forEach((f, i) => t(i * 0.095, 0.2, f, f * 0.99, 0.28));
  } else if (type === 'lose') {
    dur = 0.5;
    t(0, 0.42, 330, 95, 0.25);
  } else if (type === 'grenadePin124') {
    dur = 0.24;
    n(0, 0.035, 6000, 0.78, true);
    t(0.018, 0.1, 2600, 1550, 0.3);
    n(0.095, 0.055, 4200, 0.64, true);
    t(0.11, 0.08, 870, 320, 0.24);
  } else if (type === 'grenadeThrow124') {
    dur = 0.31;
    n(0.025, 0.2, 1900, 0.76, true);
    n(0.055, 0.16, 650, 0.55);
    t(0.08, 0.13, 180, 63, 0.22);
  } else if (type === 'flashPop') {
    dur = 0.4;
    n(0, 0.018, 6500, 1.2, true);
    n(0.01, 0.16, 3100, 0.82);
    t(0.03, 0.24, 2700, 2100, 0.2);
  } else if (type === 'rocket1101') {
    dur = 0.55;
    n(0, 0.08, 2300, 0.85);
    n(0.035, 0.48, 1100, 0.62);
    t(0.015, 0.25, 135, 43, 0.55);
  } else if (type === 'knife') {
    let f = { FIELD: 2900, TANTO: 3800, BAYONET: 3300, KARAMBIT: 4600, BOWIE: 2400 }[gun] || 3200;
    dur = 0.22;
    n(0.012, 0.065, f * 0.5, 0.22);
    n(0.034, 0.13, f, 0.72, true);
    n(0.095, 0.09, 800, 0.2);
  } else if (type === 'knifeHit123') {
    dur = 0.24;
    n(0, 0.09, 900, 0.65);
    t(0, 0.13, 115, 40, 0.33);
    n(0.025, 0.08, 4200, 0.18, true);
  } else if (type === 'near') {
    dur = 0.16;
    n(0, 0.1, 4400, 0.55, true);
    t(0, 0.12, 1750, 280, 0.19);
  } else if (type === 'heartbeat') {
    dur = 0.38;
    t(0, 0.12, 75, 35, 0.44);
    t(0.16, 0.12, 60, 30, 0.32);
  } else {
    dur = 0.12;
    t(0, 0.09, 550, 420, 0.15);
  }
  let buf = audio.createBuffer(1, Math.ceil(rate * dur), rate),
    a = buf.getChannelData(0);
  const helmetEffect = type === 'helmetHit' || type === 'helmetDetach' || type === 'helmetLand';
  if (helmetEffect) a.set(helmetFoley(type, gun, variant, rate));
  for (let l of layers) {
    const v = (variant % 7) - 3;
    l = {
      ...l,
      d: l.d * (1 + v * 0.025),
      g: l.g * (1 + v * 0.018),
      cut: l.cut ? l.cut * (1 + v * 0.065) : l.cut,
      f: l.f ? l.f * (1 + v * 0.035) : l.f,
      end: l.end ? l.end * (1 + v * 0.035) : l.end
    };
    let start = Math.floor(l.at * rate),
      end = Math.min(a.length, start + Math.ceil(l.d * rate)),
      lp = 0,
      phase = 0,
      k = l.cut ? 1 - Math.exp((-2 * Math.PI * l.cut) / rate) : 0;
    for (let i = start; i < end; i++) {
      let p = (i - start) / (end - start),
        env = Math.min(1, p * 35) * Math.exp(-5 * p);
      if (l.f) {
        phase += (2 * Math.PI * (l.f + (l.end - l.f) * p)) / rate;
        a[i] += Math.sin(phase) * l.g * env;
      } else {
        let w = Math.random() * 2 - 1;
        lp += (w - lp) * k;
        a[i] += (l.hi ? w - lp : lp) * l.g * env;
      }
    }
  }
  const fade = Math.min(a.length, Math.round(rate * 0.012));
  if (!helmetEffect)
    for (let i = 0; i < a.length; i++) a[i] = Math.tanh(a[i] * 1.25) * Math.min(1, (a.length - 1 - i) / fade);
  const bytes = buf.length * 4;
  while (combatAudioState.bank.size && (combatAudioState.bankBytes + bytes > 12 * 1024 * 1024 || combatAudioState.bank.size >= 320)) {
    const first = combatAudioState.bank.keys().next().value;
    combatAudioState.bankBytes -= combatAudioState.bank.get(first).length * 4;
    combatAudioState.bank.delete(first);
  }
  combatAudioState.bank.set(key, buf);
  combatAudioState.bankBytes += bytes;
  return buf;
}
