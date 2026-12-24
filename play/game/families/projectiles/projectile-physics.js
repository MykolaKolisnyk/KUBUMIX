// Спільна фізика гранат, мін, ракет і міномета, перевірка установки та вибухової хвилі.

'use strict';

// Фізика польоту гранат, зіткнення з матеріалами й відскоки.
const GRENADE_RADIUS = 0.16;
function projectileTerrainMaterial(t) {
  return t === 24 ? 0 : t;
}
function projectileTerrain(solid) {
  return (x, y, z) => projectileTerrainMaterial(solid(x, y, z));
}
function grenadeSphereIntersectsTerrain(x, y, z, solid, r = GRENADE_RADIUS) {
  if (y < r) return true;
  if (!solid) return false;

  for (let by = Math.floor(y - r); by <= Math.floor(y + r); by++)
    for (let bz = Math.floor(z - r); bz <= Math.floor(z + r); bz++)
      for (let bx = Math.floor(x - r); bx <= Math.floor(x + r); bx++) {
        if (!projectileTerrainMaterial(solid(bx + 0.5, by + 0.5, bz + 0.5))) continue;
        const dx = Math.max(bx - x, 0, x - bx - 1),
          dy = Math.max(by - y, 0, y - by - 1),
          dz = Math.max(bz - z, 0, z - bz - 1);
        if (dx * dx + dy * dy + dz * dz < r * r) return true;
      }
  return false;
}

const GRENADE_HAND_RELEASE = Object.freeze([0.13, 0.16, 1.035]);
function grenadeHandOrigin(p, solid) {
  const yaw = p.yaw || 0,
    pitch = Math.max(-1.48, Math.min(1.48, p.pitch || 0)),
    sy = Math.sin(yaw),
    cy = Math.cos(yaw),
    sp = Math.sin(pitch),
    cp = Math.cos(pitch);
  const [r, u, f] = GRENADE_HAND_RELEASE,
    eye = [p.x, p.y + eyeHeight(p), p.z];
  const offset = [cy * r - sy * sp * u + sy * cp * f, cp * u + sp * f, sy * r + cy * sp * u - cy * cp * f];

  let safe = eye;
  const steps = Math.ceil(Math.hypot(...offset) / 0.06);
  for (let i = 1; i <= steps; i++) {
    const v = eye.map((x, j) => x + (offset[j] * i) / steps);
    if (grenadeSphereIntersectsTerrain(...v, solid)) break;
    safe = v;
  }
  return safe;
}
function createPhysicalGrenade(p, kind, solid, extended = true) {
  const yaw = p.yaw || 0,
    pitch = Math.max(-1.48, Math.min(1.48, p.pitch || 0)),
    a = Math.sin(yaw),
    b = -Math.cos(yaw),
    up = Math.sin(pitch),
    forward = Math.cos(pitch);
  const [x, y, z] = grenadeHandOrigin(p, solid);
  const v = p.actorMotionState || {},
    vx = Number.isFinite(v.vx) ? v.vx : 0,
    vz = Number.isFinite(v.vz) ? v.vz : 0;
  const speed = extended ? 18 : 11.8,
    arc = extended ? 3.5 : 2.2;
  return {
    x,
    y,
    z,
    vx: a * forward * speed + vx * 0.55,
    vy: up * speed + arc + (Number.isFinite(p.vy) ? p.vy * 0.35 : 0),
    vz: b * forward * speed + vz * 0.55,
    life: 2.4,
    kind,
    spinX149: 0,
    spinY149: yaw,
    spinZ149: 0,
    wx149: 8,
    wy149: 3,
    wz149: 4,
    rest153: false
  };
}
function observeGrenadeContact(out, g, axis, sign, speed, solid, radius) {
  if (!out || speed < 1.5 || speed <= (out.speed || 0)) return;
  let p = [g.x, g.y, g.z],
    index = axis === 'x' ? 0 : axis === 'y' ? 1 : 2;
  p[index] += sign * (radius + 0.015);

  const t =
    solid(...p) ||
    solid(p[0] + 0.04, p[1], p[2]) ||
    solid(p[0] - 0.04, p[1], p[2]) ||
    solid(p[0], p[1], p[2] + 0.04) ||
    solid(p[0], p[1], p[2] - 0.04);
  Object.assign(out, { speed, x: g.x, y: g.y, z: g.z, material: t });
}
function simulateGrenadePhysics(g, dt, solid, contact = null, materialAt = solid) {
  const h = 1 / 120;
  g.acc1101 = (g.acc1101 || 0) + Math.max(0, Math.min(0.25, dt));
  while (g.acc1101 + 1e-9 >= h) {
    g.acc1101 = Math.max(0, g.acc1101 - h);
    g.life = Math.max(0, g.life - h);
    if (g.life <= 1e-8) {
      g.life = 0;
      return true;
    }
    const supported = grenadeSphereIntersectsTerrain(g.x, g.y - 0.025, g.z, solid);
    if (g.rest153) {
      if (supported) continue;
      g.rest153 = false;
    }
    const submerged = materialAt(g.x, g.y, g.z) === 24;
    g.vy -= h * (submerged ? 15 : 22);
    const drag = Math.exp(-(submerged ? 3.2 : 0.12) * h);
    if (submerged) g.vy *= drag;
    g.vx *= drag;
    g.vz *= drag;
    let floor = false;
    for (const axis of ['x', 'z', 'y']) {
      const k = 'v' + axis,
        d = g[k] * h;
      if (!d) continue;
      let start = g[axis],
        end = start + d;
      const hit = (v) =>
        grenadeSphereIntersectsTerrain(
          axis === 'x' ? v : g.x,
          axis === 'y' ? v : g.y,
          axis === 'z' ? v : g.z,
          solid
        );
      if (!hit(end)) {
        g[axis] = end;
        continue;
      }
      let lo = 0,
        hi = 1;
      for (let j = 0; j < 9; j++) {
        const mid = (lo + hi) / 2;
        if (hit(start + d * mid)) hi = mid;
        else lo = mid;
      }
      g[axis] = start + d * lo;
      const speed = Math.abs(g[k]);
      observeGrenadeContact(contact, g, axis, Math.sign(d), speed, solid, GRENADE_RADIUS);
      const landing = axis === 'y' && d < 0;
      g[k] = speed < (landing ? 1.15 : 0.22) ? 0 : -g[k] * (landing ? 0.3 : 0.43);
      if (landing) {
        floor = true;
        const drag = speed > 1.15 ? 0.82 : 0.98;
        g.vx *= drag;
        g.vz *= drag;
      } else {
        for (const a of ['x', 'y', 'z']) if (a !== axis) g['v' + a] *= 0.86;
      }
      for (const a of ['wx149', 'wy149', 'wz149']) g[a] = (g[a] || 0) * 0.7;
    }
    if ((floor || supported) && Math.abs(g.vy) < 0.25) {
      const rolling = Math.exp(-3.8 * h);
      g.vx *= rolling;
      g.vz *= rolling;
      g.wx149 = g.vz / GRENADE_RADIUS;
      g.wz149 = -g.vx / GRENADE_RADIUS;
      g.wy149 = (g.wy149 || 0) * Math.exp(-6 * h);
      if (Math.hypot(g.vx, g.vz, g.vy) < 0.13) {
        g.vx = g.vy = g.vz = g.wx149 = g.wy149 = g.wz149 = 0;
        g.rest153 = true;
      }
    }
    for (const [angle, spin] of [
      ['spinX149', 'wx149'],
      ['spinY149', 'wy149'],
      ['spinZ149', 'wz149']
    ])
      g[angle] = (g[angle] || 0) + (g[spin] || 0) * h;
  }
  return false;
}
function makeGrenade(p, kind = 'gx01', solid = null, legacy = false, extended = true) {
  if (solid) solid = projectileTerrain(solid);
  if (!isLauncher(kind) && !legacy) return createPhysicalGrenade(p, kind, solid, extended);
  let a = p.yaw,
    b = p.pitch || 0,
    y = p.y + eyeHeight(p),
    reach = 0.55;
  if (solid)
    while (reach > 0.05 && solid(p.x + Math.sin(a) * reach, y, p.z - Math.cos(a) * reach)) reach -= 0.1;
  return {
    x: p.x + Math.sin(a) * reach,
    y,
    z: p.z - Math.cos(a) * reach,
    vx: Math.sin(a) * Math.cos(b) * 11,
    vy: Math.sin(b) * 11 + 3.4,
    vz: -Math.cos(a) * Math.cos(b) * 11,
    life: 2.4,
    kind,
    spinX149: 0,
    spinY149: a,
    spinZ149: 0,
    wx149: 7.4,
    wy149: 3.1,
    wz149: 4.8
  };
}
function projectileHit(list, o, d, max) {
  let best = null;
  for (const g of list) {
    if (!(g.life > 0) || g.pendingPayment130 || g.projectilePreviewOnly) continue;
    const radius = isMine(g.kind) ? 0.33 : 0.19,
      center = [g.x, g.y + (isMine(g.kind) ? 0.055 : 0), g.z],
      v = center.map((x, i) => x - o[i]),
      t = v.reduce((n, x, i) => n + x * d[i], 0);
    if (t <= 0 || t > max + radius) continue;
    const perpendicular = v.reduce((n, x, i) => n + (x - d[i] * t) ** 2, 0);
    if (perpendicular > radius * radius) continue;
    const near = Math.max(0, t - Math.sqrt(radius * radius - perpendicular));
    if (near < max && (!best || near < best.t)) best = { g, t: near };
  }
  return best;
}

function scheduleMineChain(g, list, solid) {
  solid = projectileTerrain(solid);
  if (g.kind === 'gx02') return 0;
  const radius =
    mineTypes[g.kind]?.radius ?? heavyTypes[g.kind]?.radius ?? grenadeTypes[g.kind]?.radius ?? 0;
  if (!radius) return 0;
  let count = 0;
  for (const q of list) {
    if (
      q === g ||
      !(isMine(q.kind) || Object.hasOwn(grenadeTypes, q.kind)) ||
      !(q.life > 0) ||
      q.pendingPayment130 ||
      q.shot29 ||
      q.chainDelay147 != null
    )
      continue;
    const dx = q.x - g.x,
      dy = q.y - g.y,
      dz = q.z - g.z,
      d = Math.hypot(dx, dy, dz);
    if (!Number.isFinite(d) || d >= radius) continue;
    let covered = false;
    for (let t = 0.15; t < d - 0.15; t += 0.18)
      if (solid(g.x + (dx * t) / d, g.y + 0.1 + (dy * t) / d, g.z + (dz * t) / d)) {
        covered = true;
        break;
      }
    if (covered) continue;
    q.chainDelay147 = 0.2 + (0.12 * d) / radius;
    count++;
  }
  return count;
}
function stepLauncherProjectile(g, dt, solid, targets) {
  const h = 1 / 120,
    r = 0.064,
    gravity = launcherFlight(g.kind).gravity,
    nose = g.kind === 'lx10' ? 0.15 : 0.095,
    tail = g.kind === 'lx10' ? 0.09 : 0.1;
  g.acc1101 = (g.acc1101 || 0) + Math.max(0, Math.min(0.25, dt));
  while (g.acc1101 + 1e-9 >= h) {
    g.acc1101 = Math.max(0, g.acc1101 - h);
    g.life -= h;
    const o = [g.x, g.y, g.z],
      v = [g.vx * h, g.vy * h - 0.5 * gravity * h * h, g.vz * h],
      length = Math.hypot(...v);
    g.vy -= gravity * h;
    g.spinX149 = ((g.spinX149 || 0) + h * (g.kind === 'lx10' ? 4.5 : 8.0)) % (Math.PI * 2);
    if (length > 0) {
      const d = v.map((x) => x / length),
        blocked = (t) =>
          [-tail, 0, nose].some((offset) =>
            grenadeSphereIntersectsTerrain(...o.map((x, i) => x + d[i] * (t + offset)), solid, r)
          );
      let impact = Infinity,
        previous = 0;
      const steps = Math.max(1, Math.ceil(length / 0.035));
      for (let i = 1; i <= steps; i++) {
        const t = (length * i) / steps;
        if (blocked(t)) {
          let lo = previous,
            hi = t;
          for (let j = 0; j < 9; j++) {
            const mid = (lo + hi) / 2;
            if (blocked(mid)) hi = mid;
            else lo = mid;
          }
          impact = lo;
          break;
        }
        previous = t;
      }
      const hit = targets.length
        ? findFirstActorHit(
            targets.filter(
              (p) => (g.source == null || p.id !== g.source) && p !== g.ownerTacticalHud && p.team !== g.team
            ),
            o,
            d,
            Math.min(length, impact)
          )
        : null;
      const move = hit ? hit.t : Math.min(length, impact);
      [g.x, g.y, g.z] = o.map((x, i) => x + d[i] * move);
      if (hit || Number.isFinite(impact)) {
        g.life = 0;
        return true;
      }
    }
    if (g.life <= 1e-8) {
      g.life = 0;
      return true;
    }
  }
  return false;
}
function stepGrenade(g, dt, solid, targets = [], legacy = false, contact = null) {
  const materialAt = solid;
  solid = projectileTerrain(solid);
  if (!(g.life > 0)) return false;
  if (g.shot29) {
    g.life = 0;
    return true;
  }
  if (Number.isFinite(g.chainDelay147)) {
    g.chainDelay147 -= Math.max(0, Math.min(0.12, dt));
    if (g.chainDelay147 <= 0) {
      g.life = 0;
      return true;
    }
  }
  if (isMine(g.kind)) {
    g.life = Math.max(0, g.life - dt);
    g.arm = Math.max(0, (g.arm || 0) - dt);
    if (!solid(g.x, g.y - 0.12, g.z) || g.falling29) {
      g.falling29 = true;
      g.arm = 0.7;
      let left = Math.min(dt, 0.25);
      while (left > 0) {
        let h = Math.min(left, 1 / 120);
        left -= h;
        g.vy = Math.max(-18, (g.vy || 0) - 13 * h);
        let y = g.y + g.vy * h;
        if (y < 0.065 || solid(g.x, y - 0.065, g.z)) {
          g.y = Math.max(0.065, Math.ceil(y - 0.065) + 0.065);
          g.vy = 0;
          g.falling29 = false;
          break;
        }
        g.y = y;
      }
      if (g.falling29) return false;
    }
    if (g.life <= 0) return false;
    if (
      g.arm <= 0 &&
      targets.some(
        (p) =>
          !p.dead &&
          !p.awaitingDeployment &&
          p.team !== g.team &&
          Math.abs(p.y - g.y) < 0.62 &&
          Math.hypot(p.x - g.x, p.z - g.z) < 1.55 &&
          !solid((p.x + g.x) * 0.5, g.y + 0.18, (p.z + g.z) * 0.5)
      )
    ) {
      g.life = 0;
      return true;
    }
    return false;
  }
  if (!isLauncher(g.kind) && !legacy) return simulateGrenadePhysics(g, dt, solid, contact, materialAt);
  if (isLauncher(g.kind)) return stepLauncherProjectile(g, dt, solid, targets);
  const h = 1 / 120;
  g.acc1101 = (g.acc1101 || 0) + Math.max(0, Math.min(0.25, dt));
  while (g.acc1101 + 1e-9 >= h) {
    g.acc1101 = Math.max(0, g.acc1101 - h);
    g.life -= h;
    g.vy -= h * (isLauncher(g.kind) ? launcherFlight(g.kind).gravity : 13);
    if (!isLauncher(g.kind)) {
      g.spinX149 = (g.spinX149 || 0) + (g.wx149 ?? 7.4) * h;
      g.spinY149 = (g.spinY149 || 0) + (g.wy149 ?? 3.1) * h;
      g.spinZ149 = (g.spinZ149 || 0) + (g.wz149 ?? 4.8) * h;
    }
    for (const a of ['x', 'z', 'y']) {
      const k = 'v' + a,
        q = { x: g.x, y: g.y, z: g.z };
      q[a] += g[k] * h;
      const radius = isLauncher(g.kind) ? 0.08 : 0.13,
        sign = Math.sign(g[k]);
      if (
        q.y < radius ||
        solid(q.x, q.y, q.z) ||
        solid(
          q.x + (a === 'x' ? sign * radius : 0),
          q.y + (a === 'y' ? sign * radius : 0),
          q.z + (a === 'z' ? sign * radius : 0)
        )
      ) {
        if (isLauncher(g.kind)) {
          g.life = 0;
          return true;
        }
        if (typeof observeGrenadeContact === 'function')
          observeGrenadeContact(contact, g, a, sign, Math.abs(g[k]), solid, radius);
        g[k] *= -0.42;
        g.wx149 = (g.wx149 ?? 7.4) * 0.72;
        g.wy149 = (g.wy149 ?? 3.1) * 0.78;
        g.wz149 = (g.wz149 ?? 4.8) * 0.72;
        if (a === 'y') {
          g.vx *= 0.76;
          g.vz *= 0.76;
          if (Math.abs(g.vy) < 0.2) g.vy = 0;
        }
      } else g[a] = q[a];
    }
    if (g.life <= 1e-8) {
      g.life = 0;
      return true;
    }
  }
  return false;
}
// Максимальна дальність міни від очей до поверхні, спільна зі спреєм на підлозі.

// Визначає допустиму поверхню та координати встановлення міни.
const MINE_REACH = 2.65;
function findMinePlacement(p, solid) {
  solid = projectileTerrain(solid);
  if (!p || ![p.x, p.y, p.z, p.yaw, p.pitch].every(Number.isFinite) || p.pitch >= -0.07) return null;
  // Визначає висоту опори та спільну дальність міни.
  const top = Math.round(p.y),
    maxReach = MINE_REACH;
  if (
    Math.abs(p.y - top) > 0.32 ||
    ![-0.24, 0, 0.24].some((dx) => [-0.24, 0, 0.24].some((dz) => solid(p.x + dx, top - 0.06, p.z + dz)))
  )
    return null;
  const origin = [p.x, p.y + eyeHeight(p), p.z],
    d = bulletDir(p.yaw, p.pitch, [0, 0]),
    hit = voxelRay(solid, ...origin, ...d, maxReach);
  if (!Number.isInteger(hit.b) || !hit.last || hit.last[1] !== hit.b + 1) return null;
  const y = hit.b + 1,
    clip = (v, i) => Math.max(i + 0.23, Math.min(i + 0.77, v));
  const x = clip(origin[0] + d[0] * hit.t, hit.a),
    z = clip(origin[2] + d[2] * hit.t, hit.c);
  if (Math.hypot(x - p.x, z - p.z) > 2.05 || Math.abs(y - top) > 1) return null;
  for (const dx of [-0.2, 0, 0.2])
    for (const dz of [-0.2, 0, 0.2])
      if (
        !solid(x + dx, y - 0.06, z + dz) ||
        solid(x + dx, y + 0.065, z + dz) ||
        solid(x + dx, y + 0.25, z + dz)
      )
        return null;
  const delta = [x - origin[0], y + 0.13 - origin[1], z - origin[2]],
    length = Math.hypot(...delta);
  if (
    length > maxReach ||
    (length > 0.01 && voxelRay(solid, ...origin, ...delta.map((v) => v / length), length).t < length - 0.02)
  )
    return null;
  return { x, y: y + 0.065, z };
}
function mineTargetStillValid(p, g, solid) {
  solid = projectileTerrain(solid);
  if (!g || ![g.x, g.y, g.z].every(Number.isFinite)) return false;
  const y = g.y - 0.065,
    origin = [p.x, p.y + eyeHeight(p), p.z],
    d = [g.x - origin[0], y + 0.13 - origin[1], g.z - origin[2]],
    length = Math.hypot(...d);
  if (length > MINE_REACH || Math.hypot(g.x - p.x, g.z - p.z) > 2.05) return false;
  for (const dx of [-0.2, 0, 0.2])
    for (const dz of [-0.2, 0, 0.2])
      if (
        !solid(g.x + dx, y - 0.06, g.z + dz) ||
        solid(g.x + dx, y + 0.065, g.z + dz) ||
        solid(g.x + dx, y + 0.25, g.z + dz)
      )
        return false;
  return length < 0.01 || voxelRay(solid, ...origin, ...d.map((v) => v / length), length).t >= length - 0.02;
}
// Міномет потребує відкритого неба над оператором, що стоїть на коліні, й віртуальним дулом.
function mortarRoofBlocked(p, solid, launch = null) {
  if (!p || ![p.x, p.y, p.z, p.yaw, p.pitch ?? 0].every(Number.isFinite)) return true;
  const d = bulletDir(p.yaw, launcherPitch('lx80', p.pitch || 0), [0, 0]),
    mx = p.x + Math.cos(p.yaw) * 0.12 + d[0] * 0.78,
    mz = p.z + Math.sin(p.yaw) * 0.12 + d[2] * 0.78;
  const columns = [
    [p.x, p.y + 0.81, p.z],
    [mx, p.y + 0.81 + d[1] * 0.78, mz]
  ];
  if (launch) columns.push([launch.x, launch.y, launch.z]);
  const checked = new Map();
  for (const [x, y, z] of columns)
    for (const dx of [-0.22, 0, 0.22])
      for (const dz of [-0.22, 0, 0.22]) {
        const a = Math.floor(x + dx),
          b = Math.floor(z + dz),
          from = Math.floor(y),
          key = a + ':' + b;
        if ((checked.get(key) ?? Infinity) <= from) continue;
        checked.set(key, from);
        for (let h = from; h < Math.max(64, from + 8); h++) if (solid(a + 0.5, h + 0.5, b + 0.5)) return true;
      }
  return false;
}
function specialProjectile(p, kind, solid) {
  if (isMine(kind)) {
    const q = findMinePlacement(p, solid);
    return q ? { ...q, vx: 0, vy: 0, vz: 0, life: 60, arm: 0.7, kind, team: p.team } : null;
  }
  if (!isLauncher(kind)) return null;
  const flight = kind === 'lx80' ? mortarSetting(p.pitch || 0) : launcherFlight(kind),
    pitch = launcherPitch(kind, p.pitch || 0);
  if (kind === 'lx80' && ((p.crouchAmount || 0) < 0.85 || mortarRoofBlocked(p, solid))) return null;
  const d = bulletDir(p.yaw, pitch, [0, 0]),
    right = [Math.cos(p.yaw), 0, Math.sin(p.yaw)];
  const base = [p.x, p.y + eyeHeight(p) - (kind === 'lx80' ? 0.3 : 0.19), p.z];

  const offset = kind === 'lx80' ? 0.12 : 0.24,
    reach = kind === 'lx80' ? 0.78 : 0.98;
  let origin = base.map((v, i) => v + right[i] * offset);
  for (let t = 0; t <= reach + 0.001; t += 0.06)
    if (solid(...origin.map((v, i) => v + d[i] * t))) return null;
  origin = origin.map((v, i) => v + d[i] * reach);
  return {
    x: origin[0],
    y: origin[1],
    z: origin[2],
    vx: d[0] * flight.speed,
    vy: d[1] * flight.speed,
    vz: d[2] * flight.speed,
    life: flight.life,
    kind,
    team: p.team
  };
}
// Швидкість снарядів — блоків/с, гравітація — блоків/с².
const launcherFlightTable = Object.freeze({
  lx10: { speed: 29, gravity: 1.2, life: 3.2 },
  lx60: { speed: 23, gravity: 8, life: 3.6 },
  lx80: { speed: 29, gravity: 10, life: 6.5 }
});
function launcherFlight(kind) {
  return launcherFlightTable[kind];
}

function mortarSetting(pitch) {
  const t = Math.max(0, Math.min(1, ((Number.isFinite(pitch) ? pitch : 0) + 0.7) / 1.45));
  return { speed: 11 + 18 * t, gravity: 10, life: 6.5, pitch: 0.43 + 0.48 * t };
}
function launcherPitch(kind, pitch) {
  return kind === 'lx80'
    ? mortarSetting(pitch).pitch
    : Math.max(-1.38, Math.min(1.38, pitch + (kind === 'lx60' ? 0.06 : 0)));
}
function mortarRange(pitch) {
  const f = mortarSetting(pitch),
    horizontal = f.speed * Math.cos(f.pitch),
    vertical = f.speed * Math.sin(f.pitch),
    y = 0.81 + 0.78 * Math.sin(f.pitch);
  return Math.round(
    0.78 * Math.cos(f.pitch) +
      (horizontal * (vertical + Math.sqrt(vertical * vertical + 2 * f.gravity * Math.max(0, y - 0.08)))) /
        f.gravity
  );
}

// Перевіряє видимість вибуху та розраховує вплив вибухової хвилі.
function blastVisible(g, p, solid) {
  solid = projectileTerrain(solid);
  const radius =
    g.kind === 'gx02'
      ? 12
      : isLauncher(g.kind)
        ? heavyTypes[g.kind].radius
        : mineTypes[g.kind]?.radius || grenadeTypes[g.kind]?.radius || 7;
  const maxDamage =
    g.kind === 'gx02'
      ? 100
      : isLauncher(g.kind)
        ? heavyTypes[g.kind].damage
        : mineTypes[g.kind]?.damage || grenadeTypes[g.kind]?.damage || 195;
  const crouch = Math.max(0, Math.min(1, p.crouchAmount || 0)),
    height = 1.55 - 0.44 * crouch;
  let best = 0;
  for (const h of [0.3, 0.8, height]) {
    const origin = [g.x, g.y, g.z],
      target = [p.x, p.y + h, p.z],
      delta = target.map((v, i) => v - origin[i]),
      length = Math.hypot(...delta);
    if (length >= radius + 0.29) continue;
    const d = Math.max(0, length - 0.29),
      dir = delta.map((v) => v / Math.max(0.001, length));
    let cover = 0,
      last = '';
    // Ігноруємо лише малий контактний відступ на поверхні вибуху, не цілу стіну.
    let start = 0.12;
    if (solid(...origin) && !solid(...origin.map((v, i) => v + dir[i] * 0.22))) start = 0.22;
    for (let t = start; t < length - 0.15; t += 0.12) {
      const a = origin.map((v, i) => v + dir[i] * t),
        key = a.map(Math.floor).join(',');
      if (key === last) continue;
      last = key;
      if (solid(...a) && ++cover >= 3) break;
    }
    if (cover >= 3 || (g.kind === 'gx02' && cover)) continue;
    best = Math.max(best, Math.round(maxDamage * Math.max(0, 1 - d / radius) * [1, 0.45, 0.18][cover]));
  }
  return best;
}
function blastBlocks(g, n, h, get, canDamage = (_x, _y, _z, t) => diggable(t), edgePlaced = () => false) {
  const a = [];
  if (g.kind === 'gx02' || ![g.x, g.y, g.z].every(Number.isFinite)) return a;
  const radius = isLauncher(g.kind)
    ? heavyTypes[g.kind].terrain
    : mineTypes[g.kind]?.terrain || grenadeTypes[g.kind]?.terrain || 3.6;
  for (let y = Math.max(1, Math.floor(g.y - radius)); y <= Math.min(h - 1, Math.floor(g.y + radius)); y++)
    for (let z = Math.max(0, Math.floor(g.z - radius)); z <= Math.min(n - 1, Math.floor(g.z + radius)); z++)
      for (
        let x = Math.max(0, Math.floor(g.x - radius));
        x <= Math.min(n - 1, Math.floor(g.x + radius));
        x++
      ) {
        if ((x === 0 || z === 0 || x === n - 1 || z === n - 1) && !edgePlaced(x,y,z)) continue;
        const t = get(x, y, z),
          d = Math.hypot(x + 0.5 - g.x, y + 0.5 - g.y, z + 0.5 - g.z);
        if (t === 24 || d > radius || !canDamage(x, y, z, t)) continue;
        let blocked = 0,
          last = '',
          shielded = false;
        const steps = Math.max(1, Math.ceil(d / 0.22));
        for (let i = 1; i < steps; i++) {
          const f = i / steps,
            xx = Math.floor(g.x + (x + 0.5 - g.x) * f),
            yy = Math.floor(g.y + (y + 0.5 - g.y) * f),
            zz = Math.floor(g.z + (z + 0.5 - g.z) * f),
            key = xx + ',' + yy + ',' + zz;
          if (xx === x && yy === y && zz === z) break;
          if (key === last) continue;
          last = key;
          const cover = get(xx, yy, zz);
          if (cover === 24) continue;
          if (cover && !canDamage(xx, yy, zz, cover)) {
            shielded = true;
            break;
          }
          if (cover && ++blocked > 2) break;
        }

        if (!shielded && blocked <= 2) {
          const power =
            {
              gx01: 420,
              gx03: 235,
              gx04: 590,
              qx01: 460,
              qx02: 670,
              qx03: 290,
              lx10: 590,
              lx60: 295,
              lx80: 690
            }[g.kind] || 195;
          const resistance = blockExplosionResistance(t);
          const damage = Math.max(
            1,
            Math.round(power * (1 - (0.72 * d) / radius) * [1, 0.7, 0.43][blocked] * resistance)
          );
          a.push({ x, y, z, t, d, damage });
        }
      }
  return a
    .sort((a, b) => a.d - b.d || a.y - b.y || a.z - b.z || a.x - b.x)
    .slice(
      0,
      isLauncher(g.kind)
        ? heavyTypes[g.kind].blocks
        : mineTypes[g.kind]?.blocks || grenadeTypes[g.kind]?.blocks || 54
    );
}
