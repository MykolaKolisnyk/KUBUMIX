// Оптимізація відображення груп персонажів.

'use strict';

const crowdPerformanceState = {
  nodes: 4200,
  routes: 8,
  think: 12,
  heavy: false,
  renderHeavy: false,
  aiBudget: false,
  full: new Set(),
  frames: 0,
  renderMs: 0,
  simMs: 0,
  poseHits: 0,
  poseBuilds: 0,
  nearActors: 0, combatPressure: false, cpuMean: 0, smoothNear: false
};
window.crowdPerformanceStatus = () => ({
  bots: bots.length, renderHeavy: crowdPerformanceState.renderHeavy, detailed: crowdPerformanceState.full.size, heavy: crowdPerformanceState.heavy,
  simulationMs: crowdPerformanceState.simMs, worldRenderMs: crowdPerformanceState.renderMs, lod: perfPerformance.level,
  poseCacheHits: crowdPerformanceState.poseHits, poseCacheBuilds: crowdPerformanceState.poseBuilds,
  nearActors: crowdPerformanceState.nearActors, combatPressure: crowdPerformanceState.combatPressure,
  frameP95Ms: typeof frameTiming !== "undefined" ? frameTiming.p95 : null
});
let crowdOwner = null;
const crowdFrameBase = frame;
frame = function (now) {
  if (player && player !== crowdOwner && state === 'play') {
    crowdOwner = player;
    if (!netActive && bots.length >= 24 && perf.auto) {
      perfPerformance.level = Math.max(1, perfPerformance.level);
    }
  }
  crowdPerformanceState.heavy = !!player && bots.length >= 8;
  // Навіть бій на вісім місць із сімома ботами може синхронізувати дорогі пошуки A*. Обмежуємо загальну роботу за кадр без зміни візуального LOD.
  crowdPerformanceState.aiBudget = crowdPerformanceState.heavy || (!!player && !netActive && bots.length > 0);
  crowdPerformanceState.nodes = perfPerformance.level >= 2 ? 700 : crowdPerformanceState.heavy ? 1100 : 1600;
  crowdPerformanceState.routes = perfPerformance.level >= 2 ? 1 : 2;
  crowdPerformanceState.think = perfPerformance.level >= 2 ? 2 : 3;
  crowdPerformanceState.gear = 1;
  crowdPerformanceState.simMs = 0;
  crowdPerformanceState.poseHits = crowdPerformanceState.poseBuilds = 0;
  const r = crowdFrameBase(now);
  crowdPerformanceState.frames++;
  return r;
};
const crowdUpdateBase = update;
update = function (dt) {
  const t = performance.now();
  try {
    return crowdUpdateBase(dt);
  } finally {
    crowdPerformanceState.simMs += performance.now() - t;
  }
};

const crowdDrawBase = drawWorld;
let actorLodCamera = null,
  lodOwner = null,
  lodPrevious = new Set(),
  actorVisibilityFrame = null,
  crowdPoses = new WeakMap(), shadowCrowdPoses = new WeakMap();
function clearCrowdBattle() {
  crowdOwner = null;
  lodOwner = null;
  actorLodCamera = null;
  actorVisibilityFrame = null;
  lodPrevious.clear();
  crowdPerformanceState.full.clear();
  crowdPoses = new WeakMap();
  shadowCrowdPoses = new WeakMap();
  crowdPerformanceState.heavy = false;
  crowdPerformanceState.renderHeavy = false;
  crowdPerformanceState.aiBudget = false;
  crowdPerformanceState.cpuMean = crowdPerformanceState.nearActors = 0;
  crowdPerformanceState.combatPressure = false;
  crowdPerformanceState.smoothNear = false;
}
// За обмеженого бюджету деталей залишаємо найкращі сталі кандидати. Однакові оцінки зберігають порядок персонажів.
function keepActorDetail(list, b, score, limit) {
  if (limit <= 0 || (list.length >= limit && score >= list[list.length - 1].score)) return;
  let i = Math.min(list.length, limit - 1);
  while (i > 0 && score < list[i - 1].score) {
    list[i] = list[i - 1];
    i--;
  }
  list[i] = { b, score };
}
function chooseActorDetail(actors, eye, near, far, limit, previous, visible, spectator, capped = false) {
  const selected = new Set(),
    close = [],
    medium = [];
  // Найближчі цілі лишаються детальними, інші переходять на наявну компактну геометрію.
  const nearBudget = crowdPerformanceState.combatPressure || capped ? 2 : 3;
  for (const b of actors) {
    if (b.dead || b.awaitingDeployment) continue;
    const d2 = (b.x - eye[0]) ** 2 + (b.y + 1 - eye[1]) ** 2 + (b.z - eye[2]) ** 2;
    const keep = previous.has(b),
      nearLimit = near * (keep ? 1.1 : 1),
      farLimit = far * (keep ? 1.12 : 1);
    if (b === spectator) {
      selected.add(b);
      continue;
    }
    // Не запускаємо перевірку видимості за межами обох зон деталізації.
    const nearEnough = d2 <= nearLimit * nearLimit, farEnough = d2 <= farLimit * farLimit;
    if ((!nearEnough && !farEnough) || !visible(b)) continue;
    if (nearEnough) {
      const score = d2 * (keep ? 0.9 : 1);
      keepActorDetail(close, b, score, nearBudget);
      continue;
    }
    if (farEnough) keepActorDetail(medium, b, d2 * (keep ? 0.82 : 1), limit);
  }
  // Скупчення близьких заражених не повинне вимагати всіх деталізованих скінів в одному кадрі.
  for (let i = 0; i < Math.min(nearBudget, close.length); i++) selected.add(close[i].b);
  for (let i = 0; i < Math.min(limit, medium.length, Math.max(0, 4 - selected.size)); i++) selected.add(medium[i].b);
  return selected;
}
// Кешуємо візуальну позу, не симуляцію. Зміна спорядження або життя негайно оновлює модель.
function crowdPoseInterval(compact,d2,magnification,pressure,smoothNear,shadowOnly) {
  if(compact)return d2>(20*magnification)**2?100:d2<64?50:75;
  if(pressure)return 45;
  // Лише видимі близькі детальні актори за достатнього запасу кадру.
  return smoothNear&&!shadowOnly&&d2<=36?16:33;
}
function drawCrowdActor(b) {
  const camera = actorLodCamera;
  const poses = actorShadowOnly ? shadowCrowdPoses : crowdPoses;
  const d2 = camera ? (b.x - camera.eye[0]) ** 2 + (b.y + 1 - camera.eye[1]) ** 2 +
    (b.z - camera.eye[2]) ** 2 : 0;
  if (!camera || b === spectatorCombatModels ||
      b.dead || b.awaitingDeployment) {
    poses.delete(b);
    return soldier(b);
  }
  const now = camera.now,
    compact = crowdPerformanceState.renderHeavy && !crowdPerformanceState.full.has(b),
    // Зміна пострілу, предмета, спорядження або стану життя негайно оновлює позу.
    key = [compact, netActive, modeIndex, b.spawn, b.life51, b.team, b.role, b.cls, b.primaryWeaponClass, b.outfit, b.zombie,
      b.infectedAppearance, b.infectedTeam, b.helmet, b.helmetType, b.vest, b.vestType,
      b.slot, b.renderSlot147, b.side110, b.knife123, b.finish110, b.sideFinish110,
      b.optic116, b.sideOptic116, b.specialKind147, b.grenadeKind147,
      b.digSwing, b.zSwing, now < (b.digUntil || 0), b.throwAt, b.throwKind,
      b.minePlace149?.at, b.heavyShot71?.at, !!b.reloading, !!b.reload, b.reloadSlot, b.aiming103,
      b.landingSequence, cfg.quality, cfg.textures ].join('|'),
    interval = crowdPoseInterval(compact,d2,camera.magnification,crowdPerformanceState.combatPressure,crowdPerformanceState.smoothNear,actorShadowOnly),
    data = dynamic.data,
    cached = poses.get(b);
  // Постріл не змушує перебудовувати весь скелет поза бюджетом кадру;
  // спалахи, трасери, пошкодження й звуки працюють окремо без затримки.
  if (cached && cached.key === key && now >= cached.at && now < cached.next &&
      Math.abs(b.y - cached.y) < (compact ? 0.45 : 0.16) &&
      Math.hypot(b.x - cached.x, b.z - cached.z) < (compact ? 0.9 : 0.32) &&
      Math.abs((b.crouchAmount || 0) - cached.crouch) < (compact ? 0.12 : 0.04) &&
      Math.abs(Math.atan2(Math.sin((b.yaw || 0) - cached.yaw), Math.cos((b.yaw || 0) - cached.yaw))) < (compact ? 0.35 : 0.15) &&
      Math.abs((b.pitch || 0) - cached.pitch) < (compact ? 0.25 : 0.12)) {
    const begin = data.length, v = cached.vertices,
      dx = b.x - cached.x, dy = b.y - cached.y, dz = b.z - cached.z;
    // Переміщення плавне за частотою кадрів, артикуляція кінцівок використовує короткі вибірки поз.
    // Щит читає вихідні вершини до upload, тому його актор зберігає
    // звичайний шлях. Інші готові пози минають проміжний JS-масив.
    if (shieldLeft(b) <= 0 && queueDynamicPose(cached, dx, dy, dz)) {
      crowdPerformanceState.poseHits++;
      return;
    }
    for (let i = 0; i < v.length; i += 9)
      data.push(v[i] + dx, v[i + 1] + dy, v[i + 2] + dz,
        v[i + 3], v[i + 4], v[i + 5], v[i + 6], v[i + 7], v[i + 8]);
    appendMaterialUV(data, begin, cached.uv);
    crowdPerformanceState.poseHits++;
    return;
  }
  const start = data.length;
  soldier(b);
  crowdPerformanceState.poseBuilds++;
  const end = data.length;
  if (end <= start || end - start > (compact ? 180000 : 450000) || (end - start) % 9 !== 0) {
    poses.delete(b);
    return;
  }
  // Розносимо перше оновлення в часі, щоб нові видимі групи не перебудовувалися в одному кадрі.
  const phase = cached ? 1 : 0.4 + 0.6 * ((crowdPerformanceState.poseBuilds % 7) / 6);
  const vertices = cached?.vertices.length === end - start ? cached.vertices : new Float32Array(end - start);
  for (let i = start; i < end; i++) vertices[i - start] = data[i];
  poses.set(b, { key, shotAt: b.shotAt152, at: now, next: now + interval * phase, x: b.x, y: b.y, z: b.z,
    yaw: b.yaw || 0, pitch: b.pitch || 0, crouch: b.crouchAmount || 0, vertices,
    uv: captureMaterialRange(data, start, end, cached?.uv) });
}

const actorVisibleBase = actorVisible,
  occlusion = new WeakMap();
function actorVisibilityCompute(b, eye, yaw, pitch, zoom) {
  if (!actorVisibleBase(b, eye, yaw, pitch, zoom)) return false;
  if (!crowdPerformanceState.heavy || !player || (state === 'teamselect' && !battleRedeploy)) return true;
  const d = Math.hypot(b.x - eye[0], b.y + 1 - eye[1], b.z - eye[2]);
  if (d < 8) return true;
  const now = performance.now(),
    prev = occlusion.get(b);
  if (
    prev &&
    prev.rev === voxelMutation &&
    now - prev.at < 125 &&
    Math.hypot(b.x - prev.x, b.y - prev.y, b.z - prev.z) < 0.35 &&
    Math.hypot(eye[0] - prev.ex, eye[1] - prev.ey, eye[2] - prev.ez) < 0.35
  )
    return prev.visible;
  const dx = b.x - eye[0],
    dz = b.z - eye[2],
    l = Math.hypot(dx, dz) || 1,
    sx = (-dz / l) * 0.34,
    sz = (dx / l) * 0.34;
  let visible = false;
  for (let i = 0; i < 4; i++) {
    const x = i === 1 ? b.x + sx : i === 2 ? b.x - sx : b.x,
      y = b.y + (i === 0 ? 1.62 : i === 3 ? 0.3 : 1.02),
      z = i === 1 ? b.z + sz : i === 2 ? b.z - sz : b.z,
      X = x - eye[0],
      Y = y - eye[1],
      Z = z - eye[2],
      dist = Math.hypot(X, Y, Z);
    if (dist < 1 || ray(...eye, X / dist, Y / dist, Z / dist, dist).t >= dist - 0.32) {
      visible = true;
      break;
    }
  }
  occlusion.set(b, {
    rev: voxelMutation,
    at: now,
    x: b.x,
    y: b.y,
    z: b.z,
    ex: eye[0],
    ey: eye[1],
    ez: eye[2],
    visible
  });
  return visible;
}
actorVisible = function (b, eye, yaw, pitch, zoom) {
  const f = actorVisibilityFrame;
  if (!f || f.eye !== eye || f.yaw !== yaw || f.pitch !== pitch || f.zoom !== zoom || f.rev !== voxelMutation)
    return actorVisibilityCompute(b, eye, yaw, pitch, zoom);
  if (f.values.has(b)) {
    visibilityStats.reused++;
    return f.values.get(b);
  }
  const visible = actorVisibilityCompute(b, eye, yaw, pitch, zoom);
  f.values.set(b, visible);
  visibilityStats.tested++;
  return visible;
};
const visibilityStats = { tested: 0, reused: 0 };

drawWorld = function (eye, yaw, pitch, zoom, roll = 0) {
  const t = performance.now();
  actorVisibilityFrame = { eye, yaw, pitch, zoom, rev: voxelMutation, values: new Map() };
  if (lodOwner !== player) {
    lodOwner = player;
    lodPrevious.clear();
  }
  const active = (state !== 'teamselect' || !!battleRedeploy) && state !== 'menu' && !!player;
  // AI, мережеві знімки та аудіо не змінюємо. На Low навіть чотири
  // близькі бійці можуть вимагати надто багато CPU-геометрії.
  let close = 0;
  if (active) for (const b of bots) {
    if (b.dead || b.awaitingDeployment) continue;
    if ((b.x - eye[0]) ** 2 + (b.y + 1 - eye[1]) ** 2 + (b.z - eye[2]) ** 2 <= 13 ** 2) close++;
  }
  crowdPerformanceState.nearActors = close;
  // Гістерезис не дозволяє перемикати деталізацію щокадру під час перестрілки.
  const cpu = crowdPerformanceState.renderMs + crowdPerformanceState.simMs;
  crowdPerformanceState.cpuMean += (Math.min(80, cpu) - crowdPerformanceState.cpuMean) * 0.18;
  crowdPerformanceState.combatPressure = active && close >= 3 &&
    (crowdPerformanceState.combatPressure ? crowdPerformanceState.cpuMean > 10 : crowdPerformanceState.cpuMean > 16);
  crowdPerformanceState.renderHeavy = active && bots.length > 0;
  // Гістерезис зберігає попередній режим між 8 та 11 мс;
  // при навантаженні повертаємо існуючі інтервали без погіршення.
  crowdPerformanceState.smoothNear=active&&close<=2&&cfg.quality>0&&perfPerformance.level===0&&
    !crowdPerformanceState.combatPressure&&crowdPerformanceState.cpuMean<(crowdPerformanceState.smoothNear?11:8);
  if (active) {
    const level = perfPerformance.level,
      low = cfg.quality === 0,
      magnification = Math.max(1, zoom || 1);
    const near = (level >= 2 || low ? 5.5 : cfg.quality >= 2 ? 12 : 8) * Math.min(2.5, magnification),
      far = (crowdPerformanceState.renderHeavy ? 19 : cfg.quality >= 2 ? 26 : 20) * magnification;

    const large = bots.length >= 24;
    const cap = crowdPerformanceState.renderHeavy && (large || level >= 2 || low || crowdPerformanceState.combatPressure);
    const limit = crowdPerformanceState.renderHeavy
      ? level >= 2 || low || crowdPerformanceState.combatPressure
        ? 2
        : large
          ? 5
          : 3
      : level >= 2
        ? 3
        : cfg.quality >= 2
          ? 6
          : 4;
    const selected = chooseActorDetail(
      bots,
      eye,
      near,
      far,
      limit,
      lodPrevious,
      (b) => actorVisible(b, eye, yaw, pitch, zoom),
      spectatorCombatModels,
      cap
    );
    crowdPerformanceState.full = lodPrevious = selected;
    actorLodCamera = { eye, now: t, near2: near * near, far2: far * far, magnification };
  } else {
    crowdPerformanceState.full = new Set();
    lodPrevious.clear();
  }
  try {
    return crowdDrawBase(eye, yaw, pitch, zoom, roll);
  } finally {
    actorLodCamera = null;
    actorVisibilityFrame = null;
    crowdPerformanceState.renderMs = performance.now() - t;
  }
};

const updateHudBeforeCrowdThrottling = updateHUD;
let crowdHudLastUpdate = -Infinity,
  crowdHudRenderKey = '',
  hudPlayer = null;
updateHUD = function () {
  if (!player) return updateHudBeforeCrowdThrottling();
  const now = performance.now(),
    key = [
      state,
      player.spawn,
      !!player.dead,
      !!player.awaitingDeployment,
      Math.ceil(player.hp),
      Math.ceil(player.armor),
      slot,
      !!aim,
      mag[slot - 1],
      !!reload,
      onlineWarmup()
    ].join('|');
  if (player === hudPlayer && key === crowdHudRenderKey && now - crowdHudLastUpdate < 40) return;
  hudPlayer = player;
  crowdHudRenderKey = key;
  crowdHudLastUpdate = now;
  return updateHudBeforeCrowdThrottling();
};
