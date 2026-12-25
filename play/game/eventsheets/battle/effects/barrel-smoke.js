// Ефект диму від ствола.

'use strict';

const barrelHeat = new WeakMap(),
  barrelPuffs = [];
let smokeCanvas = uiElement('canvas', 'ui-barrelSmoke-smokeCanvas-canvas'),
  smokeCtx = smokeCanvas.getContext('2d');
smokeCanvas.id = 'barrelSmoke';
document.body.append(smokeCanvas);
// Обираємо позначений канал ствола, а не приціл, затвор чи декоративну насадку.
const muzzlePartCache = new WeakMap();
function findMuzzleMeshPart(mesh) {
  // Кешуємо тільки стабілізовані моделі з незмінною геометрією.
  // Підготовлені анімовані або тимчасові масиви не потрапляють у кеш.
  const stable = typeof stableWeaponMeshes !== 'undefined' && stableWeaponMeshes.get(mesh) === mesh;
  if (stable) {
    const cached = muzzlePartCache.get(mesh);
    if (cached !== undefined) return cached;
  }
  let tagged = null,
    fallback = null;
  for (const g of mesh) {
    if (g.muzzle243) {
      if (
        !tagged ||
        g.muzzle243 > tagged.muzzle243 ||
        (g.muzzle243 === tagged.muzzle243 && g.x + g.w > tagged.x + tagged.w)
      )
        tagged = g;
    } else if (
      !g.sightSprintEffect &&
      !String(g.shape).startsWith('paint') &&
      !['mag', 'grip', 'cylinder'].includes(g.motionPart) &&
      g.h >= 0.025 &&
      g.d >= 0.025 &&
      Math.abs(g.z + g.d * 0.5) < 0.07 &&
      g.y < 0.27 &&
      g.y + g.h > -0.04
    ) {
      if (!fallback || g.x + g.w > fallback.x + fallback.w) fallback = g;
    }
  }
  const result = tagged || fallback;
  if (stable) muzzlePartCache.set(mesh, result);
  return result;
}
// Та сама позиція та вісь деталі, які передано рендереру, включно з анімацією.
function getMuzzleMeshPose(part, center, axes, scale) {
  return { point: vadd(center, vmul(axes[0], part.w * scale * 0.5 + 0.001)), forward: axes[0] };
}
// Резервна координата для трасера, якщо модель не намальовано в поточному кадрі.
function muzzleBarrelSmoke(mesh) {
  const part = findMuzzleMeshPart(mesh);
  return part ? [part.x + part.w + 0.001, part.y + part.h * 0.5, part.z + part.d * 0.5] : null;
}
function heatBarrelSmoke(a, key, shot, now) {
  let h = barrelHeat.get(a);
  if (!h || h.spawn !== a.spawn) {
    h = { spawn: a.spawn, items: new Map() };
    barrelHeat.set(a, h);
  }
  let item = h.items.get(key);
  if (!item) {
    item = { heat: 0, time: now, shot: -1e8, emit: -1e8 };
    h.items.set(key, item);
  }
  item.heat *= Math.exp(-Math.max(0, now - item.time) / 2400);
  item.time = now;
  if (Number.isFinite(shot) && shot > item.shot && now - shot < 450) {
    item.heat = Math.min(14, item.heat + 1);
    item.shot = shot;
  }
  return item;
}
function puffBarrelSmoke(a, key, shot, point, forward, local) {
  if (
    cfg.effects === false ||
    cfg.muzzleSmoke === false ||
    !a ||
    a.dead ||
    !point ||
    !(state === 'play' || state === 'chat' || (!local && state === 'spectate'))
  )
    return;
  let now = performance.now(),
    h = heatBarrelSmoke(a, key, shot, now);
  if (h.heat < 3.5 || now - h.emit < Math.max(85, 230 - h.heat * 13)) return;
  h.emit = now;
  barrelPuffs.push({
    point: point.slice(),
    v: forward.map((v, i) => v * 0.13 + (i === 1 ? 0.38 : 0) + (Math.random() - 0.5) * 0.07),
    local,
    born: now,
    life: 780 + Math.random() * 400,
    size: 0.024 + Math.random() * 0.014
  });
  if (barrelPuffs.length > 96) barrelPuffs.splice(0, barrelPuffs.length - 96);
}
// Локальний дим бере ту саму анімовану точку, що і полум’я.
let localTracerMuzzle = null;
function clearLocalCameraEffects(){
  localTracerMuzzle=null;
  for(let i=barrelPuffs.length-1;i>=0;i--)if(barrelPuffs[i].local)barrelPuffs.splice(i,1);
  for(let i=muzzleFlashes.length-1;i>=0;i--)if(muzzleFlashes[i].local)muzzleFlashes.splice(i,1);
}
function viewMuzzle(pose, type) {
  // Remember the actual animated model point even when the smoke is disabled
  // or the player is aiming. World rendering precedes the viewmodel pass.
  if (pose && slot >= 1 && slot <= 2 && player && !player.dead)
    localTracerMuzzle = { frame: tracerFrame, actor: player, spawn: player.spawn,
      slot, point: pose.point, left: !!cfg.leftHand };
  if (!pose || slot > 2 || slot < 1 || aim || (firstPersonMotionState.ads || 0) > 0.08) return;
  const key = slot === 2 ? 'side:' + ownedEquipmentState.side : 'primary:' + type;
  puffBarrelSmoke(
    player,
    key,
    shotSlot === slot ? shotAtWeaponFinishes : undefined,
    pose.point,
    pose.forward,
    true
  );
}
// Спалах інших бійців використовує саме намальований ствол, незалежно від LOD.
function worldMuzzle(info, pose) {
  const a = actorEquipment;
  if (
    !pose ||
    !a ||
    a === player ||
    a.corpseChamferedMesh ||
    a.dead ||
    (info.kind !== 'primary' && info.kind !== 'side')
  )
    return;
  const s = info.kind === 'side' ? 2 : 1,
    own = a === player,
    tracking = tracerActors.has(a),
    fired = own ? shotSlot === s && Number.isFinite(shotAtWeaponFinishes) :
      a.shotSpawn152 === a.spawn && a.shotSlot152 === s,
    firedAt = own ? shotAtWeaponFinishes : a.shotAt152;
  if (!tracking && !fired) return;
  const { point, forward } = pose;
  if (tracking) muzzleTracer.set(a, { frame: tracerFrame, spawn: a.spawn, slot: s, point });
  if (fired) {
    puffBarrelSmoke(a, info.kind + ':' + info.type, firedAt, point, forward, false);
    queueMuzzle(
      point,
      performance.now() - firedAt,
      info.kind === 'side' ? 0.13 : /^VX|^EX/.test(info.type) ? 0.24 : 0.18,
      false,
      info.kind === 'side' ? info.variant : info.type,
      forward,
      firedAt
    );
  }
}
// Межі намальованого шару ефектів за власною моделлю та руками.
let overlayBounds = null;
const overlayStats = { frames: 0, masked: 0, triangles: 0, emitted: 0, skipped: 0 };
window.combatOverlayStatus = () => ({ ...overlayStats });
function markOverlay(x, y, rx, ry = rx) {
  const b = overlayBounds;
  if (!b || !Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(rx) || !Number.isFinite(ry)) return;
  // Запас для антиаліасингу, обертання та країв текстури.
  b.left = Math.min(b.left, x - rx - 3);
  b.top = Math.min(b.top, y - ry - 3);
  b.right = Math.max(b.right, x + rx + 3);
  b.bottom = Math.max(b.bottom, y + ry + 3);
}
const blastClouds = [],
  muzzleFlashes = [];
const blastTextures = {};
for (const name of ['fire', 'smoke', 'pulse']) {
  const image = new Image();
  image.src = 'game/assets/effects/textures/blast-' + name + '.png?v=2.0.540-v337';
  blastTextures[name] = image;
}
// Статичні спрайти світіння, диму та відблисків запечені в PNG-атласі.
const combatFXTile = 128, combatFXColumns = 6;
const combatFXSlots = Object.freeze({
  'blast-flash': 0,
  'blast-pulse-fallback': 1,
  'blast-smoke-fallback': 2,
  'blast-fire-fallback': 3,
  'barrel-smoke': 4,
  'terrain-dust-mask': 5,
  'sun-halo-summer': 6,
  'sun-halo-winter': 7,
  'lens-violet': 8,
  'lens-blue': 9,
  'lens-amber': 10,
  'muzzle-hue-25': 11,
  'muzzle-hue-28': 12,
  'muzzle-hue-30': 13,
  'muzzle-hue-31': 14,
  'muzzle-hue-32': 15,
  'muzzle-hue-33': 16,
  'muzzle-hue-34': 17,
  'muzzle-hue-35': 18,
  'muzzle-hue-36': 19,
  'muzzle-hue-37': 20,
  'muzzle-hue-38': 21,
  'muzzle-hue-39': 22,
  'muzzle-hue-40': 23
});
const combatFXAtlas = new Image();
combatFXAtlas.src = 'game/assets/effects/textures/combat-effects-atlas.png?v=2.0.540-v337';
const muzzleFlameAtlas = new Image();
muzzleFlameAtlas.src = 'game/assets/effects/textures/muzzle-flame-atlas.png?v=20261225-801';
function muzzleFlameReady() {
  return muzzleFlameAtlas.complete && muzzleFlameAtlas.naturalWidth === 1024 && muzzleFlameAtlas.naturalHeight === 384;
}
function combatFXReady() {
  return combatFXAtlas.complete && combatFXAtlas.naturalWidth === 768 && combatFXAtlas.naturalHeight === 512;
}
// Накладаємо готову фактуру; позиція, масштаб, прозорість і змішування належать рушію.
function paintCombatFX(c, name, x, y, w, h) {
  const i = combatFXSlots[name], t = combatFXTile;
  if (!combatFXReady() || !Number.isInteger(i)) return false;
  c.drawImage(combatFXAtlas, (i % combatFXColumns) * t, Math.floor(i / combatFXColumns) * t,
    t, t, x, y, w, h);
  return true;
}
// Пил успадковує колір зруйнованого матеріалу. Кешуємо лише тонування готової маски.
const dustTintCache = new Map();
function terrainDustSprite(color) {
  if (!combatFXReady()) return null;
  const key = color.join(',');
  if (dustTintCache.has(key)) return dustTintCache.get(key);
  const image = document.createElement('canvas'), t = combatFXTile;
  image.width = image.height = t;
  const c = image.getContext('2d');
  if (!c || !paintCombatFX(c, 'terrain-dust-mask', 0, 0, t, t)) return null;
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = 'rgb(' + key + ')';
  c.fillRect(0, 0, t, t);
  if (dustTintCache.size >= 48) dustTintCache.delete(dustTintCache.keys().next().value);
  dustTintCache.set(key, image);
  return image;
}
function blastCloud(g, scale, pulse) {
  if (![g.x, g.y, g.z].every(Number.isFinite)) return;
  const flash = g.kind === 'gx02',
    strength =
      {
        gx01: 1,
        gx03: 0.88,
        gx04: 1.1,
        lx10: 1.18,
        lx60: 0.9,
        lx80: 1.32,
        qx01: 1,
        qx02: 1.12,
        qx03: 0.9
      }[
        g.kind
      ] || 1;
  blastClouds.push({
    point: [g.x, g.y + 0.3, g.z],
    origin: [g.x, g.y, g.z],
    blocks: new Set(),
    footprint: [],
    scale: scale * strength,
    born: performance.now(),
    pulse,
    flash,
    seed: Math.random() * 6.28
  });
  if (blastClouds.length > 24) blastClouds.shift();
}
function recordBlastBlock(x, y, z, origin) {
  if (!Array.isArray(origin) || origin.length !== 3) return;
  const b = blastClouds.findLast(
    (b) =>
      !b.flash &&
      b.origin.every((v, i) => Math.abs(v - origin[i]) < 0.0001) &&
      performance.now() - b.born < 900
  );
  if (!b) return;
  const key = x + ',' + y + ',' + z;
  if (b.blocks.has(key)) return;
  b.blocks.add(key);
  // Обмежена вибірка фактичної вирви зі збереженням ближніх і зовнішніх зон.
  if (b.footprint.length < 8) b.footprint.push([x + 0.5, y + 0.65, z + 0.5]);
  else if (b.blocks.size % 7 === 0)
    b.footprint[(Math.floor(b.blocks.size / 7) - 1) % 8] = [x + 0.5, y + 0.65, z + 0.5];
}
// Кратер змінює розмір центральної хмари помірно; її сліди малюються окремо на зруйнованих блоках.
function blastSize(b) {
  return b.scale * (1 + Math.min(0.55, 0.24 * Math.cbrt(b.blocks.size / 18)));
}
// Бойові ефекти видимі за радіусом деталізації світу, але не крізь тверді вокселі.
function worldFXRange(kind = 'blast') {
  const view = typeof getRenderViewDistance === 'function' ? getRenderViewDistance() : Number(cfg.viewDistance) || 68;
  if (kind === 'muzzle') return Math.min(210, Math.max(48, view + 18));
  return cfg.fog === false ? 210 : Math.min(210, Math.max(140, view + 65));
}
// Кешуємо довжини осей камери для всіх частинок з однаковою матрицею.
// Перевіряємо значення, а не посилання: матриця може змінюватися на місці.
const fxAxesCache = new WeakMap();
function fxCameraAxes(vp) {
  let a = fxAxesCache.get(vp);
  if (!a || a.x !== vp[0] || a.y !== vp[4] || a.z !== vp[8] ||
      a.u !== vp[1] || a.v !== vp[5] || a.w !== vp[9]) {
    a = { x: vp[0], y: vp[4], z: vp[8], u: vp[1], v: vp[5], w: vp[9],
      right: Math.hypot(vp[0], vp[4], vp[8]), up: Math.hypot(vp[1], vp[5], vp[9]) };
    fxAxesCache.set(vp, a);
  }
  return a;
}
// Проєкція радіуса у блоках: глибину рахуємо тільки один раз.
function fxProjection(vp, p, size, W, H) {
  const x = p[0], y = p[1], z = p[2],
    depth = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
  if (!Number.isFinite(depth) || depth < 0.1 || !Number.isFinite(size) || size <= 0) return null;
  const axes = fxCameraAxes(vp),
    rx = (size * axes.right * W * 0.5) / depth,
    ry = (size * axes.up * H * 0.5) / depth,
    r = (rx + ry) * 0.5;
  if (!Number.isFinite(r) || r <= 0) return null;
  const q = [
    ((vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / depth) * W * 0.5 + W * 0.5,
    H * 0.5 - ((vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / depth) * H * 0.5
  ];
  return { q, r };
}
// Кожна ділянка площини ефекту перевіряє власну видимість у воксельному світі.
// Перевірка видимості зі скалярними координатами: без проміжних
// векторів на кожному промені, з тією самою довжиною та порогом DDA.
function fxWorldVisiblePoint(x, y, z) {
  effectRays++;
  const eye = battleEye,
    dx = x - eye[0], dy = y - eye[1], dz = z - eye[2],
    len = Math.hypot(dx, dy, dz);
  if (!(len > 0.025)) return false;
  const inv = 1 / len;
  return ray(eye[0], eye[1], eye[2], dx * inv, dy * inv, dz * inv, len).t >= len - 0.025;
}
function fxWorldVisible(p) {
  return fxWorldVisiblePoint(p[0], p[1], p[2]);
}
function clipWorldSprite(c, vp, p, size, q, r, W, H) {
  if (r < 4) return fxWorldVisible(p);
  // Ті самі осі камери та сітка видимості. Кожен вузол перевіряється
  // окремим променем, але побудова його координат не виділяє масивів.
  const axes = fxCameraAxes(vp),
    ri = 1 / axes.right,
    ui = 1 / axes.up,
    rx = vp[0] * ri, ry = vp[4] * ri, rz = vp[8] * ri,
    ux = vp[1] * ui, uy = vp[5] * ui, uz = vp[9] * ui;
  const n = r < 22 || effectPressure ? 3 : 5,
    step = (2 * r) / n;
  let count = 0;
  c.beginPath();
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const sx = q[0] - r + x * step,
        sy = q[1] - r + y * step;
      if (sx > W || sy > H || sx + step < 0 || sy + step < 0) continue;
      const u = (((x + 0.5) * 2) / n - 1) * size,
        v = (1 - ((y + 0.5) * 2) / n) * size;
      if (fxWorldVisiblePoint(
        p[0] + (rx * u + ux * v),
        p[1] + (ry * u + uy * v),
        p[2] + (rz * u + uz * v)
      )) {
        c.rect(sx, sy, step, step);
        count++;
      }
    }
  if (count) c.clip();
  return count > 0;
}
function fxSprite(c, W, H, p, size, alpha, kind, rotation = 0, local = false, mode = 'blast', localVP = null) {
  if (alpha <= 0 || !p.every(Number.isFinite)) return false;
  const vp = local
    ? localVP || (typeof viewmodelCamera === 'function'
      ? viewmodelCamera()
      : camera(0, 0, 0, 0, 0, 1, 0, 70))
    : battleViewProjection;
  if (!vp || (!local && !battleEye)) return false;
  const len = local ? 0 : Math.hypot(p[0] - battleEye[0], p[1] - battleEye[1], p[2] - battleEye[2]),
    range = worldFXRange(mode);
  if (!local && (len < 0.025 || len >= range)) return false;
  if (!local) {
    const view = typeof getRenderViewDistance === 'function' ? getRenderViewDistance() : Number(cfg.viewDistance) || 68,
      fade =
        cfg.fog === false
          ? 1
          : Math.max(0.1, 1 - (0.86 * Math.max(0, len - view * 0.45)) / Math.max(1, range - view * 0.45));
    alpha *= Math.min(1, (range - len) / 24) * fade * (1 - 0.2 * Math.min(1, len / range));
  }
  if (alpha <= 0) return false;
  // Центр і радіус отримуємо з однієї перспективної матриці.
  const projection = fxProjection(vp, p, size, W, H);
  if (!projection) return false;
  const { q, r } = projection;
  if (q[0] < -r || q[0] > W + r || q[1] < -r || q[1] > H + r) return false;
  c.save();
  if (!local && !clipWorldSprite(c, vp, p, size, q, r, W, H)) {
    c.restore();
    return false;
  }
  // Віддалений вогонь і дим менш контрастні, без штучного збільшення.
  if (!local && mode === 'blast' && kind !== 'flash') alpha *= 1 / (1 + Math.pow(len / 85, 1.25));
  c.globalAlpha = Math.min(1, alpha);
  c.globalCompositeOperation = kind === 'smoke' ? 'source-over' : 'screen';
  const image = blastTextures[kind];
  if (image?.complete && image.naturalWidth) {
    c.translate(q[0], q[1]);
    c.rotate(rotation);
    c.drawImage(image, -r, -r, r * 2, r * 2);
  } else if (!paintCombatFX(c, kind === 'flash' ? 'blast-flash' : 'blast-' + kind + '-fallback',
      q[0] - r, q[1] - r, r * 2, r * 2)) {
    c.restore();
    return false;
  }
  c.restore();
  markOverlay(q[0], q[1], r * (rotation ? Math.SQRT2 : 1));
  return true;
}
function paintBlastClouds(c, W, H, now) {
  // Далекі детонації малюємо першими, незалежно від порядку їх надходження мережею.
  const ordered = [...blastClouds].sort((a, b) =>
    battleEye
      ? Math.hypot(...vsub(b.point, battleEye)) - Math.hypot(...vsub(a.point, battleEye))
      : 0
  );
  for (const b of ordered) {
    const age = Math.max(0, (now - b.born) / 1000),
      scale = blastSize(b),
      point = b.point,
      life = b.flash ? 0.24 : 1.02 + Math.min(0.42, b.blocks.size * 0.004),
      fireLife = 0.32 + Math.min(0.09, b.blocks.size * 0.001);
    if (age >= life) {
      blastClouds.splice(blastClouds.indexOf(b), 1);
      continue;
    }
    if (b.flash) {
      const t = age / 0.24;
      fxSprite(c, W, H, point, 0.55 + t * 0.95, (1 - t) ** 1.4, 'flash');
      if (age < 0.105) fxSprite(c, W, H, point, 0.19 + age * 2, 1 - age / 0.105, 'flash');
      continue;
    }
    if (cfg.effects === false) continue;
    const t = age / life,
      far = battleEye && Math.hypot(...vsub(point, battleEye)) > 64;
    if (age > 0.04) {
      const opacity = 0.63 * Math.min(1, (age - 0.04) * 9) * (1 - t) ** 1.5;
      for (let n = 0; n < (far ? 2 : 5); n++) {
        const a = b.seed + n * 2.399963,
          spread = (0.15 + age * 0.76) * scale;
        fxSprite(
          c,
          W,
          H,
          vadd(point, [Math.cos(a) * spread, (0.14 + age * 0.63) * scale, Math.sin(a) * spread]),
          (0.43 + age * 0.44) * scale,
          opacity,
          'smoke',
          a + age * 0.4
        );
      }
      for (const p of b.footprint.slice(0, far ? 0 : 5))
        fxSprite(
          c,
          W,
          H,
          vadd(p, [0, 0.2 + age * 0.45, 0]),
          (0.28 + age * 0.43) * b.scale,
          opacity * 0.66,
          'smoke',
          b.seed
        );
    }
    if (age < fireLife) {
      const u = age / fireLife,
        opacity = (1 - u) ** 1.1,
        sz = (0.55 + Math.min(0.2, age) * 2.4) * scale;
      fxSprite(c, W, H, point, sz, opacity, 'fire', b.seed);
      for (let n = 0; n < (far ? 0 : 3); n++) {
        const a = b.seed + n * 2.399963,
          spread = (0.12 + age * 1.8) * scale;
        fxSprite(
          c,
          W,
          H,
          vadd(point, [Math.cos(a) * spread, 0.14 + age * 0.45, Math.sin(a) * spread]),
          (0.3 + age * 0.8) * scale,
          opacity * 0.85,
          'fire',
          a
        );
      }
      for (const p of b.footprint.slice(0, far ? 0 : 8))
        fxSprite(c, W, H, p, (0.24 + age * 0.65) * b.scale, opacity * 0.72, 'fire', b.seed);
      if (b.pulse) fxSprite(c, W, H, point, sz * 1.25, opacity * 0.68, 'pulse');
    }
  }
}
// Геометрія полум'я залежить від моделі: плавне напрямлене світіння замість частинок блоків.
// Єдиний профіль для власного виду, ботів, спостереження та мережевих бійців.
// len/width — розмір світіння в блоках, life — мілісекунди, lobes — форма, hue — відтінок.
// Параметри — художні властивості ігрових моделей, а не номер зброї чи зміна її шкоди.
// Екранний розмір художнього ефекту обмежений сімейством ігрової моделі.
// Компактні спалахи не зникають при звуженій перспективі; великі не закривають HUD.
const muzzleScreenLimits = Object.freeze({
  PX:[.021,.045,.075], MX:[.023,.050,.085], KX:[.027,.064,.120],
  VX:[.030,.070,.160], EX:[.033,.078,.130], HX:[.030,.072,.140],
  LX:[.036,.084,.180], EXHAUST:[.018,.045,.100]
});
const muzzleProfiles = Object.freeze(
  Object.fromEntries(
    Object.entries({
      // Пістолети: невеликий PX-03, звичайні моделі, важкі PX-04/PX-07.
      PX01: [0.18, 0.06, 72, 1, 35],
      PX02: [0.24, 0.078, 76, 2, 34],
      PX03: [0.14, 0.049, 66, 1, 38],
      PX04: [0.3, 0.1, 84, 2, 30],
      PX05: [0.17, 0.061, 73, 1, 36],
      PX06: [0.22, 0.073, 75, 1, 33],
      PX07: [0.28, 0.094, 82, 2, 32],
      PX12: [0.19, 0.063, 74, 1, 37],
      PX17: [0.175, 0.059, 70, 1, 39],
      PX20: [0.185, 0.064, 71, 1, 34],
      // Пістолети-кулемети, компактні та штурмові моделі.
      MX05: [0.2, 0.066, 61, 1, 35],
      MX09: [0.18, 0.057, 58, 1, 37],
      MX13: [0.15, 0.05, 55, 1, 39],
      MX21: [0.175, 0.056, 57, 1, 36],
      MX30: [0.18, 0.06, 59, 1, 34],
      MX38: [0.16, 0.053, 56, 1, 38],
      MX47: [0.155, 0.052, 60, 1, 40],
      KX07: [0.32, 0.092, 67, 2, 33],
      KX12: [0.27, 0.081, 63, 2, 35],
      KX18: [0.245, 0.076, 61, 2, 36],
      KX24: [0.29, 0.089, 65, 2, 34],
      KX31: [0.28, 0.085, 64, 2, 37],
      KX42: [0.31, 0.091, 66, 2, 32],
      KX50: [0.19, 0.059, 53, 1, 39],
      KX66: [0.35, 0.1, 70, 2, 31],
      KX77: [0.14, 0.043, 36, 1, 39],
      // Снайперські та точні гвинтівки.
      VX10: [0.32, 0.091, 70, 2, 35],
      VX19: [0.38, 0.106, 77, 2, 33],
      VX24: [0.34, 0.098, 73, 2, 34],
      VX42: [0.43, 0.127, 82, 3, 31],
      VX91: [0.5, 0.145, 87, 3, 33],
      VX55: [0.35, 0.105, 72, 2, 38],
      VX62: [0.41, 0.116, 80, 2, 32],
      VX90: [0.52, 0.155, 85, 3, 32],
      // Широкий спалах дробовиків; EX-11 — легша модель.
      EX08: [0.37, 0.14, 80, 2, 31],
      EX11: [0.26, 0.08, 63, 2, 35],
      EX16: [0.34, 0.125, 75, 2, 33],
      EX24: [0.36, 0.135, 77, 2, 32],
      EX32: [0.31, 0.116, 70, 2, 34],
      EX44: [0.32, 0.121, 73, 2, 37],
      EX60: [0.33, 0.119, 72, 2, 30],
      // Кулемети: довші спалахи, але коротка тривалість при автоматичному вогні.
      HX25: [0.34, 0.11, 65, 2, 35],
      HX36: [0.36, 0.114, 66, 2, 34],
      HX44: [0.39, 0.126, 69, 3, 32],
      HX52: [0.4, 0.119, 72, 2, 33],
      HX64: [0.31, 0.096, 62, 2, 38],
      HX80: [0.44, 0.139, 72, 3, 31],
      // Пускові установки та зворотний викид.
      LX10: [0.49, 0.12, 110, 2, 31],
      LX60: [0.38, 0.105, 86, 2, 39],
      LX80: [0.62, 0.17, 128, 3, 28],
      EXHAUST: [0.3, 0.055, 100, 1, 25]
    }).map(([id, [len, width, life, lobes, hue]]) => [id, Object.freeze({ len, width, life, lobes, hue, family:id==='EXHAUST'?'EXHAUST':id.slice(0,2) })])
  )
);
function muzzleProfile(gun) {
  return muzzleProfiles[String(gun || 'KX12').toUpperCase()] || muzzleProfiles.KX12;
}
function queueMuzzle(point, age, size, local, gun = null, forward = null, shotTime = null) {
  if (
    (local &&
      ((typeof aim !== 'undefined' && aim) ||
        (typeof firstPersonMotionState !== 'undefined' && (firstPersonMotionState.ads || 0) > 0.08)))
  )
    return;
  const profile = gun ? muzzleProfile(gun) : null;
  if (
    cfg.effects === false ||
    !['play', 'chat', 'spectate'].includes(state) ||
    !Number.isFinite(age) ||
    age < 0 ||
    age >= (profile?.life || 90) ||
    !point?.every(Number.isFinite) ||
    muzzleFlashes.length >= 64
  )
    return;
  const stamp = Number.isFinite(shotTime) ? shotTime : performance.now() - age;
  const seed = Math.imul(Math.round(stamp * 10), 0x9e3779b1) >>> 0;
  muzzleFlashes.push({ point, age, size, local, profile, forward, seed });
}
function paintMuzzle(c, W, H, m, localVP = null) {
  const { profile: p, point, forward, local, age } = m;
  if (!p || !forward?.every(Number.isFinite))
    return fxSprite(c, W, H, point, m.size, (1 - age / 90) ** 0.8, 'fire', 0, local, 'muzzle', localVP);
  const vp = local
    ? localVP || (typeof viewmodelCamera === 'function'
      ? viewmodelCamera()
      : camera(0, 0, 0, 0, 0, 1, 0, 70))
    : battleViewProjection;
  if (!vp || (!local && !battleEye)) return false;
  const dt = age / p.life,
    life = Math.max(0, 1 - dt),
    screenLimits = local ? muzzleScreenLimits[p.family] || muzzleScreenLimits.KX : null,
    displayScale = local ? clamp((m.size || .105) / .105,.75,1.2) : 1,
    length = p.len * (0.52 + 0.48 * Math.sqrt(life)) * displayScale,
    width = p.width * (0.62 + 0.38 * Math.sqrt(life)) * displayScale;
  const axis = vnorm(forward),
    basis = Math.abs(axis[1]) > 0.92 ? [1, 0, 0] : [0, 1, 0],
    sideAxis = vnorm(vcross(axis, basis)),
    upAxis = vnorm(vcross(sideAxis, axis));
  const q = projectEquipmentPreviews(vp, point, W, H),
    end = projectEquipmentPreviews(vp, vadd(point, vmul(axis, length)), W, H),
    up = projectEquipmentPreviews(vp, vadd(point, vmul(upAxis, width)), W, H),
    side = projectEquipmentPreviews(vp, vadd(point, vmul(sideAxis, width)), W, H);
  if (!q || !end || !up || !side || life <= 0) return false;
  const radius = Math.max(
      screenLimits ? H*screenLimits[0] : .01,
      Math.min(
        H * (screenLimits?.[1] ?? .065),
        Math.max(Math.hypot(up[0] - q[0], up[1] - q[1]), Math.hypot(side[0] - q[0], side[1] - q[1]))
      )
    ),
    rawX = end[0] - q[0], rawY = end[1] - q[1],
    rawSpan = Math.hypot(rawX, rawY),
    cap = screenLimits && rawSpan>H*screenLimits[2] ? H*screenLimits[2]/rawSpan : 1,
    dx = rawX*cap, dy = rawY*cap, span = rawSpan*cap;
  // При погляді вздовж осі екранний напрямок попереду може бути дуже малим.
  // Беремо напрямок від точки позаду мітки, а при повному збігу лишаємо
  // компактний центрований спалах замість повного вирізання силуетом.
  const rear = local&&rawSpan<=.3 ? projectEquipmentPreviews(vp,vadd(point,vmul(axis,-length*.4)),W,H) : null;
  const headingX = rawSpan>.3 ? rawX : rear ? q[0]-rear[0] : 0,
    headingY = rawSpan>.3 ? rawY : rear ? q[1]-rear[1] : 0,
    directed = Math.hypot(headingX,headingY)>.3;
  if (q[0] < -radius * 3 || q[0] > W + radius * 3 || q[1] < -radius * 3 || q[1] > H + radius * 3)
    return false;
  let visibility = 1;
  if (!local) {
    const eye = battleEye,
      dx = point[0] - eye[0], dy = point[1] - eye[1], dz = point[2] - eye[2],
      dist = Math.hypot(dx, dy, dz),
      range = worldFXRange('muzzle');
    if (dist < 0.03 || dist >= range) return false;
    const inv = 1 / dist;
    if (ray(eye[0], eye[1], eye[2], dx * inv, dy * inv, dz * inv, dist).t < dist - 0.12)
      return false;
    visibility = Math.min(1, (range - dist) / 18) * (1 - 0.55 * Math.min(1, dist / range));
  }
  const heading = directed ? Math.atan2(headingY, headingX) : 0,
    seed = m.seed ?? 0,
    cell = seed % 8,
    orientation = (seed >>> 8) / 16777216 * Math.PI * 2,
    evolution = Math.min(2, Math.max(0, dt * 2.7)),
    frame = Math.floor(evolution),
    alpha = Math.min(1, life ** .65 * visibility),
    // Форма та обертання змінюються між пострілами; під час спалаху
    // полум'я розширюється, зміщується вперед і згасає.
    reach = Math.max(radius * 1.04, span * .84),
    broad = radius * (p.family === 'EX' ? 1.85 : 1.55);
  c.save();
  c.globalCompositeOperation = 'screen';
  // Віддалені ефекти не малюються позаду торця. Власна модель має
  // точну маску силуету, тому бічні язики полум'я можуть виходити з-за неї.
  if (!local && directed) {
    const extent = reach * 3 + broad * 3 + 4;
    c.save();
    c.translate(q[0], q[1]);
    c.rotate(heading);
    c.beginPath();
    c.rect(-broad * .16, -extent, extent, extent * 2);
    c.restore();
    c.clip();
  }
  const ready = muzzleFlameReady(), tile = 128;
  const plume = (cellIndex, offset, sideways, rx, ry, turn, intensity) => {
    const cx = q[0] + Math.cos(heading) * offset - Math.sin(heading) * sideways,
      cy = q[1] + Math.sin(heading) * offset + Math.cos(heading) * sideways;
    c.save();
    c.translate(cx, cy);
    c.rotate(heading);
    c.scale(rx, ry);
    c.rotate(turn);
    if (ready) {
      c.globalAlpha = Math.min(1, intensity * (1 - (evolution - frame)));
      c.drawImage(muzzleFlameAtlas, cellIndex * tile, frame * tile, tile, tile, -1, -1, 2, 2);
      if (frame < 2 && evolution > frame) {
        c.globalAlpha = Math.min(1, intensity * (evolution - frame));
        c.drawImage(muzzleFlameAtlas, cellIndex * tile, (frame + 1) * tile, tile, tile, -1, -1, 2, 2);
      }
    } else {
      c.globalAlpha = Math.min(1, intensity);
      paintCombatFX(c, 'muzzle-hue-' + p.hue, -1, -1, 2, 2);
    }
    c.restore();
  };
  plume(cell, reach * (.40 + dt * .36), 0, Math.max(reach * .90, broad), broad, orientation + dt * .45, alpha);
  // Додаткові несиметричні частини розходяться й обертаються окремо.
  const sign = (seed & 8) ? -1 : 1;
  plume((cell + 3) % 8, reach * (.53 + dt * .45), sign * broad * (.38 + .26 * dt),
    Math.max(broad * .72, reach * .56), broad * .63, -orientation + dt * .9, alpha * .78);
  if (p.lobes > 1)
    plume((cell + 5) % 8, reach * (.72 + dt * .45), -sign * broad * (.50 + dt * .18),
      Math.max(broad * .70, reach * .60), broad * .71, orientation * .7 - dt, alpha * .64);
  if (p.lobes > 2)
    plume((cell + 1) % 8, reach * (1 + dt * .65), sign * broad * (.20 + dt * .38),
      Math.max(broad * .46, reach * .49), broad * .44, -orientation * .6 + dt, alpha * .48);
  c.restore();
  markOverlay(q[0], q[1], reach * 3 + broad * 3 + 4);
  return true;
}
// Малюємо заданий шар; після власних спалахів очищаємо чергу кадру.
function paintMuzzles(c, W, H, local, localVP = null) {
  for (const m of muzzleFlashes) if (m.local === local) paintMuzzle(c, W, H, m, localVP);
  if (local) muzzleFlashes.length = 0;
}
// Денне світіння лінзи: ефект створюють лише видимі частини справжнього сонця в небі.
// Точні межі та трикутники імпортованих хмар. Кеш чинний до заміни GLB.
const cloudTriangleCache = new WeakMap();
function cloudTriangles(cloud) {
  let triangles=cloudTriangleCache.get(cloud);
  if (!triangles) {
    triangles=[];
    for (const face of cloud.faces) {
      const ids=face.pts.length===4?[[0,1,2],[0,2,3]]:[[0,1,2]];
      for (const [i,j,k] of ids) {
        const a=face.pts[i], e1=face.pts[j].map((v,n)=>v-a[n]), e2=face.pts[k].map((v,n)=>v-a[n]);
        triangles.push({a,e1,e2});
      }
    }
    cloudTriangleCache.set(cloud,triangles);
  }
  return triangles;
}
function cloudRayIntersectsBounds(eye, direction, min, max, limit) {
  let near=0,far=limit;
  for (let k=0;k<3;k++) {
    if (Math.abs(direction[k])<1e-10) {
      if (eye[k]<min[k] || eye[k]>max[k]) return false;
      continue;
    }
    const t1=(min[k]-eye[k])/direction[k],t2=(max[k]-eye[k])/direction[k];
    near=Math.max(near,Math.min(t1,t2));far=Math.min(far,Math.max(t1,t2));
    if (near>far) return false;
  }
  return far>0;
}
function cloudRayIntersectsTriangle(eye, direction, triangle, limit) {
  const {a,e1,e2}=triangle;
  const cross=vcross(direction,e2), determinant=voxelSky.dot(e1,cross);
  if (Math.abs(determinant)<1e-9) return false;
  const inv=1/determinant, delta=eye.map((v,k)=>v-a[k]);
  const u=voxelSky.dot(delta,cross)*inv;
  if(u < -1e-8 || u > 1+1e-8) return false;
  const q=vcross(delta,e1), v=voxelSky.dot(direction,q)*inv;
  if(v < -1e-8 || u+v > 1+1e-8) return false;
  const t=voxelSky.dot(e2,q)*inv;
  return t>1e-8 && t<=limit;
}
function sunCloudCover(eye, direction, offsets = null) {
  if (direction[1] <= 0.03) return false;
  // Спочатку відсікаємо цілу хмару по її фактичній коробці, потім
  // перевіряємо тільки трикутники готової моделі, включаючи нахилені грані.
  for (const off of (offsets || voxelSky.offsets(eye, skyTime))) {
    const localEye=eye.map((v,k)=>v-off[k]);
    for (const cloud of voxelSky.clouds) {
      if (!cloudRayIntersectsBounds(localEye,direction,cloud.min,cloud.max,460)) continue;
      for (const triangle of cloudTriangles(cloud))
        if (cloudRayIntersectsTriangle(localEye,direction,triangle,460)) return true;
    }
  }
  return false;
}
function sunFlare(W, H) {
  if (
    cfg.effects === false ||
    !['play', 'chat', 'spectate'].includes(state) ||
    sceneIsNight() ||
    !battleEye ||
    scopeVisible()
  )
    return null;
  const s = vnorm(sceneSun()),
    b = voxelSky.basis(...skyAngles, skyZoom, W, H, worldFov()),
    facing = voxelSky.dot(s, b.f);
  if (facing < 0.7) return null;
  const q = voxelSky.project(s, b),
    pad = H * 0.11;
  if (q[0] < -pad || q[0] > W + pad || q[1] < -pad || q[1] > H + pad) return null;
  const e = vnorm(vcross([0, 1, 0], s)),
    n = vcross(s, e);
  let clear = 0, offsets = null;
  for (const [x, y] of [
    [0, 0],
    [0.026, 0],
    [-0.026, 0],
    [0, 0.026],
    [0, -0.026]
  ]) {
    const d = vnorm(vadd(s, vadd(vmul(e, x), vmul(n, y))));
    if (ray(...battleEye, ...d, 95).t < 94.95) continue;
    if (d[1] > 0.03 && sunCloudCover(battleEye, d,
      offsets ||= voxelSky.offsets(battleEye, skyTime))) continue;
    clear++;
  }
  if (!clear) return null;
  const edge = Math.min(q[0] + pad, W + pad - q[0], q[1] + pad, H + pad - q[1]);
  return {
    x: q[0],
    y: q[1],
    winter: typeof winterScene === 'function' && winterScene(),
    alpha: (clear / 5) * Math.min(1, edge / pad) * Math.min(1, (facing - 0.7) / 0.15)
  };
}
function paintSunFlare(c, W, H, s) {
  if (!s || s.alpha <= 0) return;
  const { x, y, alpha, winter } = s,
    unit = Math.min(W, H);
  const glow = (cx, cy, r, name, strength) => {
    c.globalAlpha = Math.min(1, alpha * strength);
    if (paintCombatFX(c, name, cx - r, cy - r, r * 2, r * 2)) markOverlay(cx, cy, r);
  };
  c.save();
  c.globalCompositeOperation = 'screen';
  glow(x, y, unit * 0.24, winter ? 'sun-halo-winter' : 'sun-halo-summer', 0.16);
  // Шейдер неба малює квадрат сонця й промені; ефект лінзи не перекриває його силует.
  const dx = W * 0.5 - x,
    dy = H * 0.5 - y,
    d = Math.hypot(dx, dy);
  if (d > unit * 0.055)
    for (const [t, r, col, a] of [
      [0.4, 0.027, 'lens-violet', 0.12],
      [0.86, 0.043, 'lens-blue', 0.095],
      [1.35, 0.019, 'lens-amber', 0.12]
    ])
      glow(x + dx * t, y + dy * t, unit * r, col, a);
  c.restore();
}
function paintTerrainDust(c, W, H, now) {
  if (cfg.effects === false) {
    terrainDust.length = 0;
    return;
  }
  for (let i = terrainDust.length - 1; i >= 0; i--) {
    const b = terrainDust[i],
      age = (now - b.born) / 1000;
    if (age >= 0.78) {
      terrainDust.splice(i, 1);
      continue;
    }
    if (!battleEye || !battleViewProjection || age < 0) continue;
    const p = [b.p[0] + 0, b.p[1] + age * 0.34, b.p[2] + 0],
      len = Math.hypot(p[0] - battleEye[0], p[1] - battleEye[1], p[2] - battleEye[2]);
    if (len < 0.15 || len > 48) continue;
    const size = 0.22 + age * 0.63,
      projection = fxProjection(battleViewProjection, p, size, W, H);
    if (!projection) continue;
    const { q, r } = projection,
      alpha = 0.36 * Math.min(1, age / 0.07) * (1 - age / 0.78) ** 1.3;
    if (q[0] < -r || q[0] > W + r || q[1] < -r || q[1] > H + r) continue;
    c.save();
    if (!clipWorldSprite(c, battleViewProjection, p, size, q, r, W, H)) {
      c.restore();
      continue;
    }
    const image = terrainDustSprite(b.color);
    if (image) {
      c.globalAlpha = alpha;
      c.drawImage(image, q[0] - r, q[1] - r, r * 2, r * 2);
      markOverlay(q[0], q[1], r);
    }
    c.restore();
  }
}
// 2D-ефекти накладаються після 3D-кадру. Вирізаємо точний силует
// видимої зброї та рук із шару ефектів за вже завантаженими трикутниками.
// Це не створює нової моделі, не читає GPU і не змінює механіку вибуху.
// Повторно використовуємо буфер проєкцій. Відсікаємо грані, які не
// можуть торкнутися намальованих ефектів. Стики зберігають єдиний fill;
// консервативний запас враховує згладжування та масштаб Canvas.
let maskCoordinates = new Float64Array(0), maskCounts = new Uint8Array(0);
const maskProjected = new Float64Array(6), maskDepths = new Float64Array(3);
function maskViewEffects(c, W, H, vp, mesh, bounds = null) {
  if (!mesh?.visibleThisFrame || !vp || !mesh.count) return;
  const data = nativeGameGeometry?.ordinary.get(mesh)?.data;
  if (!data) return;
  const limit = Math.min(data.length, mesh.count * 9), triangles = Math.floor(limit / 27);
  const pad = Math.max(4, 3 * W / Math.max(1, c.canvas.width), 3 * H / Math.max(1, c.canvas.height));
  const left = Math.max(-pad, (bounds?.left ?? 0) - pad), top = Math.max(-pad, (bounds?.top ?? 0) - pad),
    right = Math.min(W + pad, (bounds?.right ?? W) + pad), bottom = Math.min(H + pad, (bounds?.bottom ?? H) + pad);
  if (left >= right || top >= bottom) { overlayStats.skipped++; return; }
  if (maskCounts.length < triangles) {
    const capacity = Math.max(256, 2 ** Math.ceil(Math.log2(triangles)));
    maskCoordinates = new Float64Array(capacity * 8);
    maskCounts = new Uint8Array(capacity);
  }
  const coords = maskCoordinates, counts = maskCounts;
  const projected = maskProjected, depths = maskDepths;
  let emitted = 0;
  overlayStats.triangles += triangles;
  // Проєктуємо скалярами, без масивів/callback на кожній вершині.
  for (let i = 0; i + 26 < limit; i += 27) {
    let near = 0;
    for (let j = 0; j < 3; j++) {
      const k = i + j * 9, x = data[k], y = data[k + 1], z = data[k + 2],
        d = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
      depths[j] = d;
      if (d < 0.1) { near++; continue; }
      projected[2 * j] = ((vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / d) * W * 0.5 + W * 0.5;
      projected[2 * j + 1] = H * 0.5 - ((vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / d) * H * 0.5;
    }
    if (near === 3) continue;
    const base = emitted * 8;
    if (!near) {
      const ax = projected[0], ay = projected[1], bx = projected[2], by = projected[3], cx = projected[4], cy = projected[5];
      if (!Number.isFinite(ax) || !Number.isFinite(ay) || !Number.isFinite(bx) ||
          !Number.isFinite(by) || !Number.isFinite(cx) || !Number.isFinite(cy)) continue;
      if (Math.max(ax, bx, cx) < left || Math.min(ax, bx, cx) > right ||
          Math.max(ay, by, cy) < top || Math.min(ay, by, cy) > bottom) continue;
      const area = ax * by - bx * ay + (bx * cy - cx * by) + (cx * ay - ax * cy);
      coords[base] = ax; coords[base + 1] = ay;
      coords[base + 2] = area < 0 ? cx : bx; coords[base + 3] = area < 0 ? cy : by;
      coords[base + 4] = area < 0 ? bx : cx; coords[base + 5] = area < 0 ? by : cy;
      counts[emitted++] = 3;
      continue;
    }
    // Точний попередній кліпінг рідкісних граней, що перетинають near plane.
    const vertices = [], clipped = [];
    for (let j = 0; j < 3; j++) {
      const k = i + j * 9;
      vertices.push([data[k], data[k + 1], data[k + 2]]);
    }
    for (let j = 0; j < 3; j++) {
      const next = (j + 1) % 3, a = vertices[j], b = vertices[next],
        wa = depths[j], wb = depths[next], inA = wa >= 0.10001, inB = wb >= 0.10001;
      if (inA) clipped.push(a);
      if (inA !== inB) {
        const t = (0.10001 - wa) / (wb - wa);
        clipped.push(a.map((v, k) => v + (b[k] - v) * t));
      }
    }
    const points = clipped.map(p => projectEquipmentPreviews(vp, p, W, H));
    if (points.length < 3 || points.some(p => !p || !p.every(Number.isFinite))) continue;
    if (points.every(p => p[0] < left) || points.every(p => p[0] > right) ||
        points.every(p => p[1] < top) || points.every(p => p[1] > bottom)) continue;
    let area = 0;
    for (let j = 0; j < points.length; j++) {
      const a = points[j], b = points[(j + 1) % points.length];
      area += a[0] * b[1] - b[0] * a[1];
    }
    if (area < 0) { const first = points.shift(); points.reverse(); points.unshift(first); }
    for (let j = 0; j < points.length; j++) {
      coords[base + j * 2] = points[j][0]; coords[base + j * 2 + 1] = points[j][1];
    }
    counts[emitted++] = points.length;
  }
  if (!emitted) { overlayStats.skipped++; return; }
  overlayStats.masked++;
  c.save();
  // Композитинг обмежено областю ефектів. Поза нею немає пікселів для маскування.
  c.beginPath();
  c.rect(left, top, right - left, bottom - top);
  c.clip();
  c.globalCompositeOperation = 'destination-out';
  c.globalAlpha = 1;
  c.fillStyle = '#000';
  c.beginPath();
  for (let i = 0; i < emitted; i++) {
    const base = i * 8;
    c.moveTo(coords[base], coords[base + 1]);
    for (let j = 1; j < counts[i]; j++) c.lineTo(coords[base + j * 2], coords[base + j * 2 + 1]);
    c.closePath();
  }
  c.fill();
  c.restore();
  overlayStats.emitted += emitted;
}
// М’які ефекти рендеримо окремо від 3D-сцени та HUD.
// 720p-буфер обробляє не більше 44% пікселів Full HD, без зміни координат ефектів.
let smokeClear = true, effectMs = 0, effectMean = 0, effectPressure = false,
  effectPixels = 0, effectRays = 0;
window.combatEffectsDiagnostics320 = () => ({ overlayMs: effectMs, meanMs: effectMean,
  pixels: effectPixels, occlusionRays: effectRays, pressure: effectPressure });
function effectBuffer(w, h) {
  const scale = Math.min(1, 1280 / Math.max(1, w), 720 / Math.max(1, h));
  return [Math.max(1, Math.round(w * scale)), Math.max(1, Math.round(h * scale))];
}
function paintSmoke() {
  if (!smokeCtx) return;
  overlayStats.frames++;
  overlayBounds = null;
  const W = gameViewport.width,
    H = gameViewport.height;
  const [pixelW, pixelH] = effectBuffer(W, H);
  if (smokeCanvas.width !== pixelW || smokeCanvas.height !== pixelH) {
    smokeCanvas.width = pixelW;
    smokeCanvas.height = pixelH;
    smokeCtx.setTransform(pixelW / Math.max(1, W), 0, 0, pixelH / Math.max(1, H), 0, 0);
  } else {
    smokeCtx.setTransform(pixelW / Math.max(1, W), 0, 0, pixelH / Math.max(1, H), 0, 0);
  }
  effectPixels = pixelW * pixelH;
  const c = smokeCtx,
    sun = sunFlare(W, H);
  const battleVisible = state === 'play' || state === 'chat' || state === 'spectate';
  if (cfg.effects === false || cfg.muzzleSmoke === false || !battleVisible)
    barrelPuffs.length = 0;
  else if (!player || player.dead || state === 'spectate') {
    // Ущільнення зі збереженням порядку, без повторних зсувів масиву.
    let live = 0;
    for (const puff of barrelPuffs) if (!puff.local) barrelPuffs[live++] = puff;
    barrelPuffs.length = live;
  }
  if (!battleVisible) {
    blastClouds.length = 0;
    muzzleFlashes.length = 0;
    terrainDust.length = 0;
  }
  if (
    !barrelPuffs.length &&
    !blastClouds.length &&
    !muzzleFlashes.length &&
    !terrainDust.length &&
    !sun
  ) {
    if (!smokeClear) c.clearRect(0, 0, W, H);
    smokeClear = true;
    return;
  }
  c.clearRect(0, 0, W, H);
  smokeClear = false;
  overlayBounds = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
  paintSunFlare(c, W, H, sun);
  const spatialEffects = !!(
    barrelPuffs.length ||
    blastClouds.length ||
    muzzleFlashes.length ||
    terrainDust.length
  );
  // Кадр лише із сонцем не має ефектів світу чи зброї для проєкції або маскування.
  if (!spatialEffects) { overlayBounds = null; return; }
  const now = performance.now(),
    localVP =
      typeof viewmodelCamera === 'function' ? viewmodelCamera() : camera(0, 0, 0, 0, 0, 1, 0, 70);
  paintBlastClouds(c, W, H, now);
  paintTerrainDust(c, W, H, now);
  paintMuzzles(c, W, H, false);
  for (let i = barrelPuffs.length - 1; i >= 0; i--) {
    let p = barrelPuffs[i],
      age = now - p.born;
    if (age >= p.life) {
      barrelPuffs.splice(i, 1);
      continue;
    }
    if (p.local && (aim || (firstPersonMotionState.ads || 0) > 0.08 || scopeVisible())) {
      barrelPuffs.splice(i, 1);
      continue;
    }
    let t = age / p.life,
      s = age / 1000,
      pos = [p.point[0] + p.v[0] * s, p.point[1] + p.v[1] * s, p.point[2] + p.v[2] * s],
      vp = p.local ? localVP : battleViewProjection;
    if (!vp) continue;
    if (!p.local && !battleEye) continue;
    const len = p.local ? 0 : Math.hypot(pos[0] - battleEye[0], pos[1] - battleEye[1], pos[2] - battleEye[2]),
      range = p.launch234 ? worldFXRange() : 36;
    if (!p.local && (len < 0.1 || len >= range)) continue;
    const size = p.size * (1 + t * 1.7),
      projection = fxProjection(vp, pos, size, W, H);
    if (!projection) continue;
    const { q, r } = projection,
      alpha =
        (p.launch234 ? 0.46 : 0.21) *
        Math.min(1, t * 8) *
        (1 - t) *
        (p.local ? 1 : Math.min(1, (range - len) / 12));
    if (q[0] < -r || q[0] > W + r || q[1] < -r || q[1] > H + r) continue;
    c.save();
    if (!p.local && !clipWorldSprite(c, vp, pos, size, q, r, W, H)) {
      c.restore();
      continue;
    }
    c.globalAlpha = alpha;
    if (paintCombatFX(c, 'barrel-smoke', q[0] - r, q[1] - r, r * 2, r * 2)) markOverlay(q[0], q[1], r);
    c.restore();
  }
  // Полум’я проходить через той самий силует рук та зброї, що і дим.
  paintMuzzles(c, W, H, true, localVP);
  const bounds = overlayBounds;
  overlayBounds = null;
  if (bounds.left < bounds.right && bounds.top < bounds.bottom) maskViewEffects(c, W, H, localVP, view, bounds);
  else overlayStats.skipped++;
}
// Вимірюємо час ефектів і число променів окремо від мережевого RTT.
const paintSmokeBase = paintSmoke;
paintSmoke = function () {
  const t = performance.now();
  effectRays = 0;
  try { return paintSmokeBase(); }
  finally {
    effectMs = performance.now() - t;
    effectMean = effectMean * 0.85 + effectMs * 0.15;
    if (effectMean > 3.5) effectPressure = true;
    else if (effectMean < 1.8) effectPressure = false;
  }
};
const smokeStart = start;
start = function () {
  barrelPuffs.length = 0;
  blastClouds.length = 0;
  muzzleFlashes.length = 0;
  terrainDust.length = 0;
  localTracerMuzzle = null;
  return smokeStart();
};

let tracerFrame = 0;
const muzzleTracer = new WeakMap(),
  tracerActors = new Set();
function beginTracerFrame() {
  tracerFrame++;
  tracerActors.clear();
  for (const t of tracers) if (!t.visualOrigin145 && t.source && t.source !== player) tracerActors.add(t.source);
}
function weaponMuzzleWorld(info, grip) {
  const m = muzzleBarrelSmoke(info.mesh);
  return m
    ? grip.origin.map((v, i) => v + m.reduce((q, x, j) => q + x * grip.G[j][i] * grip.scale, 0))
    : null;
}
function remoteMuzzle(a, s) {
  const cached = muzzleTracer.get(a);
  if (cached?.frame === tracerFrame && cached.spawn === a.spawn && cached.slot === s) return cached.point;

  const prior = actorEquipment;
  actorEquipment = a;
  try {
    const m = actorMotion(a),
      actor = { ...a, yaw: m.yaw },
      p = actorPoseToWorld(actor, actorPose(a, m)),
      info = equipmentEquipmentRuntime(a, s),
      pitch = leanTeamDeployment(p, a),
      grip = gripEquipmentRuntime(p, info, pitch);
    return weaponMuzzleWorld(info, grip);
  } finally {
    actorEquipment = prior;
  }
}

// Transform the viewmodel muzzle to the same screen ray in world space.
function localMuzzleWorld(point, eye, yaw, pitch, zoom, roll, left) {
  const ratio = Math.tan(worldFov() * Math.PI / (360 * zoom)) / Math.tan(70 * Math.PI / 360);
  const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch),
    c = Math.cos(roll), s = Math.sin(roll),
    lx = point[0] * ratio * (left ? -1 : 1), ly = point[1] * ratio,
    x = lx * c - ly * s, y = lx * s + ly * c, z = point[2];
  return [eye[0] + cy * x - sy * sp * y - sy * cp * z,
    eye[1] + cp * y - sp * z,
    eye[2] + sy * x + cy * sp * y + cy * cp * z];
}
function tracerOrigin(t, eye, yaw, pitch, zoom, roll) {
  const start = [t.x, t.y, t.z],
    end = [t.a, t.b, t.c],
    v = end.map((x, i) => x - start[i]),
    d = Math.hypot(...v);
  if (!Number.isFinite(d) || d < 0.05) return null;
  const a = t.source,
    dir = v.map((x) => x / d);
  // Лише видимий ефект: не починати світлову смугу біля очей.
  const minimum = a === player ? 6.0 : 1.25;
  let offset = minimum;
  let muzzle = null;
  if (a && a === player && !a.dead && localTracerMuzzle?.actor === a &&
      localTracerMuzzle.spawn === t.shotSpawn && localTracerMuzzle.slot === t.shotSlot &&
      localTracerMuzzle.slot === slot && tracerFrame - localTracerMuzzle.frame <= 1 &&
      localTracerMuzzle.left === !!cfg.leftHand && eye && Number.isFinite(zoom) && zoom > 0) {
    muzzle = localMuzzleWorld(localTracerMuzzle.point, eye, yaw, pitch, zoom, roll, localTracerMuzzle.left);
  }
  if (
    a &&
    a !== player &&
    !a.dead &&
    a.spawn === t.shotSpawn &&
    !a.awaitingDeployment &&
    !a.zombie &&
    bots.includes(a)
  ) {
    muzzle = remoteMuzzle(a, t.shotSlot);
  }
  if (muzzle?.every(Number.isFinite)) {
    const delta = muzzle.map((x, i) => x - start[i]);
    const projected = delta.reduce((sum, x, i) => sum + x * dir[i], 0);
    // Трасер відображає той самий промінь, який уже визначив ігровий
    // постріл та точку влучання. Позиція намальованого ствола задає
    // лише відстань початку вздовж цього променя, не його напрямок.
    // Інакше зміщення ствола, анімація рук і ліворукий режим спотворюють розкид.
    if (projected >= 0.15 && projected < d - 0.04 && Math.hypot(...delta) <= 2.5)
      offset = Math.max(minimum, Math.min(1.75, projected));
  }
  if (d <= offset + 0.04) return null;
  return start.map((x, i) => x + dir[i] * offset);
}
function shortTracer(t, out = [[0, 0, 0], [0, 0, 0]], eye, yaw, pitch, zoom, roll) {
  if (!t.visualOrigin145) {
    const o = tracerOrigin(t, eye, yaw, pitch, zoom, roll);
    if (!o) return null;
    t.visualOrigin145 = o;
    t.visualAge145 = t.duration - t.life;
  }
  const start = t.visualOrigin145;
  // Фіксуємо напрямок саме з початкових ігрових координат пострілу.
  // Видимий відрізок не перебудовується за поточним прицілом або рукою.
  if (!t.visualVector553) {
    const dx = t.a - t.x, dy = t.b - t.y, dz = t.c - t.z;
    const distance = Math.hypot(dx, dy, dz);
    if (!Number.isFinite(distance) || distance < 0.05) return null;
    const dir = [dx / distance, dy / distance, dz / distance];
    const offset = (start[0] - t.x) * dir[0] + (start[1] - t.y) * dir[1] + (start[2] - t.z) * dir[2];
    const length = Math.max(0, distance - offset);
    t.visualVector553 = [dir[0] * length, dir[1] * length, dir[2] * length, length];
  }
  const [x, y, z, d] = t.visualVector553;
  if (d < 0.04) return null;
  const age = Math.max(0, t.duration - t.life - t.visualAge145),
    travel = 0.5 + age * 520,
    len = Math.min(d, 6.5);
  const head = Math.min(d, travel), tail = Math.min(d, Math.max(0, travel - len));
  if (head - tail < 0.035) return null;
  const a = out[0], b = out[1];
  a[0] = start[0] + (x * tail) / d; a[1] = start[1] + (y * tail) / d; a[2] = start[2] + (z * tail) / d;
  b[0] = start[0] + (x * head) / d; b[1] = start[1] + (y * head) / d; b[2] = start[2] + (z * head) / d;
  return out;
}

// Два рівні прозорості ореолу й ядра. Всі смуги лежать на одному ігровому промені.
const tracerTrails = [
  Object.assign(mesh(), { transient: true, opacity: 0.20 }),
  Object.assign(mesh(), { transient: true, opacity: 0.10 }),
  Object.assign(mesh(), { transient: true, opacity: 0.58 }),
  Object.assign(mesh(), { transient: true, opacity: 0.29 }),
  Object.assign(mesh(), { transient: true, opacity: 0.98 }),
  Object.assign(mesh(), { transient: true, opacity: 0.55 })
];
const tracerRay = [[0, 0, 0], [0, 0, 0]], tracerMid = [0, 0, 0];
const tracerHaloColor = [1, .23, .025], tracerMiddleColor = [1, .47, .075], tracerCoreColor = [1, .96, .70];
// Відсічення ближньої частини світлового ефекту від камери, незалежно від джерела.
function clipTracerNearView(ray, eye, radius = 2.4) {
  if (!eye) return ray;
  const a = ray[0], b = ray[1];
  const dx = b[0]-a[0], dy = b[1]-a[1], dz = b[2]-a[2];
  const x = a[0]-eye[0], y = a[1]-eye[1], z = a[2]-eye[2];
  const len2 = dx*dx+dy*dy+dz*dz;
  if (len2 < 0.001225) return null;
  const dot = x*dx+y*dy+z*dz;
  const disc = dot*dot-len2*(x*x+y*y+z*z-radius*radius);
  if (disc <= 0) return ray;
  const enter = (-dot-Math.sqrt(disc))/len2;
  const exit = (-dot+Math.sqrt(disc))/len2;
  if (exit <= 0 || enter >= 1) return ray;
  const before = Math.max(0, enter), after = Math.min(1, exit);
  if (before >= 1-after) {
    if (before*Math.sqrt(len2) < .035) return null;
    b[0]=a[0]+dx*before; b[1]=a[1]+dy*before; b[2]=a[2]+dz*before;
  } else {
    if ((1-after)*Math.sqrt(len2) < .035) return null;
    a[0]+=dx*after; a[1]+=dy*after; a[2]+=dz*after;
  }
  return ray;
}
function buildTracerTrails(eye, yaw, pitch, zoom, roll) {
  for (const m of tracerTrails) m.data.length = 0;
  if (!['menu', 'teamselect'].includes(state))
    for (const t of tracers) {
      const segmentRay = shortTracer(t, tracerRay, eye, yaw, pitch, zoom, roll);
      const ray = segmentRay && clipTracerNearView(segmentRay, eye);
      if (!ray) continue;
      const a = ray[0], b = ray[1], mid = tracerMid;
      mid[0] = (a[0] + b[0]) * .5;
      mid[1] = (a[1] + b[1]) * .5;
      mid[2] = (a[2] + b[2]) * .5;
      const distance = Math.hypot(mid[0]-eye[0],mid[1]-eye[1],mid[2]-eye[2]);
      const width = Math.min(.04,Math.max(.013, distance * .0007));
      const fade = t.life < .022 ? 1 : 0;
      segment(tracerTrails[fade],a,b,tracerHaloColor,width*2.8,eye,mid);
      segment(tracerTrails[fade+2],a,b,tracerMiddleColor,width*1.7,eye,mid);
      segment(tracerTrails[fade+4],a,b,tracerCoreColor,width,eye,mid);
    }
  for (const m of tracerTrails) {
    if (m.data.length) upload(m);
    else m.count = 0;
  }
}
function drawTracerTrails() {
  if (!tracerTrails.some((m) => m.count)) return;
  setGameTransparency(true);
  setGameFlat(1);
  try {
    for (const m of tracerTrails) if (m.count) draw(m);
  } finally {
    setGameTransparency(false);
    setGameFlat(0);
  }
}

const launcherSmokeSeen = new WeakMap(),
  launcherTrailSeen = new WeakMap();
function pushLauncherSmoke(point, forward, local, size, life) {
  barrelPuffs.push({
    point: point.slice(),
    v: forward.map((v, i) => v * 0.24 + (i === 1 ? 0.32 : 0)),
    local,
    born: performance.now(),
    life,
    size,
    launch234: true
  });
  if (barrelPuffs.length > 96) barrelPuffs.splice(0, barrelPuffs.length - 96);
}
// Центр переднього/заднього отвору визначається з геометрії позначених деталей.
function launcherAnchor(mesh, rear = false) {
  const parts = mesh.filter((g) => (rear ? g.launcherRear393 : g.launcherMuzzle393));
  if (!parts.length) return null;
  const bounds = ['y', 'z'].map(
    (key, i) =>
      (Math.min(...parts.map((g) => g[key])) + Math.max(...parts.map((g) => g[key] + g[['h', 'd'][i]]))) * 0.5
  );
  return [
    rear ? Math.min(...parts.map((g) => g.x)) - 0.001 : Math.max(...parts.map((g) => g.x + g.w)) + 0.001,
    ...bounds
  ];
}
function launcherMuzzleSmoke(actor, shot, kind, pt, A, offset, local, mesh) {
  if (
    !actor ||
    !shot ||
    cfg.effects === false ||
    performance.now() - shot.at < 0 ||
    performance.now() - shot.at > 170
  )
    return;
  const mouth = launcherAnchor(mesh),
    rear = launcherAnchor(mesh, true);
  if (!mouth) return;
  const point = pt(...mouth).map((v, i) => v + offset[i]);
  queueMuzzle(point, performance.now() - shot.at, kind === 'lx80' ? 0.29 : 0.22, local, kind, A[0]);
  if (rear)
    queueMuzzle(
      pt(...rear).map((v, i) => v + offset[i]),
      performance.now() - shot.at,
      0.22,
      local,
      'EXHAUST',
      vmul(A[0], -1)
    );
  if (cfg.muzzleSmoke === false || launcherSmokeSeen.get(actor) === shot) return;
  launcherSmokeSeen.set(actor, shot);
  for (let i = 0; i < 3; i++)
    pushLauncherSmoke(
      point.map((v, j) => v + A[0][j] * i * 0.075),
      A[0],
      local,
      0.075 + i * 0.025,
      620 + i * 70
    );
  if (rear && !local) pushLauncherSmoke(pt(...rear), vmul(A[0], -1), false, 0.16, 850);
}
function launcherTrail(g, center, forward) {
  if (g.kind !== 'lx10' || cfg.muzzleSmoke === false || !center.every(Number.isFinite)) return;
  const now = performance.now(),
    prior = launcherTrailSeen.get(g),
    point = center.map((v, i) => v - forward[i] * 0.23);
  if (prior && now - prior.at < 65) return;
  const d = prior ? Math.hypot(...vsub(point, prior.p)) : 0,
    n = Math.max(1, Math.min(5, Math.ceil(d / 0.46)));
  for (let i = 1; i <= n; i++) {
    const p = prior && d < 5 ? point.map((v, j) => prior.p[j] + ((v - prior.p[j]) * i) / n) : point;
    pushLauncherSmoke(p, vmul(forward, -1), false, 0.095, 760);
  }
  launcherTrailSeen.set(g, { p: point, at: now });
}
