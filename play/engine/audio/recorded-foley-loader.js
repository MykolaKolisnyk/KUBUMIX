// Завантаження, кешування, резервні записи та вибір бойових звукових зразків.

'use strict';

// Кеш записів, завантаження швидкого банку і підготовка звукових буферів.

const foley = new Map();
function fetchFoley(file = 'game/sounds/gameplay-recorded-sounds.ogg') {
  return fetch(file + '?v=' + GAME_VERSION, {
    signal:
      typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
        ? AbortSignal.timeout(30000)
        : undefined
  })
    .then((r) => {
      if (!r.ok) throw Error('Foley bank');
      return r.arrayBuffer();
    })
    .catch(() => null);
}
// OGG декодується у вихідній частоті банку, щоб зберегти індекси семплів.
async function decodeFoleyBank(data, expected, manifest) {
  if (!data || data.byteLength < 4 || new DataView(data).getUint32(0, false) !== 0x4f676753)
    throw Error('Invalid OGG bank');
  const Context = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!Context) throw Error('Offline audio decoding unavailable');
  const decoder = new Context(1, 1, 32000);
  const decoded = await decoder.decodeAudioData(data);
  if (decoded.numberOfChannels !== 1 || decoded.sampleRate !== 32000 ||
      decoded.length !== expected || Object.values(manifest).some(
        ([start, len]) => start < 0 || len <= 0 || start + len > expected))
    throw Error('Incomplete OGG bank');
  const samples = decoded.getChannelData(0), pcm = new Int16Array(expected);
  // Під час бою не блокуємо кадр конвертацією усього банку за один прохід.
  const chunk = 262144;
  for (let start = 0; start < expected; start += chunk) {
    const end = Math.min(expected, start + chunk);
    for (let i = start; i < end; i++)
      pcm[i] = Math.max(-32768, Math.min(32767, Math.round(samples[i] * 32768)));
    if (end < expected) await new Promise(resolve => setTimeout(resolve, 0));
  }
  return pcm;
}
const quickManifest = {
  'shot_rifle_0': [0, 23680],
  'shot_rifleHeavy_0': [23680, 23680],
  'shot_rifleLight_0': [47360, 23680],
  'shot_smg_0': [71040, 23680],
  'shot_pistol_0': [94720, 23680],
  'shot_pistolHeavy_0': [118400, 23680],
  'shot_sniper_0': [142080, 40000],
  'shot_shotgun_0': [182080, 40000],
  'shot_machine_0': [222080, 23680],
  'shot_muted_0': [245760, 23680],
  'shot_KX12_0': [269440, 23680],
  'shot_KX07_0': [293120, 23680],
  'shot_KX18_0': [316800, 23680],
  'shot_KX24_0': [340480, 23680],
  'shot_KX31_0': [364160, 23680],
  'shot_KX42_0': [387840, 23680],
  'shot_KX50_0': [411520, 23680],
  'shot_VX10_0': [435200, 40000],
  'shot_VX19_0': [475200, 40000],
  'shot_VX24_0': [515200, 40000],
  'shot_VX42_0': [555200, 40000],
  'shot_VX55_0': [595200, 40000],
  'shot_VX90_0': [635200, 60610],
  'shot_MX05_0': [695810, 23680],
  'shot_MX09_0': [719490, 23680],
  'shot_MX21_0': [743170, 23680],
  'shot_MX30_0': [766850, 23680],
  'shot_PX05_0': [790530, 23680],
  'shot_PX06_0': [814210, 23680],
  'shot_PX07_0': [837890, 23680],
  'shot_EX08_0': [861570, 40000],
  'shot_EX16_0': [901570, 40000],
  'shot_EX24_0': [941570, 40000],
  'shot_EX32_0': [981570, 40000],
  'shot_EX44_0': [1021570, 40000],
  'empty': [1061570, 3360],
  'knifeHit123': [1064930, 4800],
  'flashPop': [1069730, 7040],
  'blast136_frag_0': [2680194, 75200],
  'blast136_pulse_0': [2755394, 67200],
  'blast136_demo_0': [2822594, 59200],
  'blast136_mine_0': [2881794, 60800],
  'blast136_lx10_0': [2942594, 60800],
  'blast136_lx60_0': [3003394, 19200],
  'blast136_lx80_0': [3022594, 52218],
  'launch136_lx10_0': [1076770, 27200],
  'launch136_lx60_0': [1103970, 36800],
  'launch136_lx80_0': [1140770, 60800],
  'shot_EX11_0': [1201570, 40000],
  'shot_EX60_0': [1241570, 40000],
  'shot_HX25_0': [1281570, 23680],
  'shot_HX36_0': [1305250, 23680],
  'shot_HX44_0': [1328930, 23680],
  'shot_HX52_0': [1352610, 23680],
  'shot_HX64_0': [1376290, 23680],
  'shot_HX80_0': [1399970, 23680],
  'shot_KX66_0': [1423650, 23680],
  'shot_KX77_0': [1447330, 23680],
  'shot_MX13_0': [1471010, 23680],
  'shot_MX38_0': [1494690, 23680],
  'shot_MX47_0': [1518370, 23680],
  'shot_PX01_0': [1542050, 23680],
  'shot_PX02_0': [1565730, 23680],
  'shot_PX03_0': [1589410, 23680],
  'shot_PX04_0': [1613090, 23680],
  'shot_PX12_0': [1636770, 23680],
  'shot_PX17_0': [1660450, 23680],
  'shot_PX20_0': [1684130, 23680],
  'shot_VX62_0': [1707810, 40000],
  'mortarFlight188': [1747810, 96000],
  'ui_click': [1843810, 3104],
  'draw243_EX08': [1882754, 13760],
  'draw243_EX11': [1896514, 13760],
  'draw243_EX16': [1910274, 13760],
  'draw243_EX24': [1924034, 13760],
  'draw243_EX32': [1937794, 13760],
  'draw243_EX44': [1951554, 13760],
  'draw243_EX60': [1965314, 13760],
  'draw243_HX25': [1979074, 13760],
  'draw243_HX36': [1992834, 13760],
  'draw243_HX44': [2006594, 13760],
  'draw243_HX52': [2020354, 13760],
  'draw243_HX64': [2034114, 13760],
  'draw243_HX80': [2047874, 13760],
  'draw243_KX07': [2061634, 11200],
  'draw243_KX12': [2072834, 11200],
  'draw243_KX18': [2084034, 11200],
  'draw243_KX24': [2095234, 11200],
  'draw243_KX31': [2106434, 11200],
  'draw243_KX42': [2117634, 11200],
  'draw243_KX50': [2128834, 11200],
  'draw243_KX66': [2140034, 11200],
  'draw243_KX77': [2151234, 11200],
  'draw243_LX10': [2162434, 13760],
  'draw243_MX05': [2176194, 11200],
  'draw243_MX09': [2187394, 11200],
  'draw243_MX13': [2198594, 11200],
  'draw243_MX21': [2209794, 11200],
  'draw243_MX30': [2220994, 11200],
  'draw243_MX38': [2232194, 11200],
  'draw243_MX47': [2243394, 11200],
  'draw243_PX01': [2254594, 10880],
  'draw243_PX02': [2265474, 10880],
  'draw243_PX03': [2276354, 10880],
  'draw243_PX04': [2287234, 10880],
  'draw243_PX05': [2298114, 10880],
  'draw243_PX06': [2308994, 10880],
  'draw243_PX07': [2319874, 10880],
  'draw243_PX12': [2330754, 10880],
  'draw243_PX17': [2341634, 10880],
  'draw243_PX20': [2352514, 10880],
  'draw243_VX10': [2363394, 13760],
  'draw243_VX19': [2377154, 13760],
  'draw243_VX24': [2390914, 13760],
  'draw243_VX42': [2404674, 13760],
  'draw243_VX55': [2418434, 13760],
  'draw243_VX62': [2432194, 13760],
  'draw243_VX90': [2445954, 13760],
  'draw243_LX60': [2459714, 13760],
  'draw243_LX80': [2473474, 13760],
  'draw243_BX01': [2487234, 10240],
  'draw243_BX02': [2497474, 10240],
  'draw243_BX03': [2507714, 10240],
  'draw243_BX04': [2517954, 10240],
  'draw243_BX05': [2528194, 10240],
  'draw243_BX06': [2538434, 10240],
  'draw243_BX07': [2548674, 10240],
  'draw243_BX08': [2558914, 10240],
  'draw243_BX09': [2569154, 10240],
  'draw243_GX01': [2579394, 11200],
  'draw243_GX02': [2590594, 11200],
  'draw243_GX03': [2601794, 11200],
  'draw243_GX04': [2612994, 11200],
  'draw243_QX01': [2624194, 11200],
  'draw243_QX02': [2635394, 11200],
  'draw243_QX03': [2646594, 11200],
  'draw243_BLOCKS': [2657794, 11200],
  'draw243_MEDKIT': [2668994, 11200],
  'ringEquipmentPreviews': [1846914, 35840],
  'fallPain334': [3074812, 9972],
  'fallDeath334': [3084784, 51200]
};
const quickCache = new Map();
let quickPCM = null;
let quickLoading = null,
  quickRetryAt = 0;
function loadQuickFoley() {
  if (quickLoading || quickPCM || foleyPCM || Date.now() < quickRetryAt) return;
  quickLoading = fetchFoley('game/sounds/combat-startup-sounds.ogg')
    .then(async (data) => {
      if (foleyPCM || !data) return;
      const pcm = await decodeFoleyBank(data, 3135984, quickManifest);
      if (!foleyPCM) quickPCM = pcm;
    })
    .catch((e) => console.warn('Startup audio bank:', e.message))
    .finally(() => {
      quickLoading = null;
      quickRetryAt = Date.now() + 10000;
      if (quickPCM || foleyPCM) cancelEmergencyAudioDelay();
      else loadEmergencyFoley();
    });
}
const quickOriginalTails = {"blast136_frag_0": 74594, "blast136_pulse_0": 66765, "blast136_demo_0": 56974, "blast136_mine_0": 58924, "blast136_lx10_0": 59493, "blast136_lx60_0": 18185, "blast136_lx80_0": 39672, "launch136_lx10_0": 26063, "launch136_lx60_0": 28733, "launch136_lx80_0": 28780, "mortarFlight188": 32469};
const fullOriginalTails = {"blast136_frag_0": 74594, "blast136_frag_1": 74594, "blast136_frag_2": 74594, "blast136_pulse_0": 66765, "blast136_pulse_1": 66765, "blast136_pulse_2": 66765, "blast136_demo_0": 56974, "blast136_demo_1": 56974, "blast136_demo_2": 56974, "blast136_mine_0": 58924, "blast136_mine_1": 58924, "blast136_mine_2": 58924, "blast136_lx10_0": 59493, "blast136_lx10_1": 59493, "blast136_lx10_2": 59493, "blast136_lx60_0": 18185, "blast136_lx60_1": 18185, "blast136_lx60_2": 18185, "blast136_lx80_0": 39672, "blast136_lx80_1": 39672, "blast136_lx80_2": 39672, "launch136_lx10_0": 26063, "launch136_lx10_1": 26063, "launch136_lx10_2": 26063, "launch136_lx60_0": 28733, "launch136_lx60_1": 28733, "launch136_lx60_2": 28733, "launch136_lx80_0": 28780, "launch136_lx80_1": 28780, "launch136_lx80_2": 28780, "mortarFlight188": 32469};
function alignedLength(key, pcm, start, len) {
  if (!/^(blast136_|launch136_|mortarFlight188)/.test(key)) return len;
  // Для OGG використовуємо довжини оригінального PCM: кодек може змінити нульові хвости.
  if (pcm === quickPCM) return quickOriginalTails[key] ?? len;
  if (pcm === foleyPCM) return fullOriginalTails[key] ?? len;
  while (len > 3200 && pcm[start + len - 1] === 0) len--;
  return len;
}
function quickFoley(key) {
  if (!audio || !quickPCM || !key) return null;
  const k = key.replace(/_[12]$/, '_0'),
    info = quickManifest[k];
  if (!info) return null;
  if (quickCache.has(k)) return quickCache.get(k);
  const [at, raw] = info,
    n = alignedLength(k, quickPCM, at, raw),
    b = audio.createBuffer(1, n, 32000),
    out = b.getChannelData(0);
  for (let i = 0; i < n; i++) out[i] = quickPCM[at + i] / 32768;
  quickCache.set(k, b);
  return b;
}
let foleyFetch = null,
  foleyRetryAt = 0;
let foleyLoading = null,
  foleyPCM = null,
  foleyDecodedSamples = 0;

// Резервні звуки, прогрів кешу гравця та визначення матеріалу влучання.

// Резервні записані звуки завантажуються незалежно від виконуваного рушія.
let emergencyFoley = Object.create(null),
  emergencyLoading = null,
  emergencyRetryAt = 0;
let emergencyAudioDelay = null;
function cancelEmergencyAudioDelay() {
  if (emergencyAudioDelay !== null) clearTimeout(emergencyAudioDelay);
  emergencyAudioDelay = null;
}
function scheduleEmergencyAudio() {
  if (quickPCM || foleyPCM || emergencyAudioDelay !== null ||
      emergencyLoading || Object.keys(emergencyFoley).length) return;
  if (!quickLoading) {
    loadEmergencyFoley();
    return;
  }
  // Швидкий OGG містить усі резервні записи. JSON потрібен лише якщо
  // малий OGG не готовий вчасно або декодер не підтримує його.
  emergencyAudioDelay = setTimeout(() => {
    emergencyAudioDelay = null;
    loadEmergencyFoley();
  }, 1200);
}
function loadEmergencyFoley() {
  if (
    foleyPCM ||
    quickPCM ||
    Object.keys(emergencyFoley).length ||
    emergencyLoading ||
    Date.now() < emergencyRetryAt
  )
    return;
  emergencyLoading = fetch('game/sounds/combat-emergency-sounds.json?v=' + GAME_VERSION, {
    signal:
      typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
        ? AbortSignal.timeout(30000)
        : undefined
  })
    .then((r) => {
      if (!r.ok) throw Error('Emergency audio bank');
      return r.json();
    })

    .then((data) => {
      if (!foleyPCM && !quickPCM && data && typeof data === 'object' && !Array.isArray(data)) emergencyFoley = data;
    })
    .catch(() => {})
    .finally(() => {
      emergencyLoading = null;
      emergencyRetryAt = Date.now() + 10000;
    });
}
const emergencyCache = new Map();
function recordedFallback(key) {
  if (!audio || !key) return null;
  const k = key.replace(/_[12]$/, '_0'),
    encoded = emergencyFoley[k];
  if (typeof encoded !== 'string' || !encoded) return null;
  if (emergencyCache.has(k)) return emergencyCache.get(k);
  // Пошкоджений або неповний резервний запис не повинен переривати постріл чи кадр.
  let raw;
  try {
    raw = atob(encoded);
  } catch {
    return null;
  }
  const expected = foleyManifest[k]?.[1];
  if (!expected || raw.length !== expected * 2) return null;
  const pcm = new Int16Array(raw.length / 2);
  for (let i = 0; i < pcm.length; i++)
    pcm[i] = ((raw.charCodeAt(i * 2) | (raw.charCodeAt(i * 2 + 1) << 8)) << 16) >> 16;
  const n = alignedLength(k, pcm, 0, pcm.length),
    b = audio.createBuffer(1, n, 32000),
    out = b.getChannelData(0);
  for (let i = 0; i < n; i++) out[i] = pcm[i] / 32768;
  emergencyCache.set(k, b);
  return b;
}
function getFoley(key) {
  const cached = foley.get(key);
  if (cached) {
    foley.delete(key);
    foley.set(key, cached);
    return cached;
  }
  const info = foleyManifest[key];
  if (!audio || !info) return null;
  if (!foleyPCM) return quickFoley(key) || recordedFallback(key);
  const [start, rawLength] = info,
    len = alignedLength(key, foleyPCM, start, rawLength);
  if (start < 0 || len <= 0 || start + len > foleyPCM.length)
    return quickFoley(key) || recordedFallback(key);

  const overlap = ['rocketFlight136'].includes(key) ? Math.min(960, Math.floor(len / 5)) : 0;
  const count = len - overlap,
    b = audio.createBuffer(1, count, 32000),
    dst = b.getChannelData(0);
  for (let i = 0; i < count; i++) {
    let v = foleyPCM[start + i + overlap];
    if (overlap && i >= count - overlap) {
      const j = i - (count - overlap),
        t = j / Math.max(1, overlap - 1);
      v = v * (1 - t) + foleyPCM[start + j] * t;
    }
    dst[i] = v / 32768;
  }

  // PCM зберігається для точного синхронного повторного декодування за відсутності запису в кеші.
  const maxSamples = 8 * 1024 * 1024;
  while (foley.size && foleyDecodedSamples + count > maxSamples) {
    const oldest = foley.keys().next().value,
      buffer = foley.get(oldest);
    foleyDecodedSamples -= buffer.length;
    foley.delete(oldest);
  }
  if (count <= maxSamples) {
    foley.set(key, b);
    foleyDecodedSamples += count;
  }
  return b;
}
function warmPlayerFoley() {
  const guns = [
    typeof classDef !== 'undefined' ? classDef?.gun : null,
    typeof ownedEquipmentState !== 'undefined' ? ownedEquipmentState?.side : null,
    typeof knifeChoice !== 'undefined' ? knifeChoice : null
  ];
  for (const gun of guns)
    if (gun)
      for (const type of ['shot', 'reload', 'draw157', 'knife'])
        for (let i = 0; i < 3; i++) getFoley(foleyKey(type, String(gun).toUpperCase(), i));
}
// Готуємо варіанти пострілів учасників онлайн-бою малими порціями,
// щоб перше відтворення нової зброї не декодувало PCM в обробнику подій.
const warmShotKeys = new Set(), warmShotSeen = new Set(), warmShotGuns = new Set();
let warmShotTask = false, warmShotBank = null;
function queueBattleShotFoley(players) {
  if (!audio || !foleyPCM || !netActive) return;
  if (warmShotBank !== foleyPCM) {
    warmShotBank = foleyPCM; warmShotSeen.clear(); warmShotKeys.clear();
  }
  // Усі гравці з однаковою зброєю прогрівають ті самі три звуки.
  // Список обмежений поточним складом; черга і порядок декодування незмінні.
  warmShotGuns.clear();
  for (const a of players) {
    if (a.awaitingDeployment || a.dead || a.zombie) continue;
    for (const gun of [a.primaryWeaponClass || a.cls, a.side110]) {
      if (typeof gun !== 'string') continue;
      const upper = gun.toUpperCase();
      if (warmShotGuns.has(upper)) continue;
      warmShotGuns.add(upper);
      for (let i = 0; i < 3; i++) {
        const k = foleyKey('shot', upper, i);
        if (!Object.hasOwn(foleyManifest, k) || warmShotSeen.has(k)) continue;
        warmShotSeen.add(k);
        if (!foley.has(k)) warmShotKeys.add(k);
      }
    }
  }
  warmShotGuns.clear();
  scheduleBattleShotFoley();
}
function scheduleBattleShotFoley() {
  if (warmShotTask || !warmShotKeys.size) return;
  warmShotTask = true;
  const run = () => {
    warmShotTask = false;
    if (!netActive || !audio || !foleyPCM) {
      warmShotKeys.clear(); warmShotSeen.clear(); return;
    }
    for (let i = 0; i < 2 && warmShotKeys.size; i++) {
      const k = warmShotKeys.values().next().value;
      warmShotKeys.delete(k);
      if (!foley.has(k)) getFoley(k);
    }
    scheduleBattleShotFoley();
  };
  if (typeof requestIdleCallback === 'function') requestIdleCallback(run, { timeout: 250 });
  else setTimeout(run, 17);
}
function impactMaterial(t, y = 0) {
  const id = resolvedBlockId(t);
  if (id === 23) return 'glass';
  if (id === 24) return 'water';
  if ([1, 16, 39].includes(id)) return 'earth';
  if ([12, 18, 21].includes(id)) return 'grass';
  if ([19, 22].includes(id)) return 'snow';
  if (id === 20) return 'sand';
  if (id === 38) return 'gravel';
  if ([5, 28, 29].includes(id)) return 'wood';
  if ([6, 13, 14, 33, 36, 37, 42].includes(id)) return 'metal';
  return 'stone';
}
function playTerrainBulletImpactAudio(start, end, t) {
  if (
    !Number.isInteger(t) ||
    t <= 0 ||
    !Array.isArray(start) ||
    !Array.isArray(end) ||
    start.length !== 3 ||
    end.length !== 3 ||
    !start.every(Number.isFinite) || !end.every(Number.isFinite)
  )
    return false;
  if (Math.hypot(end[0] - start[0], end[1] - start[1], end[2] - start[2]) <= 0.4) return false;
  const [x, y, z] = end;
  spatial('bulletImpact', { x, y: y - 0.85, z }, 0.24, impactMaterial(t, y));
  return true;
}
// Завантаження та декодування звукових банків.

// Декодування банків та вибір звуків зброї, дій і влучань.

function loadFoley() {
  if (!audio) return Promise.resolve();
  if (foleyLoading) return foleyLoading;
  if (foleyPCM) return Promise.resolve();
  if (Date.now() >= foleyRetryAt) {
    loadQuickFoley();
    scheduleEmergencyAudio();
  }
  if (!foleyFetch) {
    if (Date.now() < foleyRetryAt) return Promise.resolve();
    foleyFetch = fetchFoley();
  }
  foleyLoading = foleyFetch
    .then(async (data) => {
      if (!data) return;
      try {
        const pcm = await decodeFoleyBank(data, 17858385, foleyManifest);

        foleyPCM = pcm;
        cancelEmergencyAudioDelay();
        quickCache.clear();
        quickPCM = null;
        emergencyCache.clear();
        emergencyFoley = Object.create(null);

        const keys = Object.keys(quickManifest);
        for (let i = 0; i < keys.length; i++) {
          getFoley(keys[i]);
          if (i % 12 === 11) await new Promise((resolve) => setTimeout(resolve, 0));
        }
        warmPlayerFoley();
      } catch (e) {
        console.warn('Foley bank:', e.message);
      }
    })
    .finally(() => {
      foleyFetch = null;
      foleyLoading = null;
      if (!foleyPCM) foleyRetryAt = Date.now() + 5000;
    });
  return foleyLoading;
}
function weaponFoley(gun) {
  const g = String(gun).toUpperCase();
  if (['KX77', 'PX03', 'MX13'].includes(g)) return 'muted';
  if (['KX07', 'KX42', 'KX66', 'KX24'].includes(g)) return 'rifleHeavy';
  if (['KX18', 'KX50'].includes(g)) return 'rifleLight';
  if (['PX04', 'PX07', 'PX02'].includes(g)) return 'pistolHeavy';
  if (g.startsWith('PX') || g === 'SIDEARM') return 'pistol';
  if (g.startsWith('VX')) return 'sniper';
  if (g.startsWith('MX')) return 'smg';
  if (g.startsWith('EX')) return 'shotgun';
  if (g.startsWith('HX')) return 'machine';
  return 'rifle';
}
function foleyKey(type, gun, variant) {
  if (type === 'infectionModelScale') return 'infectionVoice196';
  if (type === 'adsIn144' || type === 'adsOut144') {
    const g = String(gun).toUpperCase(),
      group = g.startsWith('PX') ? 'pistol' : /^(HX|VX|EX)/.test(g) ? 'heavy' : 'light';
    return 'ads144_' + (type === 'adsIn144' ? 'in' : 'out') + '_' + group + '_' + (variant % 3);
  }

  if (type === 'shot') {
    const own = 'shot_' + String(gun).toUpperCase() + '_' + (variant % 3);
    return Object.hasOwn(foleyManifest, own) ? own : 'shot_' + weaponFoley(gun) + '_' + (variant % 3);
  }
  if (['step', 'jump', 'land'].includes(type)) {
    const g = Object.hasOwn(foleyManifest, 'land_' + gun + '_0') ? gun : 'stone';
    return type + '_' + g + '_' + (variant % (type === 'step' ? (g === 'gravel' ? 4 : 6) : 3));
  }
  if (type === 'reload') {
    const g = String(gun).toUpperCase(),
      own = 'reload_' + g + '_' + (variant % 3);
    return Object.hasOwn(foleyManifest, own)
      ? own
      : 'reload_' +
          (g.startsWith('PX') || g === 'SIDEARM'
            ? 'pistol'
            : g.startsWith('EX')
              ? 'shotgun'
              : g.startsWith('HX')
                ? 'heavy'
                : g.startsWith('VX')
                  ? 'sniper'
                  : g.startsWith('MX')
                    ? 'smg'
                    : 'rifle') +
          '_' +
          (variant % 3);
  }
  if (['blockHit137', 'break122', 'block'].includes(type)) {
    const surface = [
      'stone',
      'wood',
      'metal',
      'earth',
      'grass',
      'sand',
      'snow',
      'glass',
      'water',
      'gravel'
    ].includes(gun)
      ? gun
      : 'stone';
    return (type === 'break122' ? 'break137' : 'blockHit137') + '_' + surface + '_' + (variant % 3);
  }
  if (type === 'bulletImpact' && gun === 'gravel') return 'blockHit137_gravel_' + (variant % 3);
  if (type === 'impact' || type === 'block' || type === 'bulletImpact') {
    const surface = [
      'stone',
      'wood',
      'metal',
      'earth',
      'grass',
      'sand',
      'snow',
      'glass',
      'water',
      'gravel'
    ].includes(gun)
      ? gun
      : 'stone';
    return (type === 'bulletImpact' ? 'bulletImpact' : 'impact') + '_' + surface + '_' + (variant % 3);
  }
  if (type === 'blast134') return 'blast136_' + blastGroup(gun) + '_' + (variant % 3);
  if (type === 'rocket1101')
    return 'launch136_' + (['lx10', 'lx60', 'lx80'].includes(gun) ? gun : 'lx10') + '_' + (variant % 3);
  if (type === 'grenadeBounce136')
    return (
      'grenadeBounce136_' +
      (['stone', 'wood', 'metal', 'earth', 'grass', 'sand', 'snow', 'glass', 'water'].includes(gun)
        ? gun
        : 'stone') +
      '_' +
      (variant % 3)
    );
  if (type === 'characterImpact') {
    const region = String(gun).split(':')[0];
    return (
      'body136_' + (['head', 'arm', 'leg', 'armor'].includes(region) ? region : 'body') + '_' + (variant % 3)
    );
  }
  if (type === 'hitMarker') return 'hitMarker_' + (['head', 'kill'].includes(gun) ? gun : 'hit');
  if (type === 'knife' || type === 'dig125') {
    const g = String(gun).toUpperCase(),
      id = type === 'dig125' ? 'BX06' : g === 'HANDS' ? 'hands' : /^BX(?:0[1-9]|1[01])$/.test(g) ? g : 'BX01';
    return 'swing138_' + id + '_' + (variant % 3);
  }
  if (type === 'grenadePin124') return 'grenadePin138_' + (variant % 3);
  if (type === 'throw' || type === 'grenadeThrow124') return 'grenadeThrow138_' + (variant % 3);
  if (type === 'gearDraw138' || type === 'draw157') {
    const k = String(gun).toUpperCase(),
      alias = {
        SIDEARM: 'PX05',
        PISTOL: 'PX05',
        KNIFE: 'BX01',
        SHOVEL: 'BX06',
        GRENADE: 'GX01',
        SPECIAL: 'LX10',
        GEAR: 'MEDKIT'
      },
      key = 'draw243_' + (alias[k] || k);
    return k === 'NONE' ? null : Object.hasOwn(foleyManifest, key) ? key : 'draw243_KX12';
  }
  return Object.hasOwn(foleyManifest, type) ? type : null;
}
