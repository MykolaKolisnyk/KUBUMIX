// Анімації руху персонажів.

'use strict';

function gaitCadence(speed, run = 0, crouch = 0) {
  speed = clamp(Number(speed) || 0, 0, 9);
  return (
    Math.min(2.6, speed / (0.9 + 0.15 * speed + 0.08 * clamp(Number(run) || 0, 0, 1))) *
    (1 - 0.17 * clamp(Number(crouch) || 0, 0, 1))
  );
}

function gaitTravel(t, duty) {
  if (t < duty) return 0.5 - t / duty;
  const q = (t - duty) / (1 - duty),
    smooth = q * q * q * (10 + q * (-15 + 6 * q)),
    slope = -(1 - duty) / duty;
  return -0.5 + smooth + slope * q * (1 - q) * (1 - 2 * q);
}

const actorLegSegment = 0.285,
  actorLegReach = actorLegSegment * 2 - 0.001;

function kneeLocomotionAnimation(hip, foot) {
  const d = vsub(foot, hip),
    len = Math.max(0.001, Math.hypot(...d)),
    u = vmul(d, 1 / len),
    mid = rigMid(hip, foot);
  let pole = vsub([0, 0, -1], vmul(u, vdot([0, 0, -1], u)));
  if (Math.hypot(...pole) < 0.01) pole = [0, 0, -1];
  return vadd(
    mid,
    vmul(vnorm(pole), Math.sqrt(Math.max(0, actorLegSegment * actorLegSegment - len * len * 0.25)))
  );
}
function combatPose(phase = 0, move = 0, preview = false, zombie = false, crouch = 0, gait = null) {
  const impact = preview ? 0 : clamp(gait?.land || 0, 0, 0.32);
  move = clamp(move, 0, 1) * (1 - 0.85 * impact / 0.32);
  crouch = preview || zombie ? 0 : clamp(crouch || 0, 0, 1);
  const run =
      clamp(gait?.sprint ?? ((gait?.speed || 0) - 5.5) / 2.5, 0, 1) *
      (1 - crouch) *
      Math.max(0, -(gait?.dz ?? -1)),
    air = clamp(gait?.air || 0, 0, 1),
    land = impact * (1 - crouch * 0.85),
    vy = clamp(gait?.vy || 0, -36, 9);
  let dx = gait?.dx ?? 0,
    dz = gait?.dz ?? -1;
  const dl = Math.hypot(dx, dz);
  if (dl > 1) {
    dx /= dl;
    dz /= dl;
  }
  const backward = Math.max(0, dz),
    sideways = Math.abs(dx),
    idle = 1 - move,
    step = Math.sin(phase),
    breathClock = gait?.breathTime87 ?? performance.now() * 0.0022 + (gait?.breathOffset87 || 0),
    breath =
      (Math.sin(breathClock) + 0.18 * Math.sin(breathClock * 2)) * (0.013 + 0.012 * idle) * (1 - 0.35 * air);
  const bob = (0.008 + 0.01 * run) * (1 - Math.cos(phase * 2)) * move * (1 - 0.65 * crouch) * (1 - air);
  const hipX = 0.022 * Math.sin(phase - 0.42) * move * (1 - air),
    hipZ = 0.012 + 0.038 * crouch,
    hipY = 0.671 - 0.033 * move - 0.01 * run * move - 0.31 * crouch + bob + breath * 0.12 - land * 0.95;
  const fall = clamp(-vy / 20, 0, 1) * air,
    rise = clamp(vy / 8, 0, 1) * air;
  const lean =
    (zombie || preview ? 0.042 : 0.067) +
    0.11 * run * move +
    0.155 * crouch +
    land * 0.4 -
    0.022 * backward * move +
    0.045 * fall -
    0.025 * rise;
  const torsoX = hipX + dx * 0.045 * move,
    shoulderZ = hipZ - lean - breath * 0.38,
    shoulderY = 1.218 - 0.38 * crouch + bob + breath - land * 1.04;
  const headY = 1.48 - 0.4 * crouch + bob + breath * 0.76 - land * 1.08,
    twist = 0.022 * Math.sin(phase - 0.25) * move,
    roll = 0.01 * Math.sin(phase - 0.35) * move;
  const p = [
    [hipX, hipY, hipZ],
    [torsoX, shoulderY, shoulderZ],
    [torsoX, headY, shoulderZ - 0.025],
    [-0.353 + torsoX, shoulderY + roll, shoulderZ + twist],
    [0, 0, 0],
    [0, 0, 0],
    [0.353 + torsoX, shoulderY - roll, shoulderZ - twist],
    [0, 0, 0],
    [0, 0, 0],
    null,
    null,
    null,
    null,
    null,
    null
  ];

  if (!zombie) {
    const turn = 0.24,
      ct = Math.cos(turn),
      st = Math.sin(turn);
    for (const i of [3, 6]) {
      let x = p[i][0] - torsoX,
        z = p[i][2] - shoulderZ;
      p[i][0] = torsoX + x * ct - z * st;
      p[i][2] = shoulderZ + x * st + z * ct;
    }
  }
  p.footPitch = {};
  const duty = 0.6 - 0.1 * run + 0.04 * crouch,
    stride = (0.4 + 0.16 * run) * (1 - 0.46 * crouch) * (1 - 0.22 * backward) * (1 - 0.29 * sideways);
  for (const [h, k, a, off, side] of [
    [9, 10, 11, 0, -1],
    [12, 13, 14, Math.PI, 1]
  ]) {
    const t = ((((phase + off) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2),
      support = t < duty,
      q = support ? t / duty : (t - duty) / (1 - duty),
      travel = gaitTravel(t, duty) * stride * move;
    const lift = support ? 0 : Math.sin(Math.PI * q) ** 2 * (0.095 + 0.055 * run) * (1 - 0.4 * crouch) * move;
    const width = 0.168 + 0.022 * crouch + 0.026 * sideways * move;

    const stagger =
      (zombie || preview ? 0.018 : 0.065 + (side < 0 ? 0.155 : 0.125) * crouch) *
      (1 - 0.6 * move * crouch) *
      (1 - 0.65 * move * (1 - crouch));
    let fx = side * width + dx * travel,
      fz = side * stagger + dz * travel - 0.025 * crouch;
    if (crouch > 0) {
      const rearLimit = hipZ + 0.34 - 0.185 * crouch - 0.055 * crouch * move;
      fz = Math.min(fz, rearLimit);
    }

    fx = side * Math.max(0.162, side * fx);
    fx = fx * (1 - air) + side * (0.2 + 0.045 * fall) * air;
    fz = fz * (1 - air) + (side < 0 ? -0.16 : 0.15) * air;
    const ankleY =
      0.117 + lift * (1 - air) + air * (side < 0 ? 0.12 + 0.15 * rise : 0.06 + 0.11 * rise) - 0.035 * fall;
    p[h] = [hipX + side * 0.163, hipY - 0.018, hipZ];
    p[a] = [fx, ankleY, fz];

    const delta = vsub(p[a], p[h]),
      len = Math.hypot(...delta);
    if (len > actorLegReach) {
      const dy = delta[1],
        horizontal = Math.hypot(delta[0], delta[2]),
        allowed = Math.sqrt(Math.max(0, actorLegReach * actorLegReach - dy * dy));
      if (horizontal > 0.001 && Math.abs(dy) < actorLegReach) {
        p[a][0] = p[h][0] + (delta[0] * allowed) / horizontal;
        p[a][2] = p[h][2] + (delta[2] * allowed) / horizontal;
      } else p[a] = vadd(p[h], vmul(delta, actorLegReach / len));
    }
    p[k] = kneeLocomotionAnimation(p[h], p[a]);

    if (!air && p[k][1] < 0.145 && p[a][2] > p[h][2]) {
      let lo = 0,
        hi = 1,
        original = p[a][2],
        base = p[h][2];
      for (let j = 0; j < 9; j++) {
        const t = (lo + hi) * 0.5;
        p[a][2] = base + (original - base) * t;
        if (kneeLocomotionAnimation(p[h], p[a])[1] >= 0.145) lo = t;
        else hi = t;
      }
      p[a][2] = base + (original - base) * lo;
      p[k] = kneeLocomotionAnimation(p[h], p[a]);
    }
    // Рух гомілкостопа лише візуальний: опорна підошва пласка, піднята стопа слідує за гомілкою й перекочується вперед під час кроку.
    const swing = support ? 0 : Math.sin(Math.PI * q) ** 2;
    const shin = Math.atan2(p[k][2] - p[a][2], Math.max(0.01, p[k][1] - p[a][1]));
    let pitch =
      clamp(shin * 0.85 - 0.3 * Math.cos(Math.PI * q) * -dz, -0.72, 0.62) * swing * move * (1 - air) +
      clamp(shin * 0.85, -0.65, 0.6) * air;
    // Носок і п'ятка під час переносу не повинні проходити нижче початкової підлоги.
    const clearance = Math.max(0, p[a][1] - 0.117),
      floorSafe = (t) =>
        0.115 * (1 - Math.cos(t)) >= (t < 0 ? 0.218 : 0.134) * Math.abs(Math.sin(t)) - clearance;
    if (!air && !floorSafe(pitch)) {
      let lo = 0,
        hi = 1;
      for (let j = 0; j < 10; j++) {
        const m = (lo + hi) * 0.5;
        if (floorSafe(pitch * m)) lo = m;
        else hi = m;
      }
      pitch *= lo;
    }
    p.footPitch[a] = pitch;
  }
  for (const [s, e, w, side] of [
    [3, 4, 5, -1],
    [6, 7, 8, 1]
  ]) {
    const carry = clamp(-vy * 0.017, -0.14, 0.18) * air - land * 0.5;
    p[e] = [p[s][0] + side * 0.075, shoulderY - 0.25 + carry * 0.5, shoulderZ - 0.12];
    p[w] = [side * 0.15 + torsoX, shoulderY - 0.21 + carry, shoulderZ - 0.34];
    if (zombie) {
      const swing = Math.sin(phase + side * 0.65) * 0.055 * move;
      p[e] = [p[s][0] + side * 0.025, shoulderY - 0.065 + swing, hipZ - 0.32];
      p[w] = [p[s][0] + side * 0.012, shoulderY - 0.09 + swing * 1.5, hipZ - 0.63];
    }
  }
  return p;
}
rigPose = combatPose;

terrainContact = function (q) {
  const r = q.r;
  for (let pass = 0; pass < 2; pass++) {
    let [x, y, z] = q.p;
    for (let by = Math.floor(y - r); by <= Math.floor(y + r); by++)
      for (let bz = Math.floor(z - r); bz <= Math.floor(z + r); bz++)
        for (let bx = Math.floor(x - r); bx <= Math.floor(x + r); bx++) {
          if (!get(bx, by, bz)) continue;
          let nearest = [clamp(q.p[0], bx, bx + 1), clamp(q.p[1], by, by + 1), clamp(q.p[2], bz, bz + 1)],
            d = vsub(q.p, nearest),
            l = Math.hypot(...d);
          if (l >= r) continue;
          let n, depth;
          if (l > 1e-6) {
            n = vmul(d, 1 / l);
            depth = r - l;
          } else {
            let faces = [
              [q.p[0] - bx, [-1, 0, 0]],
              [bx + 1 - q.p[0], [1, 0, 0]],
              [q.p[1] - by, [0, -1, 0]],
              [by + 1 - q.p[1], [0, 1, 0]],
              [q.p[2] - bz, [0, 0, -1]],
              [bz + 1 - q.p[2], [0, 0, 1]]
            ].sort((a, b) => a[0] - b[0]);
            n = faces[0][1];
            depth = r + faces[0][0];
          }
          let v = vsub(q.p, q.old);
          q.p = vadd(q.p, vmul(n, depth + 0.0005));
          let vn = vdot(v, n);
          if (vn < 0) v = vsub(v, vmul(n, vn));
          v = vmul(v, n[1] > 0.5 ? 0.58 : 0.85);
          q.old = vsub(q.p, v);
        }
  }
  if (q.p[1] < 1 + r) {
    q.p[1] = 1 + r;
    q.old[1] = q.p[1];
  }
};
const bodyLocomotionAnimation = createBody;
createBody = function (b) {
  let body = bodyLocomotionAnimation(b);
  let p = body.points;
  for (let [a, c] of [
    [0, 2],
    [2, 3],
    [2, 6],
    [3, 12],
    [6, 9]
  ]) {
    if (!body.links.some(([i, j]) => (i === a && j === c) || (i === c && j === a)))
      body.links.push([a, c, Math.hypot(...vsub(p[a].p, p[c].p))]);
  }
  return body;
};
fallenView = function () {
  let p = player,
    body = ownBody;
  if (!body) return { eye: [p.x, p.y + 1.55, p.z], yaw: p.yaw, pitch: p.pitch, roll: 0 };
  let head = body.points[2].p,
    chest = body.points[1].p,
    up = vnorm(vsub(head, chest)),
    right = vnorm(vsub(body.points[6].p, body.points[3].p)),
    f = vnorm(vcross(up, right));
  if (Math.hypot(...f) < 0.5) f = [Math.sin(body.yaw), 0, -Math.cos(body.yaw)];
  let yaw = Math.atan2(f[0], -f[2]),
    pitch = Math.asin(clamp(f[1], -0.995, 0.995)),
    r = [Math.cos(yaw), 0, Math.sin(yaw)],
    u = vnorm(vcross(r, f)),
    roll = Math.atan2(vdot(right, u), vdot(right, r));
  let eye = vadd(head, vmul(f, 0.075));
  eye[1] = Math.max(1.1, eye[1]);
  if (get(...eye.map(Math.floor))) eye = head.slice();
  return { eye, yaw, pitch, roll };
};
