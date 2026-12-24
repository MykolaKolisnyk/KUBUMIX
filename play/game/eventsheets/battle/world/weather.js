// Погодні ефекти.

'use strict';

// Використовуємо спільну ознаку зимової карти winterScene(), як і освітлення.
const snowWeather = {
  world: null,
  map: -1,
  now: 0,
  clock: 0,
  credit: 0,
  nearCredit: 0,
  flakes: [],
  strength: 0,
  columns: new Map(),
  roofWorld: null,
  roofSize: 0,
  roofHeight: 0,
  roofRevision: -1
};
const snowEase = (x) => {
  x = Math.max(0, Math.min(1, x));
  return x * x * (3 - 2 * x);
};
function snowStrength(t) {
  const gust = 0.88 + 0.08 * Math.sin(t * 0.19) + 0.04 * Math.sin(t * 0.71);
  return Math.max(0.68, Math.min(1, gust));
}
function snowCap(soft, quality, density) {
  return Math.floor((soft ? 190 : [250, 420, 760, 1100][quality] ?? 420) * density);
}
function snowEnabled() {
  return (
    cfg.snow !== false && winterScene() && ['play', 'chat', 'pause'].includes(state)
  );
}
function getSnowDensity() {
  const v = Number(cfg.snowDensity ?? 1);
  return Number.isFinite(v) ? Math.max(0.25, Math.min(1, v)) : 1;
}
function clearSnowWeather() {
  Object.assign(snowWeather, { world: null, map: -1, now: 0, clock: 0, credit: 0, nearCredit: 0, strength: 0 });
  snowWeather.flakes.length = 0;
  snowWeather.columns.clear();
  snowWeather.roofWorld = null;
  snowWeather.roofRevision = -1;
}
function resetSnow() {
  clearSnowWeather();
  snowWeather.world = blocks;
  snowWeather.map = mapIndex;
}
// Заміна світу або масова зміна поза set() потребує повного очищення.
function syncSnowRoofCache() {
  const S = snowWeather;
  if (S.roofWorld === blocks && S.roofSize === N && S.roofHeight === H && S.roofRevision === voxelMutation) return;
  S.columns.clear();
  S.roofWorld = blocks;
  S.roofSize = N;
  S.roofHeight = H;
  S.roofRevision = voxelMutation;
}

// set() викликає цей обробник лише після фактичної зміни вокселя.
// Блоки під найвищим зайнятим вокселем не змінюють висоту даху.
function invalidateSnowRoof(x, y, z, material) {
  const S = snowWeather;
  if (!S.columns.size) return;
  if (S.roofWorld !== blocks || S.roofSize !== N || S.roofHeight !== H || S.roofRevision !== voxelMutation - 1) {
    syncSnowRoofCache();
    return;
  }
  const key = x + z * N, roof = S.columns.get(key);
  if (roof !== undefined && ((material && y >= roof) || (!material && y === roof - 1))) S.columns.delete(key);
  S.roofRevision = voxelMutation;
}

function snowRoof(x, z) {
  syncSnowRoofCache();
  const S = snowWeather, key = x + z * N, hit = S.columns.get(key);
  if (hit !== undefined) return hit;
  let roof = 0;
  for (let y = H - 1; y >= 0; y--)
    if (get(x, y, z)) {
      roof = y + 1;
      break;
    }
  if (S.columns.size > 4096) S.columns.clear();
  S.columns.set(key, roof);
  return roof;
}
function snowAlpha(f, eye) {
  const dist = Math.hypot(f.x - eye[0], f.y - eye[1], f.z - eye[2]);
  return (
    f.opacity *
    snowWeather.strength *
    snowEase(f.age / 0.36) *
    snowEase((f.life - f.age) / 1.5) *
    snowEase((dist - 0.12) / 0.50) *
    (f.near ? snowEase((7.5 - dist) / 2) : snowEase((24 - dist) / 6))
  );
}
// Сніжинки народжуються в координатах світу, а не рухаються разом із камерою.
// Ближня зона має власний бюджет, тому заповнюється навіть коли дальня вже повна.
function spawnSnowFlake(eye, near) {
  const angle = Math.random() * Math.PI * 2,
    // Рівномірний розподіл за площею: ближній циліндр проти дальньої зони.
    r = near ? Math.sqrt(0.04 + Math.random() * 25) : 0.85 + Math.sqrt(Math.random()) * 17,
    x = eye[0] + Math.cos(angle) * r,
    z = eye[2] + Math.sin(angle) * r;
  if (x < 0.2 || z < 0.2 || x >= N - 0.2 || z >= N - 0.2) return false;
  const cellX = Math.floor(x), cellZ = Math.floor(z),
    roof = snowRoof(cellX, cellZ),
    lower = Math.max(roof + 0.12, eye[1] - (near ? 1.8 : 2.5)),
    upper = eye[1] + (near ? 3.2 : 8);
  if (lower >= upper - 0.4) return false;
  const r0 = Math.random();
  snowWeather.flakes.push({
    x, y: lower + Math.random() * (upper - lower), z,
    cellX, cellZ, roof, roofAt: snowWeather.clock, near,
    s: near ? 0.024 + r0 * r0 * 0.043 : 0.029 + r0 * r0 * 0.055,
    v: 0.44 + r0 * 0.68 + Math.random() * 0.20,
    phase: Math.random() * 6.283,
    freq: 0.7 + Math.random() * 1.5,
    opacity: 0.52 + Math.random() * 0.43,
    age: 0,
    life: near ? 8 + Math.random() * 6 : 15 + Math.random() * 13
  });
  return true;
}
function drawSnow(eye, yaw = 0, pitch = 0, zoom = 1, roll = 0) {
  const S = snowWeather,
    now = performance.now();
  if (S.world !== blocks || S.map !== mapIndex) resetSnow();
  const dt = S.now ? Math.min(0.12, Math.max(0, (now - S.now) / 1000)) : 0;
  S.now = now;
  if (winterScene() && ['play', 'chat'].includes(state)) S.clock += dt;
  if (!snowEnabled()) {
    S.flakes.length = 0;
    S.credit = S.nearCredit = 0;
    S.strength = 0;
    S.columns.clear();
    return;
  }
  S.strength = snowStrength(S.clock);
  const cap = snowCap(false, cfg.quality, getSnowDensity());
  if (S.flakes.length > cap) S.flakes.splice(0, S.flakes.length - cap);
  const target = Math.floor(cap * S.strength),
    nearTarget = Math.floor(target * 0.15),
    farTarget = target - nearTarget;
  if (state !== 'pause') {
    const windX = 0.2 + 0.17 * Math.sin(S.clock * 0.19) + 0.11 * Math.sin(S.clock * 0.73),
      windZ = 0.1 * Math.cos(S.clock * 0.27);
    // Один прохід по частинках; ближні невидимі після виходу з радіуса плавно
    // згасають і звільняють місце для снігу попереду рухомого гравця.
    let surviving = 0, nearCount = 0, farCount = 0;
    for (let i = 0; i < S.flakes.length; i++) {
      const f = S.flakes[i];
      f.age += dt;
      f.y -= f.v * dt;
      f.x += (windX + 0.21 * Math.sin(S.clock * f.freq + f.phase)) * dt;
      f.z += (windZ + 0.18 * Math.cos(S.clock * f.freq * 0.8 + f.phase)) * dt;
      const dx = f.x - eye[0], dy = f.y - eye[1], dz = f.z - eye[2];
      if (
        f.age >= f.life ||
        f.y < 0 ||
        dx * dx + dy * dy + dz * dz > (f.near ? 7.5 * 7.5 : 27 * 27) ||
        f.x < 0 || f.z < 0 || f.x >= N || f.z >= N
      ) continue;
      const cx = Math.floor(f.x), cz = Math.floor(f.z);
      if (cx !== f.cellX || cz !== f.cellZ || S.clock - f.roofAt > 0.5) {
        f.cellX = cx;
        f.cellZ = cz;
        f.roof = snowRoof(cx, cz);
        f.roofAt = S.clock;
      }
      if (f.y < f.roof + 0.035 || get(cx, Math.floor(f.y), cz)) continue;
      S.flakes[surviving++] = f;
      if (f.near) nearCount++;
      else farCount++;
    }
    S.flakes.length = surviving;
    // Загальна межа як у V292; не збільшуємо кількість частинок Ultra.
    // Навіть під дахом невдалі ближні спроби не витрачають дальній бюджет.
    S.nearCredit = Math.min(16, S.nearCredit + dt * cap * 0.28);
    S.credit = Math.min(48, S.credit + dt * cap * 0.82);
    while (S.nearCredit >= 1 && nearCount < nearTarget && S.flakes.length < target) {
      S.nearCredit--;
      if (spawnSnowFlake(eye, true)) nearCount++;
    }
    while (S.credit >= 1 && farCount < farTarget && S.flakes.length < target) {
      S.credit--;
      if (spawnSnowFlake(eye, false)) farCount++;
    }
    if (nearCount >= nearTarget || S.flakes.length >= target) S.nearCredit = Math.min(S.nearCredit, 1);
    if (farCount >= farTarget || S.flakes.length >= target) S.credit = Math.min(S.credit, 1);
  }
}
const snowPacked=new Float32Array(1100*6);
function collectSnowInstances(eye) {
  if (!snowEnabled() || snowWeather.world !== blocks || snowWeather.map !== mapIndex ||
      !snowWeather.flakes.length || !snowWeather.strength) return snowPacked.subarray(0,0);
  const data=snowPacked;
  let count=0;
  for(const f of snowWeather.flakes){
    const a=snowAlpha(f,eye);
    if(a>.01){
      data[count++]=f.x;data[count++]=f.y;data[count++]=f.z;
      data[count++]=f.s*2;data[count++]=a;data[count++]=f.phase+snowWeather.clock*.24;
    }
  }
  return data.subarray(0,count);
}
