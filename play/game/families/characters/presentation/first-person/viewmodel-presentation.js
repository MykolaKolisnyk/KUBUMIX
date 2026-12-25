// Положення рук і зброї, точки хвату, анімації, прицілювання та рендер від першої особи.

'use strict';

// Пози рук від першої особи, контакти рукавичок із моделлю та точки хвату зброї.

function fpArm(shoulder, contact, A, kind, right, P, emit, reference = null, neutralDepth = null) {
  const f = A[0],
    u = A[1],
    side = A[2],
    sign = right ? 1 : -1;
  const add = (p, a, k) => vadd(p, vmul(a, k));
  let palm = contact.slice();
  if (kind === 'trigger') palm = add(add(add(palm, side, 0.035), f, -0.025), u, -0.018);
  else if (kind === 'pistolRight') palm = add(add(add(palm, side, 0.042), f, -0.042), u, -0.057);
  else if (kind === 'pistolLeft') palm = add(add(add(palm, side, -0.082), f, 0.03), u, -0.043);
  else if (kind === 'support') palm = add(add(palm, side, -0.055), u, -0.065);
  else if (kind === 'heavyRight' || kind === 'heavyLeft') palm = add(add(palm, side, sign * 0.025), u, -0.02);
  else if (kind === 'carry') palm = add(palm, side, sign * 0.018);
  else if (kind === 'mineCarry') palm = vadd(palm, mineCarryOffset(A, sign, 0.105));
  let rear = [shoulder[0], Math.min(shoulder[1], -0.84), -0.2];
  const pistol = kind === 'pistolRight' || kind === 'pistolLeft';
  const tip =
    kind === 'mineCarry'
      ? 0.05
      : pistol
        ? 0.056
        : kind === 'heavyLeft' || kind === 'heavyRight'
          ? 0.065
          : reference?.contactNormal292 && (kind === 'support' || kind === 'trigger')
            ? 0.092
            : 0.074;
  const fit = firstPersonArmFit(palm, tip);
  // Компенсуємо досяжність дальньої опорної руки всім квадратним перерізом, а не лише рукавичкою. Розміри однакові під час погойдування, падіння, прицілювання, стрільби й перезаряджання; важлива лише стандартна глибина хвату.
  const apparentScale = Number.isFinite(neutralDepth)
    ? kind === 'support'
      ? clamp(1.24 * Math.pow(neutralDepth / 1.258, 1.7), 1, 1.65)
      : clamp(neutralDepth / 0.83, 1, 1.24)
    : 1;
  fit.width *= apparentScale;
  fit.depth *= apparentScale;
  fit.textureScale *= apparentScale;
  fit.viewCorrection = 1;
  fit.viewOffset = reference?.viewOffset;
  // Переріз рукава сталий, до предмета повертається лише зап'ясток. Локальну орієнтацію змішуємо з напрямком від плеча, щоб зігнуте зап'ясток не розвертало передпліччя під час перезаряджання чи замаху.
  const reach = vnorm(vsub(palm, rear));
  let desired = reach;
  if (kind === 'trigger') desired = vnorm(vadd(vmul(f, 0.55), vadd(vmul(u, 0.83), vmul(side, -0.12))));
  else if (kind === 'support') desired = vnorm(vadd(vmul(f, 0.85), vadd(vmul(u, 0.42), vmul(side, 0.3))));
  else if (kind === 'mineCarry' || kind === 'block' || kind === 'carry')
    desired = vnorm(vadd(vmul(reach, 0.65), vmul(side, -sign * 0.52)));
  else if (kind === 'shovel' || kind === 'blade')
    desired = vnorm(vadd(vmul(reach, 0.7), vmul(side, -sign * 0.4)));
  else if (kind === 'heavyLeft' || kind === 'heavyRight')
    desired = vnorm(vadd(vmul(reach, 0.68), vmul(side, -sign * 0.32)));
  const directed = [
    'trigger',
    'support',
    'mineCarry',
    'block',
    'carry',
    'shovel',
    'blade',
    'heavyLeft',
    'heavyRight'
  ].includes(kind);
  const tuck = kind === 'trigger' ? clamp(reference?.tuck358 || 0, 0, 1) : 0;
  const baseAxis = directed ? vnorm(vadd(vmul(reach, 0.84), vmul(desired, 0.16))) : reach;
  const tuckedAxis = vnorm(vadd(vmul(u, 0.65), vadd(vmul(f, 0.6), vmul(side, -0.46))));
  const axis = tuck ? vnorm(vadd(vmul(baseAxis, 1 - tuck), vmul(tuckedAxis, tuck))) : baseAxis;
  if (!directed)
    return continuousVoxelArm(
      rear,
      null,
      palm,
      [1, 0, 0],
      fit.width,
      P.cloth,
      voxelHandColor(P),
      emit,
      false,
      fit,
      P.skinVariant
    );
  // Рукав іде вздовж однієї прямої осі, його задня частина виходить за межі кадру без видимого зламу зап'ястка.
  const length = Math.max(0.34, Math.hypot(...vsub(palm, rear)));
  rear = vsub(palm, vmul(axis, length));
  if (reference?.contactNormal292 && (kind === 'support' || kind === 'trigger')) {
    // Точка кріплення проходить серединою рукавички, а не її кінчиком.
    const normal = vnorm(reference.contactNormal292),
      frame = rigAxes(axis, [1, 0, 0]);
    let radial = vsub(normal, vmul(axis, vdot(normal, axis)));
    radial = Math.hypot(...radial) > 0.001 ? vnorm(radial) : frame[2];
    const a = Math.abs(vdot(radial, frame[0])) / (fit.width * 0.5),
      b = Math.abs(vdot(radial, frame[2])) / (fit.depth * 0.5);
    const radius = Math.min(1 / Math.max(a, 1e-6), 1 / Math.max(b, 1e-6), 1.91 / Math.max(a + b, 1e-6));
    palm = vadd(
      contact,
      vmul(
        radial,
        kind === 'support'
          ? Math.max(0, radius - 0.032)
          : 0.027 + (Math.min(radius - 0.012, 0.108) - 0.027) * tuck
      )
    );
    rear = vsub(palm, vmul(axis, length));
  } else if (reference?.contactNormal292)
    palm = fpContactPalm(rear, contact, reference.contactNormal292, fit, reference.overlap292 ?? 0.018);
  return continuousVoxelArm(
    rear,
    null,
    palm,
    [1, 0, 0],
    fit.width,
    P.cloth,
    voxelHandColor(P),
    emit,
    false,
    fit,
    P.skinVariant
  );
}
function fpContactPalm(rear, anchor, normal, fit, overlap = 0.018) {
  const n = vnorm(normal),
    w = fit.width * 0.5,
    d = fit.depth * 0.5;
  let palm = vadd(anchor, vmul(n, Math.min(w, d) * 0.78));
  for (let pass = 0; pass < 8; pass++) {
    const axis = vnorm(vsub(palm, rear)),
      frame = rigAxes(axis, [1, 0, 0]);
    const back = Math.min(fit.back, Math.hypot(...vsub(palm, rear)) * 0.68),
      tip = fit.tip,
      offsets = [];
    for (const z of [-back, tip])
      for (const [a, b] of voxelArmProfile)
        offsets.push(vadd(vmul(axis, z), vadd(vmul(frame[0], a * w), vmul(frame[2], b * d))));
    const projections = offsets.map((q) => vdot(q, n)),
      min = Math.min(...projections);
    let avg = [0, 0, 0],
      total = 0;
    for (let i = 0; i < offsets.length; i++) {
      const weight = Math.exp(-(projections[i] - min) / 0.022);
      avg = vadd(avg, vmul(offsets[i], weight));
      total += weight;
    }
    avg = vmul(avg, 1 / total);
    const contactOffset = vadd(avg, vmul(n, min - vdot(avg, n)));
    const target = vsub(vadd(anchor, vmul(n, -overlap)), contactOffset);
    palm = vadd(vmul(palm, 0.4), vmul(target, 0.6));
  }
  return palm;
}
const fpGripCache = new WeakMap();
function fpGripContacts(type, model, kind) {
  let cache = fpGripCache.get(model);
  if (!cache) {
    cache = new Map();
    fpGripCache.set(model, cache);
  }
  const key = type + ':' + kind;
  if (cache.has(key)) return cache.get(key);
  const q = gripPoints(type, model, kind),
    handle = firearmHandle(model),
    pistol = kind === 'side';
  const center = (g, fx = 0.5, fy = 0.5, fz = 0.5) => [g.x + g.w * fx, g.y + g.h * fy, g.z + g.d * fz];
  const face = (point, normal, part = null) => ({ point, normal, part });
  const support = model.find((g) => g.contactRole203 === 'support');
  const shotgun = /^EX/.test(type);
  let right = handle
      ? face(
          center(handle, pistol ? 0.08 : 0.48, pistol ? 0.54 : 0.5, pistol ? 0.98 : 0.5),
          vnorm([
            pistol ? -0.65 : 0,
            pistol ? -0.08 : shotgun ? -0.86 : -0.78,
            pistol ? 0.76 : shotgun ? 0.51 : 0.63
          ]),
          handle
        )
      : face(q.right, [0, 0, 1]),
    left;
  if (pistol)
    left = handle
      ? face(center(handle, 0.38, 0.48, 0.02), vnorm([-0.42, -0.06, -0.91]), handle)
      : face(q.left, [0, 0, -1]);
  else
    left = support
      ? face(center(support, /^VX/.test(type) ? 0.16 : 0.26, 0.02, 0.5), [0, -1, 0], support)
      : face(q.left, [0, -1, 0]);
  const result = { right, left };
  cache.set(key, result);
  return result;
}
function fpTriggerGripPoint(contact) {
  const point = contact.point.slice();
  if (contact.part) point[1] -= contact.part.h * 0.22;
  return point;
}
function fpGearSideContact(model, point, sign) {
  const [x, y, z] = point,
    parts = model.filter(
      (g) =>
        g.w > 0.08 && g.h > 0.035 && g.d > 0.06 && x >= g.x && x <= g.x + g.w && y >= g.y && y <= g.y + g.h
    );
  if (!parts.length) return point.slice();
  return [x, y, sign > 0 ? Math.max(...parts.map((g) => g.z + g.d)) : Math.min(...parts.map((g) => g.z))];
}

// Стабілізація положення моделей зброї, прицілювання, віддача та анімації.

let viewModelRecovery = 0;
function viewNumber(x, fallback = 0, min = -Infinity, max = Infinity) {
  return Number.isFinite(x) ? clamp(x, min, max) : fallback;
}
function finiteViewGait() {
  const m = firstPersonMotionState;
  return {
    speed: viewNumber(m.speed, 0, 0, 12),
    phase: viewNumber(m.phase),
    walk: viewNumber(m.walk, 0, 0, 1),
    ads: viewNumber(m.ads, 0, 0, 1)
  };
}
function finiteViewMovement() {
  const m = motionViewmodelMotion;
  return {
    sprint: viewNumber(m.sprint, 0, 0, 1),
    handX: viewNumber(m.handX, 0, -0.25, 0.25),
    handY: viewNumber(m.handY, 0, -0.38, 0.38),
    handZ: viewNumber(m.handZ, 0, -0.25, 0.25),
    tilt: viewNumber(m.tilt, 0, -0.4, 0.4),
    pitch: viewNumber(m.pitch, 0, -0.35, 0.35),
    wall: viewNumber(m.wall, 0, 0, 1)
  };
}
function safeViewReload(r) {
  if (!r?.active || !Number.isFinite(r.t)) return { active: false, t: 0, dip: 0, pull: 0, hand: 0, fore: 0 };
  return {
    ...r,
    t: viewNumber(r.t, 0, 0, 1),
    dip: viewNumber(r.dip, 0, 0, 1),
    pull: viewNumber(r.pull, 0, 0, 1),
    hand: viewNumber(r.hand, 0, 0, 1),
    fore: viewNumber(r.fore, 0, 0, 1)
  };
}
function safeViewShot(r) {
  return {
    raise: viewNumber(r?.raise, 0, 0, 1),
    slide: viewNumber(r?.slide, 0, 0, 1),
    pump: viewNumber(r?.pump, 0, 0, 1),
    bolt: viewNumber(r?.bolt, 0, 0, 1),
    flash: viewNumber(r?.flash, 0, 0, 1)
  };
}

function viewModelVisible(model, origin, axes, scale) {
  const aspect =
      typeof canvas !== 'undefined' ? Math.max(0.5, canvas.width / Math.max(1, canvas.height)) : 16 / 9,
    vertical = Math.tan((35 * Math.PI) / 180);

  for (const g of model) {
    if (!g || g.w * g.h * g.d < 0.003 || g.sightSprintEffect) continue;
    const px = (g.x + g.w * 0.5) * scale,
      py = (g.y + g.h * 0.5) * scale,
      pz = (g.z + g.d * 0.5) * scale;
    const x = origin[0] + px * axes[0][0] + py * axes[1][0] + pz * axes[2][0],
      y = origin[1] + px * axes[0][1] + py * axes[1][1] + pz * axes[2][1],
      z = origin[2] + px * axes[0][2] + py * axes[1][2] + pz * axes[2][2];
    if (z < -0.09 && Math.abs(x) < -z * vertical * aspect * 0.96 && Math.abs(y) < -z * vertical * 0.96)
      return true;
  }
  return false;
}

// Робочий буфер позицій: повторно використовуємо пам'ять між кадрами.
let viewFitCenters = new Float64Array(0);
function viewFitDepth(centers, count, dx, dy, h, v) {
  let best = Infinity;
  const hx = h * 0.91, vy = v * 0.91;
  for (let i = 0; i < count; i += 3)
    best = Math.min(best, Math.max(Math.abs(centers[i] - dx) / hx,
      Math.abs(centers[i + 1] - dy) / vy, 0.22) + centers[i + 2]);
  return best;
}
function fitAnimatedView(model, origin, axes, scale, ads) {
  const aspect = Math.max(0.5, canvas.width / Math.max(1, canvas.height)),
    v = Math.tan((35 * Math.PI) / 180),
    h = v * aspect;
  if (viewFitCenters.length < model.length * 3)
    viewFitCenters = new Float64Array(model.length * 3);
  const centers = viewFitCenters;
  let count = 0;
  for (const g of model) {
    if (!g || g.w * g.h * g.d < 0.003 || g.sightSprintEffect || g.motionPart) continue;
    const x = (g.x + g.w * 0.5) * scale,
      y = (g.y + g.h * 0.5) * scale,
      z = (g.z + g.d * 0.5) * scale;
    // Ті самі локальні центри та порядок додавання, без map/reduce на кожній деталі.
    for (let i = 0; i < 3; i++)
      centers[count++] = origin[i] + (0 + x * axes[0][i] + y * axes[1][i] + z * axes[2][i]);
  }
  if (!count) return origin;
  const best = viewFitDepth(centers, count, 0, 0, h, v);
  if (best <= 0) return origin;

  const [x, y, z] = origin;
  const shiftX = clamp(x, -0.13, 0.13) * Math.min(1, best * h * 4) * (1 - ads);
  const shiftY = clamp(y, -0.18, 0.18) * Math.min(1, best * v * 4) * (1 - ads);
  return [x - shiftX, y - shiftY, z - Math.max(0, viewFitDepth(centers, count, shiftX, shiftY, h, v))];
}
// Статичний упор приклада залежить лише від геометрії варіанта GLB.
// Як і хват та приціл, кешуємо за самим масивом моделі.
const viewModelHeel = new WeakMap();
function viewHeelLocal(model) {
  if (viewModelHeel.has(model)) return viewModelHeel.get(model);
  let rear = Infinity;
  for (const g of model)
    if (!g.sightSprintEffect && !g.motionPart) rear = Math.min(rear, g.x);
  let heel = null;
  for (const g of model)
    if (g.x < rear + 0.12 && g.h > 0.1 && g.d > 0.08 && !g.sightSprintEffect &&
        (!heel || g.h * g.d > heel.h * heel.d)) heel = g;
  const local = heel ? [heel.x, heel.y + heel.h * 0.48, heel.z + heel.d * 0.5] : [rear, 0, 0];
  viewModelHeel.set(model, local);
  return local;
}
// Межа моделі з урахуванням актуальної анімації. Однакові рухомі групи
// мають один offset за кадр, статичні деталі не потребують векторів.
function viewRearDepth(model, z, sc, axes, rp, motion, type) {
  let rearZ = -Infinity;
  const ax = axes[0][2], ay = axes[1][2], az = axes[2][2],
    ex = Math.abs(ax), ey = Math.abs(ay), ez = Math.abs(az);
  const offsets = new Map();
  for (const g of model) {
    let dx = 0, dy = 0, dz = 0;
    if (g.motionPart) {
      let d = offsets.get(g.motionPart);
      if (!d) { d = visualPartOffset(g.motionPart, rp, motion, type); offsets.set(g.motionPart, d); }
      [dx, dy, dz] = d;
    }
    const x = g.x + g.w / 2 + dx, y = g.y + g.h / 2 + dy, zz = g.z + g.d / 2 + dz;
    // Зберігаємо формулу площини та порядок арифметичних операцій.
    const depth = 0 + x * ax + (g.w / 2) * ex + y * ay + (g.h / 2) * ey + zz * az + (g.d / 2) * ez;
    rearZ = Math.max(rearZ, z + sc * depth);
  }
  return rearZ;
}
function stableViewPlacement(model, s, scale, ads) {
  const sc = viewNumber(scale, 0.3, 0.05, 0.85),
    rear = model.reduce((r, g) => (Number.isFinite(g.x) ? Math.min(r, g.x) : r), Infinity),
    front = model.reduce((r, g) => (Number.isFinite(g.x + g.w) ? Math.max(r, g.x + g.w) : r), -Infinity),
    mid = Number.isFinite(rear + front) ? (rear + front) * 0.5 : 0;
  const axes = [
      [0, 0, -1],
      [0, 1, 0],
      [1, 0, 0]
    ],
    aspect =
      typeof canvas !== 'undefined' ? Math.max(0.5, canvas.width / Math.max(1, canvas.height)) : 16 / 9;
  return {
    x: (s === 2 ? 0.36 : s === 1 ? 0.32 : 0.18) * (1 - ads) * Math.min(1, aspect / 1.4),
    y: -(s === 2 ? 0.36 : 0.27) * (1 - ads) - 0.1 * ads,
    z: -0.72 + mid * sc,
    sc,
    axes
  };
}

// Незалежна від упору приклада поза прицілювання. Точки з реального
// варіанта моделі; плечі та руки надалі використовують той самий transform.
const adsEyeAnchors = new WeakMap();
function adsEyeAnchor(model) {
  if (adsEyeAnchors.has(model)) return adsEyeAnchors.get(model);
  const sights = model.filter((g) => g.sightSprintEffect && Number.isFinite(g.lineSprintEffect));
  if (!sights.length) { adsEyeAnchors.set(model, null); return null; }
  const line = sights[0].lineSprintEffect,
    kind = sights[0].sightSprintEffect;
  const crossing = sights.filter((g) => g.y <= line + 0.012 && g.y + g.h >= line - 0.012);
  if (!crossing.length) { adsEyeAnchors.set(model, null); return null; }
  const x = Math.min(...crossing.map((g) => g.x));
  const back = crossing.filter((g) => g.x <= x + 0.045);
  const left = Math.min(...back.map((g) => g.z)),
    right = Math.max(...back.map((g) => g.z + g.d));
  const tube = back.find(g => g.sightRearWidth);
  const heelX = viewHeelLocal(model)[0];
  // Вибираємо торець приклада, а не весь ресивер. Його верхня межа
  // потрібна для перевірки, що він за камерою або нижче краю кадру.
  const heel = model.filter(g => !g.sightSprintEffect && !g.motionPart &&
    g.x <= heelX + 0.025 && g.h > 0.1 && g.d > 0.08)
    .sort((a,b) => b.h*b.d-a.h*a.d)[0];
  const anchor = {
    x, line, center: tube ? tube.z + tube.d / 2 : (left + right) / 2,
    width: tube?.sightRearWidth || right - left, kind,
    heel: heel ? { front: heel.x + heel.w, top: heel.y + heel.h, rear: heel.x } : null
  };
  adsEyeAnchors.set(model, anchor);
  return anchor;
}
function closeAdsView(model, type, scale, axes, origin, ads, kick = 0) {
  if (ads <= 0) return origin;
  const sight = adsEyeAnchor(model);
  if (!sight) return origin;
  const pistol = type === 'PISTOL',
    iron = sight.kind === 'iron',
    magnified = sight.kind.startsWith('scope');
  // Різна екранна величина цілика та оптики; пістолет лишається на
  // витягнутих руках. Дистанція береться від заднього прицілу, не приклада.
  const vertical = Math.tan((35 * Math.PI) / 180),
    fraction = iron ? (pistol ? 0.095 : 0.15) : magnified ? 0.23 : 0.21,
    min = iron ? (pistol ? 0.38 : 0.14) : pistol ? 0.32 : 0.15,
    max = iron ? (pistol ? 0.50 : 0.26) : pistol ? 0.46 : 0.36;
  let relief = clamp(sight.width * scale / (2 * vertical * fraction), min, max);
  const heel = sight.heel;
  if (!pistol && heel && (sight.x - heel.rear) * scale > 0.13) {
    // Чим коротший приклад, тим ближче мусить бути камера. Дозволяємо
    // штатне відсікання площиною камери; геометрію не ховаємо й не масштабуємо.
    const clearance = scale * (sight.x - heel.front +
      Math.max(0, sight.line - heel.top) / vertical * 0.92);
    relief = Math.min(relief, Math.max(0.12, clearance - 0.025));
  }
  const distance = Math.max(0.105, relief - clamp(kick, 0, 0.035));
  // Компенсуємо штатне зміщення пістолета в emitFirearmView, щоб
  // координата прицілу після спільного перетворення була точно в центрі.
  const offset = axes[0].map((v,i) => scale * (sight.x*v +
    sight.line*axes[1][i] + sight.center*axes[2][i]) + (pistol ? 0.055*v : 0));
  const target = [-offset[0], -offset[1], -distance - offset[2]];
  const t = clamp(ads, 0, 1);
  return origin.map((v,i) => v + (target[i]-v)*t);
}

function firearmViewAxes(angle, airPitch, roll) {
  const sp = Math.sin(airPitch),
    cp = Math.cos(airPitch),
    sa = Math.sin(angle),
    ca = Math.cos(angle),
    cr = Math.cos(roll),
    sr = Math.sin(roll);
  return [
    [-sa, 0, -ca],
    [-ca * sr, cr, sa * sr],
    [ca * cr, sr, -sa * cr]
  ].map(([a, b, c]) => [a, b * cp - c * sp, b * sp + c * cp]);
}
function emitFirearmView(
  model,
  type,
  sideId,
  sc,
  axes,
  origin,
  ads,
  rp,
  motion,
  float,
  palette,
  emit,
  observedAge = null
) {
  const pistol = type === 'PISTOL',
    partType = pistol ? sideId : type;
  window.warmWeaponMotion?.(partType);
  // Вилучаємо спільне погойдування з розрахунку пози й застосовуємо його до кожної вершини рівно один раз.
  const shared = float.sharedOffset || [0, 0, 0],
    base = origin.map((v, i) => v - shared[i] + (pistol ? axes[0][i] * 0.055 : 0)),
    rawEmit = emit;
  emit = (p, ...args) =>
    rawEmit(
      p.map((v, i) => v + shared[i]),
      ...args
    );
  const pt = (a, b, c) => base.map((v, i) => v + sc * (a * axes[0][i] + b * axes[1][i] + c * axes[2][i]));
  if (
    observedAge === null &&
    rp.active &&
    rp.t >= 0.18 &&
    rp.t < MAGAZINE_RELEASE_PHASE &&
    reloadMagazinePhase(rp) === 'old' &&
    typeof rememberMagazinePose === 'function'
  ) {
    const magParts = model.filter((g) => g.motionPart === 'mag');
    if (magParts.length) {
      const lo = ['x', 'y', 'z'].map((k) => Math.min(...magParts.map((g) => g[k]))),
        hi = ['x', 'y', 'z'].map((k, i) => Math.max(...magParts.map((g) => g[k] + g[['w', 'h', 'd'][i]]))),
        center = lo.map((v, i) => (v + hi[i]) / 2),
        point = pt(...animatedPartPoint(model, 'mag', center, rp, motion, partType)).map(
          (v, i) => v + shared[i]
        );
      rememberMagazinePose(point, model, partType);
    }
  }
  const muzzlePart = findMuzzleMeshPart(model);
  let muzzlePose = null;
  for (const g of model) {
    if (!visibleReloadPart(g.motionPart, rp)) continue;
    const p = animatedPartPoint(
      model,
      g.motionPart,
      [g.x + g.w / 2, g.y + g.h / 2, g.z + g.d / 2],
      rp,
      motion,
      partType
    );
    const center = pt(...p),
      partAxes = reloadPartAxes(axes, reloadPartAngle(g.motionPart, rp));
    emit(center, partAxes, [g.w * sc, g.h * sc, g.d * sc], g.c, g.shape);
    if (g === muzzlePart)
      muzzlePose = getMuzzleMeshPose(
        g,
        center.map((v, i) => v + shared[i]),
        partAxes,
        sc
      );
  }
  // Риг визначає цілі обох рук до створення будь-якої сітки.
  const armPoses = viewmodelRig.solve(model, type, partType, sc, axes, pt, ads, rp, motion);
  for (const pose of armPoses) viewmodelRig.render(pose, axes, palette, emit, shared);
  // Власний і спостережуваний ствол мають спільну геометрію полум’я.
  if (
    muzzlePose &&
    motion.flash > 0 &&
    cfg.effects !== false &&
    ads < 0.08 &&
    (observedAge !== null || !aim)
  ) {
    queueMuzzle(
      muzzlePose.point,
      observedAge ?? performance.now() - shotAtWeaponFinishes,
      pistol ? 0.085 : /^VX|^EX/.test(type) ? 0.135 : 0.105,
      true,
      partType,
      muzzlePose.forward,
      observedAge === null ? shotAtWeaponFinishes : performance.now() - observedAge
    );
  }
  if (observedAge === null) viewMuzzle(muzzlePose, type);

  return (a, b, c) => pt(a, b, c).map((v, i) => v + shared[i]);
}

// Відображення спорядження від першої особи для власної камери та спостерігача.

// Використовує ті самі моделі та анімаційний рушій для власної камери і спостереження.
const observedEquipState = new WeakMap();
function drawWeapon(observed = null) {
  // Власний гравець зберігає звичайну послідовність спеціальних анімацій.
  if (!observed) {
    if (state === 'teamselect' && !battleRedeploy) return;
    // Ініціалізуємо діставання перед першим видимим кадром, також для нестрілецького спорядження.
    syncSpawnWeaponMotion();
    if (player.dead || player.awaitingDeployment || scopeVisible()) return;
    if (modeIndex === 5 && player.zombie) return drawZombie();
    if (typeof drawThrow === 'function' && drawThrow()) return;
    if (typeof drawMine === 'function' && drawMine()) return;
    if (typeof drawHeavy === 'function' && drawHeavy()) return;
    if (typeof drawKnife === 'function' && drawKnife()) return;
    if (typeof drawShovel === 'function' && drawShovel()) return;
    if (typeof drawBlock === 'function' && drawBlock()) return;
    return drawWeaponPose(null, player, slot, classDef, ownedEquipmentState);
  }
  // Не змінює локального гравця, зброю, боєприпаси чи мережевий стан.
  if (observed.dead || observed.awaitingDeployment) return;
  const v = visualLoadout(observed); // Актуальні мережеві параметри спорядження.
  const info = equipmentEquipmentRuntime(observed); // Модель предмета, який зараз у руках.
  const active = info.type === 'SHOVEL' ? 7 : displaySlot(observed); // Активний слот бійця.
  const m = actorMotion(observed); // Плавна фаза руху й прицілювання.
  const now = performance.now(); // Час відображення поточного кадру.
  const gun = classes[v.primaryWeaponClass] || classes.kx12; // Зброя саме вибраного гравця.
  let previous = observedEquipState.get(observed); // Зберігає час перемикання зброї.
  if (!previous || previous.spawn !== observed.spawn || previous.slot !== active) {
    previous = { spawn: observed.spawn, slot: active, at: previous ? now : -Infinity };
    observedEquipState.set(observed, previous);
  }
  const age =
    observed.shotSpawn152 === observed.spawn && observed.shotSlot152 === active
      ? now - (observed.shotAt152 ?? -Infinity)
      : Infinity;
  // Використовує реальну подію вистрілу та час зміни спорядження.
  const ctx = {
    info,
    m,
    age,
    raiseAge: now - Math.max(previous.at, observed.renderEquipAt147 ?? -Infinity),
    v
  };
  if (observed.zombie) return drawZombie(observed, m); // Анімація рук зараженого.
  if (info.throwAge != null)
    return drawThrow(observed, {
      poseTime: info.throwAge,
      released: info.throwAge >= 310,
      kind: observed.throwKind || v.grenadeKind147
    });
  if (info.type === 'SHOVEL' || (active === 4 && v.knife123 === 'bx06'))
    return drawShovel(active === 4, observed, m);
  return drawWeaponPose(ctx, observed, active, gun, { side: v.side110 });
}
// Малює зброю та руки з єдиною геометрією, віддачею та прив'язками кистей.
function drawWeaponPose(observed, player, slot, classDef, ownedEquipmentState) {
  // У спостереженні використовуються лише дані вибраного актора.
  const m = observed?.m,
    age = observed?.age;
  beginGameView(.08);
  const gait = m
      ? { speed: m.speed, phase: m.phase, walk: m.blend, ads: slot <= 2 ? m.aimBlend || 0 : 0 }
      : finiteViewGait(),
    float = m
      ? {
          sprint: m.sprint || 0,
          handX: 0,
          handY: -(m.land || 0) * 0.35,
          handZ: 0,
          tilt: 0,
          pitch: 0,
          wall: m.wall || 0
        }
      : finiteViewMovement(),
    rp = safeViewReload(observed ? actorReload(player, observed.info) : reloadPose()),
    viewmodelSafeShot = safeViewShot(
      observed
        ? firearmVisualMotion(age, observed.raiseAge)
        : motionVisual(slot === 2 ? 'PISTOL' : classDef.gun)
    );
  // Повернення після гранати вже має окрему часову криву raise:
  // не опускаємо ту саму модель двічі.
  let sw = observed || (slot <= 2 && grenadeRaise)
      ? 0
      : typeof weaponSwap === 'number'
        ? smoothEquipPose(viewNumber(weaponSwap, 0, 0, 1))
        : 0;
  let type = slot === 2 ? 'PISTOL' : classDef.gun,
    sc = viewNumber(heldScale(type, slot, ownedEquipmentState.side), 0.3, 0.05, 0.85) * (slot <= 2 ? 1.07 : 1);
  let sprint = (float.sprint || 0) * (1 - gait.ads);
  const adsAiming = slot <= 2 ? gait.ads : 0,
    restAiming = 1 - adsAiming;
  let x =
      (slot === 2 ? 0.22 : 0.4) * (1 - gait.ads) + 0.135 * sprint,
    y =
      -0.205 -
      0.145 * (1 - gait.ads) +
      (slot <= 2 ? 0 : rp.dip * 0.13) -
      sw * 0.2 -
      0.075 * sprint,
    z = (slot === 2 ? -0.86 : -0.98) + (slot > 2 && !observed ? .10 * sprint : 0);
  if (slot === 3) {
    sc = 0.4;
    x = 0.12 + Math.sin(gait.phase) * 0.008 * gait.walk;
    y = -0.39 + Math.sin(gait.phase * 2) * 0.005 * gait.walk - sw * 0.12;
    z = -0.98;
  }
  let col = slot === 1 && !observed ? weaponColor() : [0.25, 0.27, 0.29],
    dark = [0.11, 0.13, 0.15],
    fpPalette = firstPersonPalette(player, classDef.gun),
    skin = fpPalette.skin,
    sleeve = fpPalette.cloth;
  let model = observed
    ? observed.info.mesh
    : slot > 2
      ? gearModel(slot)
      : combatFirearm(type, ownedEquipmentState.side, slot === 2 ? sideFinishSelection : primaryFinishSelection, activeOptic(type)).mesh;
  if (slot <= 2) {
    const actualPlace = adsPlacement(type, ownedEquipmentState.side, sc, adsAiming, model);
    let grip = gripPoints(type, model, slot === 2 ? 'side' : 'primary').right;
    z = (slot === 2 ? -0.86 : -0.83) + grip[0] * sc;
    x =
      actualPlace.x +
      (slot === 2 ? 0.005 : modelLength(type) < 0.8 ? -0.065 : 0.005) * restAiming +
      (x - (slot === 2 ? 0.22 : 0.4) * (1 - gait.ads)) * restAiming;
    y = actualPlace.y + (y - (-0.205 - 0.145 * (1 - gait.ads)) + 0.065) * restAiming;
  }
  if (slot === 3 && !observed) model = blockEquipmentMesh(selectedSupply(), player.team);
  if (observed && slot > 2) sc = slot === 3 ? 0.4 : observed.info.scale || 0.3;
  if (slot === 4 || slot === 6 || slot === 8) sc *= 1.07;
  let swing =
    slot === 4 || slot === 7
      ? Math.sin(
          Math.PI *
            Math.min(
              1,
              Math.max(
                0,
                (performance.now() -
                  (observed ? (player.knifeSwing ?? player.digSwing ?? -Infinity) : knifeAt)) /
                  (slot === 7 ? 340 : 225)
              )
            )
        )
      : 0;
  x -= swing * 0.27;
  y += swing * 0.12;
  z -= swing * 0.19;
  let buildSwing =
    slot === 3
      ? Math.sin(
          Math.PI *
            Math.min(
              1,
              Math.max(
                0,
                (performance.now() - (observed ? (player.blockSwing30 ?? -Infinity) : blockAt)) / 260
              )
            )
        )
      : 0;
  x -= buildSwing * 0.02;
  y += buildSwing * 0.16;
  z -= buildSwing * 0.12;
  // Один спільний рух GLB та обох кистей. При наведенні він плавно зникає.
  const turn = observed ? [0, 0, 0] : heldTurnOffset();
  const sharedOffset = [
    (float.handX + turn[0]) * restAiming,
    (float.handY + turn[1]) * restAiming,
    float.handZ * restAiming
  ];
  x += sharedOffset[0];
  y += sharedOffset[1];
  z += sharedOffset[2];
  y -= viewmodelSafeShot.raise * 0.28;
  if (slot <= 2 && !observed) {
    let down = performance.now() - pickupLower;
    if (down >= 0 && down < 150) y -= (0.35 * down) / 150;
    else if (down >= 150 && down < 450 && pickupAt < pickupLower) y -= 0.35 * (1 - (down - 150) / 300);
    let age = performance.now() - pickupAt;
    if (age >= 0 && age < 450 && raiseAt!==-Infinity) {
      y -= 0.23 * (1 - age / 450);
      z += 0.08 * (1 - age / 450);
    }
  }
  z += viewmodelSafeShot.raise * 0.09;
  let visualKick =
    slot <= 2
      ? viewNumber(
          observed ? recoilCurve(age, type) : localFirearmRecoil(performance.now(), slot, type),
          0,
          0,
          0.2
        )
      : 0;
  // Візуальний імпульс додається після стабілізації положення,
  // щоб підгонка моделі не поглинала зміщення під час стрільби.
  let wall = (float.wall || 0) * (1 - 0.65 * adsAiming);
  z += wall * (slot === 1 ? 0.075 : 0.05);
  y -= wall * 0.1;
  x += wall * 0.025;
  let angle =
      (slot === 3
        ? 0.1
        : (slot === 2
            ? 0.055
            : /^MX/.test(type)
              ? 0.19
              : /^VX/.test(type)
                ? 0.17
                : /^EX/.test(type)
                  ? 0.21
                  : /^HX/.test(type)
                    ? 0.2
                    : 0.19) *
          (1 - gait.ads)) +
      swing * 1.45 +
      buildSwing * 1.05 +
      (slot <= 2 ? 0 : rp.yaw ?? rp.dip * 0.43) +
      viewmodelSafeShot.raise * 0.28 +
      wall * 0.14 +
      0.12 * sprint,
    // Поворот моделі задають рух гравця та інші анімації, а не імпульс пострілу.
    airPitch = (float.pitch || 0) * restAiming + 0.62 * sprint + (slot <= 2 ? 0 : rp.pitch || 0),
    roll = (slot <= 2 ? 0 : rp.roll ?? rp.dip * 0.35) * restAiming +
      (float.tilt + turn[0] * .75) * restAiming - 0.22 * sprint,
    axes = firearmViewAxes(angle, airPitch, roll);
  const rotationSafeSpawn =
    slot === 4 ? ((observed ? observed.v.knife123 : knifeChoice) === 'bx04' ? -0.88 : 0.67) : 0;
  let weaponAxes = rotationSafeSpawn
    ? axes.map((v, i) =>
        i === 0
          ? v.map((q, j) => q * Math.cos(rotationSafeSpawn) + axes[1][j] * Math.sin(rotationSafeSpawn))
          : i === 1
            ? v.map((q, j) => q * Math.cos(rotationSafeSpawn) - axes[0][j] * Math.sin(rotationSafeSpawn))
            : v
      )
    : axes;
  let rearDepth = null, rearOriginZ = z;
  if (model.length) {
    const rearZ = viewRearDepth(model, z, sc, axes, {active:false}, viewmodelSafeShot, type);
    rearDepth = rearZ;
    if (slot === 1) {
      const local = viewHeelLocal(model);
      const heelZ = z + sc * local.reduce((n, v, i) => n + v * axes[i][2], 0);
      const baseZ = -0.83 + gripPoints(type, model, 'primary').right[0] * sc;
      const shift = clamp(z - baseZ, -0.045, 0.075) - 0.08 * sprint;
      const heelTarget = -0.33 - 0.045 * adsAiming + shift + 0.075 * restAiming * (1 - sprint);
      z += heelTarget - heelZ;
      z -= Math.max(0, rearZ + heelTarget - heelZ + 0.19);
    } else z -= Math.max(0, rearZ + (slot === 2 ? 0.29 : 0.2));
  }
  if (slot === 2) {
    x -= 0.27 * restAiming;
    y += 0.06 * restAiming;
    z -= 0.1 * restAiming;
  } else if (slot === 1) {
    x -= (/^MX/.test(type) ? 0.02 : 0.04) * restAiming;
    y -= (/^MX/.test(type) ? 0.01 : 0.035) * restAiming;
  }
  if (slot <= 2 && [x, y, z, sc, ...axes.flat()].every(Number.isFinite)) {
    [x, y, z] = fitAnimatedView(model, [x, y, z], axes, sc, adsAiming);
  }
  if (
    ![x, y, z, sc, ...axes.flat()].every(Number.isFinite) ||
    !viewModelVisible(model, [x, y, z], axes, sc)
  ) {
    const safe = stableViewPlacement(model, slot, sc, adsAiming);
    ({ x, y, z, sc } = safe);
    for (let i = 0; i < 3; i++) axes[i] = safe.axes[i];
    weaponAxes = axes;
    rearDepth = null;
    viewModelRecovery++;
  }
  let recoilOffset = 0, recoilSide = 0;
  if (slot <= 2) {
    const aimBlend = adsAiming * (1 - rp.dip) * (1 - viewmodelSafeShot.raise) * (1 - sw);
    const settled = [x, y, z];
    const idlePose = closeAdsView(model, type, sc, axes, settled, aimBlend);
    if (visualKick > 0) {
      // Зазор береться від уже стабілізованого положення моделі; не запускаємо
      // повторний обхід GLB на кожному пострілі, якщо базова геометрія незмінна.
      const rear = rearDepth === null
        ? viewRearDepth(model, z, sc, axes, {active:false}, viewmodelSafeShot, type)
        : rearDepth + z - rearOriginZ;
      const travel = Math.min(visualKick, Math.max(0, -0.09 - rear));
      [x, y, z] = closeAdsView(model, type, sc, axes, [x, y, z + travel], aimBlend, visualKick * 0.4);
      recoilOffset = z - idlePose[2];
      // Невеликий спільний екранний зсув при ADS: рух відчувається
      // не тільки на ближній частині прицілу. Камера та напрямок пострілу незмінні.
      recoilSide = recoilOffset * 0.18 * aimBlend;
      x += recoilSide;
    } else [x, y, z] = idlePose;
  }
  // Однакова трансформація зброї та рукавичок. Риг обчислює хват без
  // імпульсу, який потім додається до всієї групи, тому кисті не ковзають.
  float.sharedOffset = [sharedOffset[0] + recoilSide, sharedOffset[1], sharedOffset[2] + recoilOffset];
  // Справжня перезарядка обертає зброю навколо контакту правої руки.
  // Положення не залежить від зміни межі рухомого магазина.
  if (rp.active && slot <= 2) {
    const pose = {x:0, y:-rp.dip*.075, z:0,
      yaw:rp.yaw||0,pitch:rp.pitch||0,roll:rp.roll||0};
    const rotated=firearmViewAxes(angle+pose.yaw,airPitch+pose.pitch,roll+pose.roll);
    const contact=fpGripContacts(type,model,slot===2?'side':'primary').right;
    let grip=contact.point.slice();
    if(slot===2 && contact.part){
      const h=contact.part;
      grip=[h.x+h.w*.48+.055/sc,h.y+h.h*.72,h.z+h.d*.5];
    }else grip=fpTriggerGripPoint(contact);
    [x,y,z]=reloadGripOrigin([x,y,z],axes,rotated,grip,sc,pose);
    axes=rotated;weaponAxes=axes;
  }
  function pt(a, b, c) {
    return [
      x + sc * (a * axes[0][0] + b * axes[1][0] + c * axes[2][0]),
      y + sc * (a * axes[0][1] + b * axes[1][1] + c * axes[2][1]),
      z + sc * (a * axes[0][2] + b * axes[1][2] + c * axes[2][2])
    ];
  }
  function emit(center, A, size, color, shape) {
    emitMeshPrimitives(view.data, center, A, size, color, shape);
  }
  if (slot <= 2)
    emitFirearmView(
      model,
      type,
      ownedEquipmentState.side,
      sc,
      axes,
      [x, y, z],
      adsAiming,
      rp,
      viewmodelSafeShot,
      float,
      fpPalette,
      emit,
      observed ? age : null
    );
  else
    for (let g of model) {
      let [dx, dy, dz] = visualPartOffset(g.motionPart, rp, viewmodelSafeShot, type);
      const v = [g.x + g.w / 2 + dx, g.y + g.h / 2 + dy, g.z + g.d / 2 + dz],
        anchor = slot === 4 ? gripPoints('KNIFE', model, 'gear').right : [-0.46, -0.12, 0.04],
        pos = rotationSafeSpawn
          ? pt(...anchor).map(
              (q, i) => q + sc * v.reduce((n, val, j) => n + (val - anchor[j]) * weaponAxes[j][i], 0)
            )
          : pt(...v);
      emit(pos, weaponAxes, [g.w * sc, g.h * sc, g.d * sc], g.c, g.shape);
    }
  function arm(a, b, right = false, kind = 'carry', basis = axes) {
    a = [a[0] + float.handX * 0.22, a[1] + float.handY * 0.22, a[2]];
    return fpArm(a, b, basis, kind, right, fpPalette, emit);
  }
  if (slot === 3) {
    const carryBasis = [
      [0, 0, -1],
      [0, 1, 0],
      [1, 0, 0]
    ];
    arm([0.48, -0.67, -0.24], pt(-0.12, -0.34, 0.64), true, 'block', carryBasis);
    arm([-0.48, -0.67, -0.24], pt(-0.12, -0.34, -0.64), false, 'block', carryBasis);
  } else if (slot <= 2) {
  } else if (slot === 4) {
    const handle = pt(...gripPoints('KNIFE', model, 'gear').right);
    arm([0.44, -0.64, -0.22], handle, true, 'blade', weaponAxes);
    const freeBasis = [
        [0, 0, -1],
        [0, 1, 0],
        [1, 0, 0]
      ],
      idle = [-0.47 + float.handX * 0.2, -0.61 + float.handY * 0.24, -0.64 + float.handZ * 0.22];
    fpArm([-0.48, -0.69, -0.24], idle, freeBasis, 'free', false, fpPalette, emit);
  } else if (slot === 6) {
    const q = gripPoints('GRENADE_CARRY', model, 'gear');
    fpArm(
      [0.44, -0.69, -0.24],
      pt(...fpGearSideContact(model, q.right, 1)),
      axes,
      'carry',
      true,
      fpPalette,
      emit,
      { contactNormal292: axes[2], overlap292: 0.03 }
    );
    fpArm(
      [-0.48, -0.69, -0.24],
      [-0.43 + .04 * sprint, -0.6 - .035 * sprint, -0.67 + .12 * sprint],
      [
        [0, 0, -1],
        [0, 1, 0],
        [1, 0, 0]
      ],
      'free',
      false,
      fpPalette,
      emit
    );
  } else {
    const q = gripPoints('SPECIAL', model, 'gear');
    arm([0.44, -0.69, -0.24], pt(...q.right), true);
    arm([-0.44, -0.69, -0.24], pt(...q.left), false);
  }
  upload(view);
  draw(view);
}
