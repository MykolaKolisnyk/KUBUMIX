// Точки контакту долонь зі зброєю.

'use strict';

const gripPointCache = new WeakMap();
function gripPoints(type, model, kind = 'primary') {
  let per = gripPointCache.get(model);
  if (!per) {
    per = new Map();
    gripPointCache.set(model, per);
  }
  const key = type + ':' + kind;
  if (!per.has(key)) per.set(key, computeGripPoints(type, model, kind));
  return per.get(key);
}
// Спільний пошук рукоятки моделі для звичайного хвату й анімації перезаряджання.
function firearmHandle(model) {
  return model
    .filter((g) => (g.shape?.split('|item/')[0] === 'grip' || g.contactRole204 === 'grip') && g.y < -0.15 && g.h > 0.15)
    .sort((a, b) => b.w * b.h * b.d - a.w * a.h * a.d)[0];
}
function computeGripPoints(type, model, kind = 'primary') {
  const heavy = model.find((g) => g.heavyGrip70)?.heavyGrip70;
  if (heavy && type === 'SPECIAL') return { right: heavy.right, left: heavy.left };
  if (type === 'BLOCKS') return { right: [-0.42, 0.08, 0.44], left: [-0.42, 0.08, -0.44] };
  if (type === 'GRENADE_CARRY') return { right: [-0.08, -0.24, 0.14], left: [0, 0, 0] };
  if (type === 'MINE_CARRY') {
    const positive = Math.max(0.25, ...model.map((g) => g.z + g.d)),
      negative = Math.min(-0.25, ...model.map((g) => g.z));
    return { right: [-0.18, -0.07, positive], left: [0.075, -0.07, negative] };
  }

  const spec = specs[type],
    style = spec?.[6];
  const grip = firearmHandle(model);
  const right = grip
    ? [grip.x + grip.w * 0.49, grip.y + grip.h * 0.48, grip.z + grip.d * 0.5]
    : [-0.35, -0.28, 0.02];
  if (kind === 'side') {
    const high = grip ? [grip.x + grip.w * 0.48, grip.y + grip.h * 0.72, grip.z + grip.d * 0.5] : right;
    return { right: high, left: [high[0] + 0.025, high[1] - 0.095, high[2]] };
  }
  if (type === 'KNIFE')
    return model[0]?.meleeGrip71 || { right: [-0.46, -0.04, 0], left: [-0.22, -0.28, -0.35] };
  if (type === 'SHOVEL')
    return toolMotion.shovelContacts;
  if (kind !== 'primary' || !spec) return { right: [-0.3, -0.2, 0.1], left: [0.18, -0.22, -0.18] };
  if (type === 'MX30') return { right: [-0.55, -0.15, 0.075], left: [0.38, -0.23, -0.1] };
  const support = model.find((g) => g.contactRole203 === 'support');
  if (support) {
    const q = style === 'scope' ? 0.35 : style === 'pump' ? 0.52 : 0.44;
    return { right, left: [support.x + support.w * q, support.y - 0.04, support.z + support.d * 0.2] };
  }
  const end = -0.64 + spec[0],
    span = spec[1],
    x =
      end +
      span *
        (style === 'pump'
          ? 0.48
          : style === 'scope'
            ? 0.3
            : style === 'bull'
              ? 0.55
              : style === 'short' || style === 'vector'
                ? 0.28
                : style === 'box'
                  ? 0.34
                  : 0.39);
  const candidates = model
    .filter((g) => !g.motionPart || g.motionPart === 'fore')
    .filter(
      (g) =>
        g.x <= x && g.x + g.w >= x && g.y < 0.15 && g.y + g.h > -0.25 && g.d > 0.12 && g.h > 0.1 && g.y > -0.3
    );
  const moving = weaponPumpMotion(type) ? candidates.filter((g) => g.motionPart === 'fore') : [];
  const fore = (moving.length ? moving : candidates).sort((a, b) => a.y - b.y)[0];
  return { right, left: [x, fore ? fore.y - 0.04 : -0.21, fore ? fore.z + fore.d * 0.2 : -0.06] };
}

function mineCarryOffset(A, sign, pad = 0.112) {
  return vadd(vmul(A[2], sign * pad), vadd(vmul(A[1], -0.092), vmul(A[0], -0.012)));
}

const stockCache = new WeakMap();
function stockGeometry(mesh) {
  let result = stockCache.get(mesh);
  if (result) return result;
  const pieces = mesh.filter((m) => !m.sightSprintEffect && !m.motionPart),
    rear = Math.min(...pieces.map((m) => m.x)),
    heel = pieces
      .filter((m) => m.x < rear + 0.105 && m.h > 0.08 && m.d > 0.065)
      .sort((a, b) => b.h * b.d - a.h * a.d)[0];
  result = {
    pieces,
    support: new Map(),
    stock: heel
      ? [heel.x, heel.y + heel.h * 0.52, heel.z + heel.d * 0.5]
      : [Number.isFinite(rear) ? rear : 0, 0, 0]
  };
  stockCache.set(mesh, result);
  return result;
}

// Найближча до бажаної позиція предмета в зоні досяжності обох рук.
// Обидва суглоби мають фіксовану довжину; змінюється поза, не розмір кінцівки.
function fitThirdPersonGripOrigin(origin, shoulders, offsets, reach = actorArmReach) {
  const centers = shoulders.map((s, i) => vsub(s, offsets[i]));
  if (!centers.length) return origin;
  const project = (v, center) => {
    const d = vsub(v, center), len = Math.hypot(...d);
    return len > reach ? vadd(center, vmul(d, reach / len)) : v;
  };
  if (centers.length === 1) return project(origin, centers[0]);
  const [a, b] = centers, ab = vsub(b, a), d = Math.hypot(...ab);
  if (d < 1e-7) return project(origin, a);
  const inside = (v, c) => Math.hypot(...vsub(v, c)) <= reach + 1e-7;
  if (inside(origin, a) && inside(origin, b)) return origin;
  const pa = project(origin, a), pb = project(origin, b), candidates = [];
  if (inside(pa, b)) candidates.push(pa);
  if (inside(pb, a)) candidates.push(pb);
  if (candidates.length) return candidates.sort((l,r)=>Math.hypot(...vsub(l,origin))-Math.hypot(...vsub(r,origin)))[0];
  const middle = rigMid(a, b), axis = vmul(ab, 1 / d);
  // Якщо контакти конкретної великої моделі несумісні, пріоритет — нормальна довжина рук.
  // Вибираємо найближчу середину, а кожний суглоб додатково обмежується власною досяжністю.
  if (d >= 2 * reach) return middle;
  const radial = vsub(vsub(origin, middle), vmul(axis, vdot(vsub(origin, middle), axis)));
  const len = Math.hypot(...radial), radius = Math.sqrt(Math.max(0, reach * reach - d * d / 4));
  return vadd(middle, vmul(len > 1e-7 ? vmul(radial, 1 / len) : rigAxes(axis, [1,0,0])[0], radius));
}
// Для позиції від третьої особи запобігаємо накладанню авторської моделі
// на голову. Це лише візуальна корекція положення, без зміни напрямку пострілу,
// геометрії GLB або довжин кінцівок.
const posePartBounds = new WeakMap();
function visualPartBounds(mesh) {
  let bounds = posePartBounds.get(mesh);
  if (!bounds) {
    const parts = mesh.filter(part => [part.x, part.y, part.z, part.w, part.h, part.d].every(Number.isFinite))
      .map(part => [
        part.x + part.w * .5, part.y + part.h * .5, part.z + part.d * .5,
        part.w * .5, part.h * .5, part.d * .5
      ]);
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const part of parts) for (let k = 0; k < 3; k++) {
      lo[k] = Math.min(lo[k], part[k] - part[k + 3]);
      hi[k] = Math.max(hi[k], part[k] + part[k + 3]);
    }
    bounds = { parts, whole: lo.map((v, k) => (v + hi[k]) * .5).concat(lo.map((v, k) => (hi[k] - v) * .5)) };
    posePartBounds.set(mesh, bounds);
  }
  return bounds;
}
// Всі виклики рендера синхронні. Повторно використовуємо робочий буфер,
// щоб не створювати масив для кожної деталі кожного бійця у кожному кадрі.
const headProjectionScratch = [];
function clearCharacterHead(origin, p, geometry, axes, scale, shoulders, hands) {
  if (!p[2] || !geometry?.length || !Number.isFinite(scale)) return origin;
  const headAxes = p.headAxes89 || [[1,0,0], [0,1,0], [0,0,1]];
  // Розмір моделі голови у paintHead: 0.56 × 0.49 × 0.48.
  const half = [.281, .251, .241],
    rel = vsub(origin, p[2]),
    base = headAxes.map(axis => vdot(axis, rel)),
    matrix = headAxes.map(axis => axes.map(dir => vdot(axis, dir) * scale));
  const bounds = visualPartBounds(geometry);
  if (!bounds.parts.length) return origin;
  const absolute = matrix.map(row => row.map(Math.abs));
  const center = (part, k) => matrix[k][0] * part[0] + matrix[k][1] * part[1] + matrix[k][2] * part[2];
  const radius = (part, k) => absolute[k][0] * part[3] + absolute[k][1] * part[4] + absolute[k][2] * part[5];
  // Швидка відмова за межами всієї моделі — без розрахунків для окремих частин.
  for (let k = 0; k < 3; k++)
    if (Math.abs(center(bounds.whole, k) + base[k]) >= radius(bounds.whole, k) + half[k]) return origin;
  const projected = headProjectionScratch;
  let count = 0;
  for (const part of bounds.parts) {
    const x = center(part, 0), y = center(part, 1), z = center(part, 2),
      rx = radius(part, 0), ry = radius(part, 1), rz = radius(part, 2);
    if (Math.abs(x + base[0]) > rx + half[0] + .40 ||
        Math.abs(y + base[1]) > ry + half[1] + .40 ||
        Math.abs(z + base[2]) > rz + half[2] + .40) continue;
    projected[count++] = x; projected[count++] = y; projected[count++] = z;
    projected[count++] = rx; projected[count++] = ry; projected[count++] = rz;
  }
  if (!count) return origin;
  const coordinate = point => headAxes.map(axis => vdot(axis, vsub(point, p[2])));
  const overlap = center => {
    let volume = 0;
    for (let i = 0; i < count; i += 6) {
      let v = 1;
      for (let k = 0; k < 3; k++) {
        const mid = projected[i + k] + center[k], r = projected[i + k + 3];
        v *= Math.max(0, Math.min(half[k], mid + r) - Math.max(-half[k], mid - r));
        if (!v) break;
      }
      volume += v;
    }
    return volume;
  };
  let best = origin, score = overlap(base);
  if (score < 1e-7) return origin;
  // Обмежуємо корекцію наявною довжиною рук. У разі несумісної геометрії
  // залишаємо найменше накладання, а не відриваємо долоні від предмета.
  let travel = 0;
  function consider(delta) {
    const candidate = fitThirdPersonGripOrigin(vadd(origin, delta), shoulders, hands);
    const dist = Math.hypot(...vsub(candidate, origin));
    if (dist > .40 || !Number.isFinite(dist)) return;
    const vol = overlap(coordinate(candidate));
    if (vol < score - 1e-8 || (Math.abs(vol - score) < 1e-8 && dist < travel)) {
      best = candidate; score = vol; travel = dist;
    }
  }
  // Вихід вперед/вниз зазвичай зберігає природну поставу. Бічні кандидати
  // використовуються лише коли вони справді кращі.
  const [right, up, back] = headAxes;
  for (const amount of [.07, .14, .21, .28, .35, .40]) {
    consider(vmul(back, -amount));
    consider(vmul(up, -amount));
    consider(vadd(vmul(back, -amount * .75), vmul(up, -amount * .65)));
    consider(vmul(right, amount));
    consider(vmul(right, -amount));
    for (const direction of [-1, 1]) {
      consider(vadd(vmul(right, direction * amount * .6), vmul(back, -amount * .8)));
      consider(vadd(vmul(right, direction * amount * .6), vmul(up, -amount * .8)));
    }
    if (score < 1e-8) break;
  }
  return best;
}

function solveThirdPersonArm(p, i, j, k, target, pole, fallback = [0,-1,0]) {
  const upper = actorArmUpper, lower = actorArmLower, delta = vsub(target, p[i]), distance = Math.hypot(...delta);
  const dir = distance > 1e-6 ? vmul(delta, 1 / distance) : vnorm(fallback);
  const r = clamp(distance, Math.abs(upper - lower) + .008, actorArmReach);
  const along = (upper * upper - lower * lower + r * r) / (2 * r);
  let bend = vsub(pole, vmul(dir, vdot(pole, dir)));
  if (Math.hypot(...bend) < .001) bend = rigAxes(dir, [1, 0, 0])[0];
  p[k] = vadd(p[i], vmul(dir, r));
  p[j] = vadd(p[i], vadd(vmul(dir, along), vmul(vnorm(bend), Math.sqrt(Math.max(0, upper * upper - along * along)))));
}
function freeArm(p, i, j, k, target, pole) {
  solveThirdPersonArm(p, i, j, k, target, pole);
}
function solveGrip(p, info, pitch = 0, r = null) {
  if (info.type === 'EMPTY_HANDS' || info.type === 'THROW149') {
    const A = rigAxes(vsub(p[1], p[0]), vsub(p[6], p[3])),
      s = A[0],
      u = A[1],
      f = vmul(A[2], -1),
      throwing = info.type === 'THROW149';
    const age = clamp(info.throwAge || 0, 0, 640);

    const frames = [
      [0, -0.12, -0.34, 0.28],
      [110, 0.1, -0.13, 0.24],
      [220, 0.13, 0.13, 0.08],
      [310, 0.06, -0.035, 0.61],
      [425, 0.015, -0.36, 0.44],
      [640, 0.025, -0.55, 0.17]
    ];
    let q = frames[0];
    if (throwing) {
      let i = 1;
      while (i < frames.length - 1 && age > frames[i][0]) i++;
      const a = frames[i - 1],
        b = frames[i],
        t = clamp((age - a[0]) / (b[0] - a[0]), 0, 1),
        k = t * t * (3 - 2 * t);
      q = a.map((x, j) => x + (b[j] - x) * k);
    }
    for (const [i, j, k, sign] of [
      [3, 4, 5, -1],
      [6, 7, 8, 1]
    ]) {
      const active = throwing && sign > 0,
        target = vadd(
          p[i],
          vadd(
            vmul(s, active ? q[1] : sign * 0.025),
            vadd(vmul(u, active ? q[2] : -0.55), vmul(f, active ? q[3] : 0.17))
          )
        );
      freeArm(p, i, j, k, target, vadd(vmul(s, sign * 0.48), vadd(vmul(u, -1), vmul(f, 0.4))));
    }
    return { origin: throwing ? vadd(p[8], vmul(u, 0.078)) : p[1], G: [f, u, s], scale: info.scale };
  }
  const shovel = info.type === 'SHOVEL' || (info.type === 'KNIFE' && info.variant === 'bx06');
  const actor = typeof actorEquipment !== 'undefined' ? actorEquipment : null,
    motion = actor ? anim.get(actor) : null;
  const air = motion ? clamp(-motion.vy * 0.01, -0.085, 0.1) * motion.air - motion.land * 0.22 : 0;

  const oldSide = rigAxes(vsub(p[1], p[0]), vsub(p[6], p[3]))[0],
    lookRight = Number.isFinite(motion?.yaw)
      ? [Math.cos(motion.yaw), 0, Math.sin(motion.yaw)]
      : p.headAxes89?.[0] || oldSide;
  const stance = info.kind === 'primary' ? 0.45 : info.kind === 'side' ? 0.04 : 0;
  const desiredSide = vadd(
    vmul(lookRight, Math.cos(stance)),
    vmul(vcross([0, 1, 0], lookRight), -Math.sin(stance))
  );
  const chestAxis = vnorm(vsub(p[1], p[0])),
    orthSide = vnorm(vsub(desiredSide, vmul(chestAxis, vdot(desiredSide, chestAxis)))),
    halfWidth = Math.hypot(...vsub(p[6], p[3])) * 0.5;
  for (const [i, sign] of [
    [3, -1],
    [6, 1]
  ])
    p[i] = vadd(p[1], vmul(orthSide, sign * halfWidth));
  const A = rigAxes(vsub(p[1], p[0]), vsub(p[6], p[3])),
    s = A[0],
    u = A[1],
    f = vmul(A[2], -1),
    wall = motion?.wall || 0,
    scale = info.scale,
    primary = info.kind === 'primary',
    pistol = info.kind === 'side';
  const ads = (primary || pistol) && !r?.active ? clamp(motion?.aimBlend || 0, 0, 1) : 0;
  const sprintPose =
    (primary || pistol) && motion && !r ? clamp(motion.sprint || 0, 0, 1) * (1 - motion.air) : 0;
  // Однакова висока поза для локального та віддаленого персонажа.
  // Зміна стосується лише візуального хвату.
  const own = !!actor && actor === player;
  // У глибокому присіданні дуже довгі сітки мають менше вільного місця
  // під головою. Трохи обмежуємо лише кут візуальної моделі, не сам постріл.
  const crouch = clamp(motion?.crouch ?? actor?.crouchAmount ?? 0, 0, 1);
  const visualLowerPitch = -.95 + (primary ? .12 * crouch * clamp((modelLength(info.type) - 1.2) / .28, 0, 1) : 0);
  const a =
      info.type === 'SPECIAL' && isLauncher(info.variant)
        ? info.variant === 'lx80'
          ? launcherPitch('lx80', pitch)
          : clamp(launcherPitch(info.variant, pitch), -0.65, 0.65)
        : clamp(
            (r?.active ? pitch * (1 - 0.52 * r.hand) : pitch) *
              (pitch < 0 && primary ? clamp(0.9 - (modelLength(info.type) - 0.95) * 0.1, 0.76, 0.93) : 0.9) +
              air -
              wall * 0.13 +
              0.23 * sprintPose,
            info.type === 'SPECIAL' ? -0.35 : visualLowerPitch,
            info.type === 'SPECIAL' ? 0.34 : info.type === 'HX80' ? 0.75 : 0.95
          ),
    up = [0, 1, 0],
    flat = vnorm(vcross([0, 1, 0], lookRight)),
    right = vnorm(vcross(flat, up));
  const yaw = primary ? -(info.type === 'KX18' ? (r?.hand || 0) * 0.45 : 0) : 0,
    fw = vadd(vmul(flat, Math.cos(yaw)), vmul(right, -Math.sin(yaw))),
    side = vadd(vmul(right, Math.cos(yaw)), vmul(flat, Math.sin(yaw))),
    G = [
      vadd(vmul(fw, Math.cos(a)), vmul(up, Math.sin(a))),
      vadd(vmul(up, Math.cos(a)), vmul(fw, -Math.sin(a))),
      side
    ];
  if (r?.active) {
    const angle = (r.roll || 0) * 0.65,
      co = Math.cos(angle),
      si = Math.sin(angle),
      v = G[1];
    G[1] = vadd(vmul(v, co), vmul(G[2], si));
    G[2] = vadd(vmul(G[2], co), vmul(v, -si));
  }
  let q = gripPoints(shovel ? 'SHOVEL' : info.type, info.mesh, info.kind);
  let left = q.left;
  const local = (point) => point.reduce((v, x, i) => vadd(v, vmul(G[i], x * scale)), [0, 0, 0]);
  let origin = vadd(
    p[1],
    vadd(vmul(s, pistol ? 0.1 : 0.22), vadd(vmul(f, pistol ? 0.42 : 0.24), vmul(u, -0.1)))
  );
  const shotAge =
      actor &&
      actor.shotSpawn152 === actor.spawn &&
      actor.shotSlot152 === (pistol ? 2 : 1) &&
      (primary || pistol)
        ? performance.now() - actor.shotAt152
        : Infinity,
    kick = Number.isFinite(shotAge) ? recoilCurve(shotAge, info.type) : 0;
  let stock = null,
    shoulderAnchor = null;
  if (primary) {
    const geometry = stockGeometry(info.mesh),
      pieces = geometry.pieces;
    stock = geometry.stock;
    shoulderAnchor = vadd(
      p[1],
      vadd(
        vmul(
          right,
          0.255 - 0.045 * ads + 0.025 * Math.abs(Math.sin(a))
        ),
        vadd(
          vmul(
            flat,
            0.18 +
              (info.type === 'EX44' ? 0.055 : 0) +
              0.16 * clamp((1.1 - modelLength(info.type)) / 0.48, 0, 1) +
              0.17 * Math.max(0, Math.sin(a)) -
              0.04 * Math.max(0, -Math.sin(a))
          ),
          vmul(
            up,
            -0.205 +
              0.048 * ads -
              (a < 0 ? 0.28 : 0.13) * Math.abs(Math.sin(a)) -
              0.09 * clamp((-pitch - 1.1) / 0.38, 0, 1) -
              0.16 * (r?.active ? clamp((-pitch - 0.65) / 0.83, 0, 1) : 0) -
              (info.type === 'VX90'
                ? 0.07
                : info.type === 'MX47'
                  ? 0.025
                  : info.type === 'HX80'
                    ? 0.025
                    : 0) -
              0.055 * sprintPose -
              (r?.hand || 0) * 0.115
          )
        )
      )
    );
    shoulderAnchor = vadd(
      shoulderAnchor,
      vadd(vmul(up, kick * 0.12 - wall * 0.045), vmul(fw, -kick * 0.65 - wall * 0.06))
    );
    origin = vsub(shoulderAnchor, local(stock));
    {
      const minForward =
        q.right[0] +
        (info.type === 'MX30' ? 0.13 : clamp(0.18 + (modelLength(info.type) - 0.85) * 0.055, 0.16, 0.22)) /
          scale;
      const key = info.type + '|' + scale;
      let options = geometry.support.get(key);
      if (!options) {
        options = left[0] >= minForward ? [left] : [];
        for (const m of weaponPumpMotion(info.type)
          ? info.mesh.filter((g) => g.motionPart === 'fore')
          : pieces) {
          if (
            m.w < 0.14 ||
            m.d < 0.1 ||
            m.h < 0.08 ||
            m.y < -0.29 ||
            m.y > 0.14 ||
            m.x + m.w < minForward ||
            m.shape?.split('|item/')[0] === 'grip' ||
            m.contactRole204 === 'grip' ||
            m.shape?.split('|item/')[0] === 'mag'
          )
            continue;
          const lo = Math.max(m.x + 0.025, minForward),
            hi = m.x + m.w - 0.025;
          if (lo > hi) continue;
          for (const x of [clamp(left[0], lo, hi), lo, (lo + hi) * 0.5, hi])
            options.push([x, m.y - 0.035, m.z + m.d * 0.1]);
        }
        options.sort((a, b) => Math.hypot(...vsub(a, left)) - Math.hypot(...vsub(b, left)));
        options = options.slice(0, 48);
        geometry.support.set(key, options);
      }

      let best = Infinity,
        total = 0,
        x = 0,
        y = 0,
        z = 0;
      const baseX = origin[0] - p[3][0],
        baseY = origin[1] - p[3][1],
        baseZ = origin[2] - p[3][2];
      for (const pt of options) {
        const px = pt[0] * scale,
          py = pt[1] * scale,
          pz = pt[2] * scale;
        const reach = Math.hypot(
          baseX + G[0][0] * px + G[1][0] * py + G[2][0] * pz,
          baseY + G[0][1] * px + G[1][1] * py + G[2][1] * pz,
          baseZ + G[0][2] * px + G[1][2] * py + G[2][2] * pz
        );
        const score =
          Math.max(0, reach - (actorArmReach - 0.03)) * 90 +
          Math.hypot(pt[0] - left[0], pt[1] - left[1], pt[2] - left[2]) * scale * 0.7;
        if (score < best) {
          const rescale = Math.exp((score - best) * 16);
          total *= rescale;
          x *= rescale;
          y *= rescale;
          z *= rescale;
          best = score;
        }
        const weight = Math.exp(-(score - best) * 16);
        total += weight;
        x += pt[0] * weight;
        y += pt[1] * weight;
        z += pt[2] * weight;
      }
      if (total > 0) left = [x / total, y / total, z / total];
    }
  } else if (pistol) {
    const shoulder = rigMid(p[3], p[6]),
      gripTarget = vadd(
        shoulder,
        vadd(
          vmul(fw, 0.50 + 0.025 * ads - 0.1 * (1 - Math.cos(a))),
          vadd(vmul(right, 0.105 - 0.045 * ads), vmul(up, -0.105 + 0.050 * ads + 0.29 * Math.sin(a)))
        )
      );
    origin = vsub(gripTarget, local(q.right));
    origin = vadd(
      origin,
      vadd(vmul(up, air * 0.28 - wall * 0.06 + kick * 0.18), vmul(fw, -wall * 0.1 - kick))
    );
    left = [q.right[0] + 0.02, q.right[1] - 0.045, q.right[2] - 0.18];
  } else if (info.type === 'BLOCKS') {
    G[0] = fw;
    G[1] = up;
    G[2] = side;
    const blockAge = performance.now() - (own ? blockAt : actor?.blockSwing30 ?? -1e6),
      bp = toolMotion.block(blockAge),
      idleBlock = toolMotion.block(Infinity);
    const tilt = 0.07 + (bp.tilt - idleBlock.tilt) * 0.7;
    G[0] = vadd(vmul(fw, Math.cos(tilt)), vmul(up, Math.sin(tilt)));
    G[1] = vadd(vmul(up, Math.cos(tilt)), vmul(fw, -Math.sin(tilt)));
    origin = vadd(
      p[1],
      vadd(
        vmul(fw, 0.51 - (bp.z - idleBlock.z) * 0.35),
        vmul(up, -0.35 + 0.035 * Math.sin(a) + (bp.y - idleBlock.y) * 0.32)
      )
    );
  } else if (info.type === 'GEAR' || (info.type === 'SPECIAL' && !isLauncher(info.variant))) {
    G[0] = fw;
    G[1] = up;
    G[2] = side;
    if (isMine(info.variant)) {
      q = info.mesh.length
        ? gripPoints('MINE_CARRY', info.mesh, 'gear')
        : { right: [-0.08, -0.075, 0.36], left: [-0.08, -0.075, -0.36] };
      const deploy = Number.isFinite(info.mineAge)
          ? toolMotion.mine(info.mineAge)
          : toolMotion.mine(Infinity),
        idle = toolMotion.mine(Infinity);
      const tilt = 0.1 + deploy.tilt * 0.55,
        co = Math.cos(tilt),
        si = Math.sin(tilt);
      G[0] = vadd(vmul(fw, co), vmul(up, si));
      G[1] = vadd(vmul(up, co), vmul(fw, -si));
      origin = vadd(
        p[1],
        vadd(
          vmul(fw, 0.47 - (deploy.z - idle.z) * 0.35),
          vadd(vmul(right, 0.029), vmul(up, -0.29 + 0.065 * Math.sin(a) + (deploy.y - idle.y) * 0.52))
        )
      );
    } else {
      q = gripPoints('GRENADE_CARRY', info.mesh, 'gear');
      origin = vadd(
        p[6],
        vadd(vmul(fw, 0.35), vadd(vmul(up, -0.41 + 0.065 * Math.sin(a)), vmul(right, -0.08)))
      );
    }
    left = q.left;
  } else if (info.type === 'SPECIAL' && isLauncher(info.variant)) {
    origin = vadd(
      p[1],
      vadd(
        vmul(right, info.variant === 'lx80' ? 0.06 : 0.26),
        vadd(
          vmul(fw, info.variant === 'lx80' ? 0.56 : 0.39),
          vmul(up, info.variant === 'lx80' ? -0.43 : -0.145 - 0.17 * Math.max(0, -Math.sin(a)))
        )
      )
    );
  }
  if (info.type === 'KNIFE' && !shovel) {
    const age = performance.now() - (own ? knifeAt : actor?.knifeSwing ?? -1e6),
      pose = toolMotion.knife(age, info.variant),
      idle = toolMotion.knife(Infinity, info.variant),
      gait = motion?.blend || 0,
      step = Math.sin(motion?.phase || 0) * gait;
    const yaw = pose.yaw * 0.5,
      tilt = pose.pitch * 0.43 + clamp(pitch, -0.45, 0.45) * 0.08 - 0.3 * clamp((-pitch - 0.9) / 0.58, 0, 1);
    const fw0 = vadd(vmul(fw, Math.cos(yaw)), vmul(right, Math.sin(yaw))),
      side0 = vnorm(vcross(fw0, up));
    G[0] = vadd(vmul(fw0, Math.cos(tilt)), vmul(up, Math.sin(tilt)));
    const up0 = vnorm(vcross(side0, G[0]));
    G[1] = vadd(vmul(up0, Math.cos(pose.roll)), vmul(side0, Math.sin(pose.roll)));
    G[2] = vnorm(vcross(G[0], G[1]));
    const hand = vadd(
      p[6],
      vadd(
        vmul(fw, 0.34 - (pose.z - idle.z) * 0.46 + step * 0.025),
        vadd(
          vmul(right, 0.045 + 0.045 * clamp((-pitch - 0.75) / 0.73, 0, 1) + (pose.x - idle.x) * 0.4),
          vmul(u, -0.49 + (pose.y - idle.y) * 0.4)
        )
      )
    );
    origin = vsub(hand, local(q.right));
  }
  if (shovel) {
    const age = performance.now() - (own ? knifeAt : (info.type === 'KNIFE' ? actor?.knifeSwing : actor?.digSwing) ?? -1e6),
      pose = toolMotion.shovel(age),
      idle = toolMotion.shovel(Infinity);
    const tilt = 0.43 + (pose.tilt - idle.tilt) * 0.95 - 0.12 * a,
      lean = -0.18 + (pose.lean - idle.lean) * 0.45;
    const axis = vnorm(vadd(vmul(right, lean), vadd(vmul(u, Math.cos(tilt)), vmul(fw, Math.sin(tilt)))));
    G[0] = axis;
    G[2] = vnorm(vsub(right, vmul(axis, vdot(right, axis))));
    G[1] = vnorm(vcross(G[2], axis));
    const hand = vadd(
      p[1],
      vadd(
        vmul(fw, 0.49 - (pose.z - idle.z) * 0.3),
        vadd(vmul(right, 0.14 + (pose.x - idle.x) * 0.32), vmul(u, -0.48 + (pose.y - idle.y) * 0.52))
      )
    );
    origin = vsub(hand, local(q.right));
  }

  let magazineDrumRotation = 0;
  if (info.type === 'SPECIAL' && isLauncher(info.variant)) {
    const shot = actor?.heavyShot71,
      h = toolMotion.heavy(
        shot && shot.life === actor?.spawn && shot.kind === info.variant
          ? performance.now() - shot.at
          : Infinity,
        info.variant
      );
    const axis = vnorm(vadd(vmul(G[0], Math.cos(h.pitch)), vmul(G[1], Math.sin(h.pitch))));
    G[1] = vnorm(vcross(G[2], axis));
    G[0] = axis;
    origin = vadd(origin, vadd(vmul(fw, -h.back * 0.65), vmul(up, h.lift * 0.75)));
    if (info.variant === 'lx60') magazineDrumRotation = (h.drum * h.drum * (3 - 2 * h.drum) * Math.PI) / 3;
  }
  if (primary || pistol) {
    const normal = left;
    left = animatedSupportContact(
      info.mesh,
      pistol ? info.variant : info.type,
      r,
      left,
      shotPartMotion(shotAge)
    );
    if (info.type === 'KX18' && r?.active) left = left.map((v, i) => v * 0.62 + normal[i] * 0.38);
  }
  const mineCarry = info.type === 'SPECIAL' && isMine(info.variant),
    launcher = info.type === 'SPECIAL' && isLauncher(info.variant),
    held = primary || pistol || launcher,
    single = (info.type === 'KNIFE' && !shovel) || info.type === 'GEAR',
    arms = single
      ? [[6, 7, 8, q.right, 1]]
      : [
          [3, 4, 5, left, -1],
          [6, 7, 8, q.right, 1]
        ],
    offsets = arms.map((x) => local(x[3]));

  const reach = actorArmReach,
    minReach = 0.30;
  const targetOffset = (n) =>
    mineCarry
      ? mineCarryOffset(G, arms[n][4], 0.085)
      : held && !launcher
        ? vadd(vmul(G[2], arms[n][4] < 0 ? -0.035 : 0.025), vmul(G[1], arms[n][4] < 0 ? -0.03 : -0.012))
        : [0, 0, 0];
  const swap = own && typeof swapDraw !== 'undefined' && swapDraw ? Math.pow(1 - swapDraw.t, 2) : 0;
  if (swap) origin = vadd(origin, vadd(vmul(up, -0.065 * swap), vmul(fw, 0.045 * swap)));
  const points = offsets.map((off, n) => vadd(off, targetOffset(n)));
  for (let n = 0; n < 20; n++) {
    let changed = false;
    for (let j = 0; j < arms.length; j++) {
      const d = vsub(vadd(origin, points[j]), p[arms[j][0]]),
        len = Math.hypot(...d);
      if (len > reach) {
        origin = vsub(origin, vmul(d, (len - reach) / len));
        changed = true;
      }
    }
    if ((r?.active || shovel) && info.type !== 'KX18') {
      for (let j = 0; j < arms.length; j++) {
        const forward = vdot(vsub(vadd(origin, points[j]), p[0]), f);
        const minimumForward = shovel ? 0.40 : 0.31;
        if (forward < minimumForward) {
          origin = vadd(origin, vmul(f, minimumForward - forward));
          changed = true;
        }
      }
    }
    if (!changed) break;
  }

  for (let n = 0; n < 18; n++) {
    for (let j = 0; j < arms.length; j++) {
      const d = vsub(vadd(origin, points[j]), p[arms[j][0]]),
        len = Math.hypot(...d);
      if (len > reach) origin = vsub(origin, vmul(d, (len - reach) / len));
      else if (len < minReach) {
        const sideDistance = vdot(d, right),
          vertical = vdot(d, up),
          forward = vdot(d, fw);
        const wanted = Math.sqrt(
          Math.max(0, minReach * minReach - sideDistance * sideDistance - vertical * vertical)
        );
        origin = vadd(origin, vmul(fw, Math.max(0, wanted - forward)));
      }
    }
  }

  const shoulders = arms.map(a => p[a[0]]);
  origin = fitThirdPersonGripOrigin(origin, shoulders, points);
  if (primary || pistol)
    origin = clearCharacterHead(origin, p, info.mesh, G, scale, shoulders, points);
  if (primary) shoulderAnchor = vadd(origin, local(stock));
  p.handFrame = {};
  p.firearmGrip87 = {};
  p.freeHand71 = single;
  for (let n = 0; n < arms.length; n++) {
    const [i, j, k, point, sign] = arms[n],
      target = vadd(origin, points[n]),
      support = sign < 0;
    let d = vsub(target, p[i]),
      distance = Math.hypot(...d),
      len = Math.max(0.001, distance),
      dir = distance > 0.001 ? vmul(d, 1 / len) : vmul(up, -1);
    let pole;
    if (shovel) pole = vadd(vmul(up, -1.1), vadd(vmul(right, sign * 0.75), vmul(fw, 0.98)));
    else if (single) pole = vadd(vmul(up, -1.0), vadd(vmul(right, sign * 0.24), vmul(fw, -0.42)));
    else if (info.type === 'BLOCKS')
      pole = vadd(vmul(up, -1.1), vadd(vmul(right, sign * 0.25), vmul(fw, 0.25)));
    else if (launcher || r?.active || (!held && info.type !== 'BLOCKS'))
      pole = vadd(vmul(up, -1.1), vadd(vmul(right, sign * 0.2), vmul(fw, launcher ? 0.12 : 0.25)));
    else
      pole = vadd(
        vmul(up, primary ? -1.02 : -1.08),
        vadd(vmul(right, sign * (primary ? (support ? 0.52 : 0.38) : 0.38)), vmul(fw, (primary ? (support ? 0.22 : 0.06) : 0.14) + 0.22 * Math.max(0, -Math.sin(a))))
      );

    pole = vsub(pole, vmul(dir, vdot(pole, dir)));
    if (Math.hypot(...pole) < 0.001) pole = rigAxes(dir, right)[0];
    pole = vnorm(pole);
    if (single || info.type === 'BLOCKS' || shovel) p.firearmGrip87[k] = { tool: true };
    if (mineCarry) p.firearmGrip87[k] = { tool: true, mineCarry: true };
    if (held)
      p.firearmGrip87[k] = {
        reload: !!r?.active,
        axes: support ? rigAxes(vmul(G[0], -1), G[2]) : rigAxes(G[1], G[2]),
        support
      };
    solveThirdPersonArm(p, i, j, k, target, pole, vmul(up,-1));
    {
      const fore = vnorm(vsub(p[j], p[k])),
        want = held ? vnorm(vadd(vmul(G[0], -0.8), vmul(G[1], -0.34))) : fore,
        w = vnorm(vadd(vmul(fore, 0.82), vmul(want, 0.18)));

      const base = held ? G[2] : A[0],
        x = vsub(base, vmul(want, vdot(base, want))),
        axis = vsub(x, vmul(vadd(want, w), vdot(x, w) / Math.max(0.001, 1 + vdot(want, w))));
      p.handFrame[k] = rigAxes(w, Math.hypot(...axis) > 0.001 ? axis : A[0]);
    }
  }
  if (single) {
    const gait = motion?.blend || 0,
      step = Math.sin(motion?.phase || 0) * gait * 0.08,
      target = vadd(p[3], vadd(vmul(f, 0.025 + step), vadd(vmul(s, -0.06), vmul(u, -0.674))));
    freeArm(p, 3, 4, 5, target, vadd(vmul(s, -0.1), vmul(f, -0.5)));
    p.firearmGrip87[5] = { tool: true };
    p.handFrame[5] = rigAxes(vsub(p[4], p[5]), s);
  }
  return {
    origin,
    G,
    scale,
    magazineDrumRotation,
    reloadPhysicalGameplay: r,
    contactsInfectedActors: [left, q.right],
    shotAgeCharacterDetail: shotAge,
    stockEquipment: stock,
    shoulderEquipment: shoulderAnchor
  };
}
gripEquipmentRuntime = function (p, info, pitch = 0) {
  return solveGrip(p, info, pitch);
};

const originalEmit = emitMeshPrimitives,
  smoothFaces = shapesMeshPrimitives.blockChamferedMesh.map(([n, pts]) => [
    n,
    pts,
    pts.map((pt) => {
      let r = pt.map((v) => Math.sign(v) * Math.max(0, (Math.abs(v) - 0.448) / 0.052));
      let radial = vnorm(r);
      return n.some((v) => Math.abs(v) > 0.999) ? n : vnorm(vadd(vmul(n, 0.86), vmul(radial, 0.14)));
    })
  ]);
emitMeshPrimitives = function (data, center, A, size, col, shape) {
  if (shape !== 'blockChamferedMesh') return originalEmit(data, center, A, size, col, shape);
  const [a, b, c] = A,
    [sx, sy, sz] = size,
    [cx, cy, cz] = center,
    [r, g, bl] = col;
  for (const [n, pts, norms] of smoothFaces) {
    for (const k of [0, 1, 2, 0, 2, 3]) {
      const p = pts[k],
        nn = norms[k],
        x = p[0] * sx,
        y = p[1] * sy,
        z = p[2] * sz;
      let nx = (a[0] * nn[0]) / sx + (b[0] * nn[1]) / sy + (c[0] * nn[2]) / sz,
        ny = (a[1] * nn[0]) / sx + (b[1] * nn[1]) / sy + (c[1] * nn[2]) / sz,
        nz = (a[2] * nn[0]) / sx + (b[2] * nn[1]) / sy + (c[2] * nn[2]) / sz,
        iv = 1 / (Math.hypot(nx, ny, nz) || 1);
      data.push(
        cx + a[0] * x + b[0] * y + c[0] * z,
        cy + a[1] * x + b[1] * y + c[1] * z,
        cz + a[2] * x + b[2] * y + c[2] * z,
        nx * iv,
        ny * iv,
        nz * iv,
        r,
        g,
        bl
      );
    }
  }
};

const limbEmit = emitMeshPrimitives;
emitMeshPrimitives = function (data, center, A, size, col, shape) {
  if (shape !== 'joinedCombatLoadout') return limbEmit(data, center, A, size, col, shape);
  const [a, b, c] = A,
    [sx, sy, sz] = size,
    [cx, cy, cz] = center,
    [r, g, bl] = col;
  for (const [n, pts, tone = 1, ns] of facesMeshPrimitives(shape))
    for (const k of [0, 1, 2, 0, 2, 3]) {
      const p = pts[k],
        nn = ns?.[k] || n,
        x = p[0] * sx,
        y = p[1] * sy,
        z = p[2] * sz;
      const nx = (a[0] * nn[0]) / sx + (b[0] * nn[1]) / sy + (c[0] * nn[2]) / sz,
        ny = (a[1] * nn[0]) / sx + (b[1] * nn[1]) / sy + (c[1] * nn[2]) / sz,
        nz = (a[2] * nn[0]) / sx + (b[2] * nn[1]) / sy + (c[2] * nn[2]) / sz,
        iv = 1 / (Math.hypot(nx, ny, nz) || 1);
      data.push(
        cx + a[0] * x + b[0] * y + c[0] * z,
        cy + a[1] * x + b[1] * y + c[1] * z,
        cz + a[2] * x + b[2] * y + c[2] * z,
        nx * iv,
        ny * iv,
        nz * iv,
        r * tone,
        g * tone,
        bl * tone
      );
    }
};

const emitBase = emitMeshPrimitives;
emitMeshPrimitives = function (data, center, A, size, col, shape) {
  if (shape !== 'fabric167' && shape !== 'metal167') return emitBase(data, center, A, size, col, shape);
  if (cfg.quality < 2 && (data === dynamic.data || data === view.data))
    return emitBase(data, center, A, size, col, shape === 'fabric167' ? 'blockChamferedMesh' : 'bevel');
  for (const [n, pts, tone] of shapesMeshPrimitives[shape]) {
    let normal = vnorm(
        [0, 1, 2].map(
          (k) => (A[0][k] * n[0]) / size[0] + (A[1][k] * n[1]) / size[1] + (A[2][k] * n[2]) / size[2]
        )
      ),
      rgb = col.map((v) => clamp(v * tone, 0, 1));
    for (let i of [0, 1, 2, 0, 2, 3]) {
      const q = pts[i],
        p = center.map(
          (v, k) => v + A[0][k] * q[0] * size[0] + A[1][k] * q[1] * size[1] + A[2][k] * q[2] * size[2]
        );
      data.push(...p, ...normal, ...rgb);
    }
  }
};

const loadingPanel = $('loadingScreenContent');
