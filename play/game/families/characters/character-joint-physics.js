// Фізика суглобів персонажа: хват, колізії та фізика тіла після смерті.
// Не створює геометрію рук від першої особи. Вершини моделей завантажуються з GLB.

'use strict';

const grips = weaponGripStage('joint');
// Обчислення пози рук за типом зброї.
function armsArmRig(p, type) {
  let A = rigAxes(vsub(p[1], p[0]), vsub(p[6], p[3])),
    f = vmul(A[2], -1),
    s = A[0],
    u = A[1],
    sc = 0.32,
    g = grips[type] || grips.KX12,
    origin = vadd(p[1], vadd(vmul(s, 0.17), vadd(vmul(f, 0.34), vmul(u, 0.015))));
  let anchor = (x, y, z) => vadd(origin, vadd(vmul(f, x * sc), vadd(vmul(u, y * sc), vmul(s, z * sc))));
  for (let [a, b, c, target, side] of [
    [3, 4, 5, anchor(g[1], -0.15, -0.06), -1],
    [6, 7, 8, anchor(g[0], -0.24, 0), 1]
  ]) {
    let delta = vsub(target, p[a]),
      d = Math.hypot(...delta),
      dir = vnorm(delta),
      L = actorArmUpper,
      M = actorArmLower,
      reach = clamp(d, 0.05, L + M - 0.005),
      along = (L * L - M * M + reach * reach) / (2 * reach),
      pole = vadd(vmul(u, -1), vmul(s, side * 0.52));
    pole = vnorm(vsub(pole, vmul(dir, vdot(pole, dir))));
    p[c] = vadd(p[a], vmul(dir, reach));
    p[b] = vadd(p[a], vadd(vmul(dir, along), vmul(pole, Math.sqrt(Math.max(0, L * L - along * along)))));
  }
  return { origin, G: [f, u, s], scale: sc };
}

const oldBody = createBody;
createBody = function (actor) {
  let b = oldBody(actor);
  let p = b.points.map((q) => q.p);
  if (!actor.zombie) {
    if (typeof solveGrip === 'function' && typeof equipmentEquipmentRuntime === 'function') {
      const source = actor.sourceMeshRuntime || actor;
      const previous = actorEquipment;
      actorEquipment = source;
      try {
        const relative =
          typeof leanTeamDeployment === 'function' ? leanTeamDeployment(p, source) : source.pitch || 0;
        const info = equipmentEquipmentRuntime(source);
        gripEquipmentRuntime(p, info, relative);
      } finally {
        actorEquipment = previous;
      }
    } else armsArmRig(p, classes[actor.role || actor.cls]?.gun || 'KX12');
    for (let i = 0; i < p.length; i++) {
      let q = b.points[i],
        v = vsub(q.p, q.old);
      q.p = p[i];
      q.old = vsub(q.p, v);
    }
  }
  b.links = b.links.map(([i, j]) => [i, j, Math.hypot(...vsub(p[i], p[j]))]);
  b.joints = [
    [3, 4, 5, 35, 170],
    [6, 7, 8, 35, 170],
    [9, 10, 11, 78, 178],
    [12, 13, 14, 78, 178],
    [0, 1, 2, 135, 180]
  ].map(([i, j, k, min, max]) => {
    let a = Math.hypot(...vsub(p[i], p[j])),
      c = Math.hypot(...vsub(p[k], p[j]));
    let chord = (x) => Math.sqrt(Math.max(0, a * a + c * c - 2 * a * c * Math.cos((x * Math.PI) / 180)));
    return [i, k, chord(min), chord(max)];
  });
  b.points.forEach((q, i) => (q.inv = [0, 1, 2].includes(i) ? 0.4 : [3, 6, 9, 12].includes(i) ? 0.65 : 1));
  b.points.forEach((q, i) => (q.r = i === 2 ? 0.245 : i === 0 || i === 1 ? 0.2 : i >= 9 ? 0.145 : 0.105));
  b.sleep = 0;
  b.sleeping = false;
  b.revision = terrainRevision;
  return b;
};
// Обмеження відстані між двома суглобами.
function constrain(a, b, min, max = min) {
  // Гарячий шлях: еквівалентні скалярні обчислення без чотирьох проміжних векторів. Зберігаємо порядок операцій і нові масиви позицій, щоб не змінити рух суглобів чи посилання рендерера.
  const dx = b.p[0] - a.p[0], dy = b.p[1] - a.p[1], dz = b.p[2] - a.p[2],
    l = Math.hypot(dx, dy, dz);
  if (l < 1e-6) return;
  const goal = clamp(l, min, max);
  if (Math.abs(l - goal) < 0.0001) return;
  const den = a.inv + b.inv, correction = (l - goal) / l,
    cx = dx * correction, cy = dy * correction, cz = dz * correction,
    wa = a.inv / den, wb = b.inv / den;
  a.p = [a.p[0] + cx * wa, a.p[1] + cy * wa, a.p[2] + cz * wa];
  b.p = [b.p[0] - cx * wb, b.p[1] - cy * wb, b.p[2] - cz * wb];
}

// Відведення ліктів і зап’ясть від голови та грудей.
function resolveArmHeadCollision(b) {
  const p = b.points,
    head = p[2].p,
    chest = p[1].p,
    side = vnorm(vsub(p[6].p, p[3].p));
  for (const [shoulder, elbow, wrist, sign] of [
    [3, 4, 5, -1],
    [6, 7, 8, 1]
  ]) {
    const outside = vmul(side, sign);

    const d2 = vsub(p[elbow].p, chest),
      l2 = Math.hypot(...d2);
    if (l2 < 0.245) p[elbow].p = vadd(chest, vmul(l2 > 0.001 ? vmul(d2, 1 / l2) : outside, 0.245));
    const a = p[elbow],
      c = p[wrist];
    for (let pass = 0; pass < 2; pass++) {
      for (const [i, r] of [
        [elbow, 0.45],
        [wrist, 0.48]
      ]) {
        let d = vsub(p[i].p, head),
          len = Math.hypot(...d);
        if (len < r) {
          const n = len > 0.0001 ? vmul(d, 1 / len) : outside;
          p[i].p = vadd(head, vmul(n, r));
        }
      }
      const d = vsub(c.p, a.p),
        t = clamp(vdot(vsub(head, a.p), d) / Math.max(0.00001, vdot(d, d)), 0, 1),
        nearest = vadd(a.p, vmul(d, t)),
        rel = vsub(nearest, head),
        len = Math.hypot(...rel);
      if (len < 0.45) {
        const axis = vnorm(d);
        let n = len > 0.001 ? vmul(rel, 1 / len) : vsub(outside, vmul(axis, vdot(outside, axis)));
        if (Math.hypot(...n) < 0.01) {
          const basis = Math.abs(axis[1]) < 0.8 ? [0, 1, 0] : [0, 0, 1];
          n = vsub(basis, vmul(axis, vdot(basis, axis)));
        }
        const correction = vmul(vnorm(n), 0.45 - len + 0.001);
        a.p = vadd(a.p, correction);
        c.p = vadd(c.p, correction);
      }
    }
  }
}
// Вирівнювання суглобів відповідно до анатомічної пози.
function anatomicalArmRig(b) {
  const p = b.points,
    up = vnorm(vsub(p[1].p, p[0].p)),
    side = vnorm(vsub(p[6].p, p[3].p)),
    forward = vnorm(vcross(up, side));

  for (const [h, k, a, sign] of [
    [9, 10, 11, -1],
    [12, 13, 14, 1]
  ]) {
    const hip = p[h].p,
      ankle = p[a].p,
      knee = p[k],
      axis = vnorm(vsub(ankle, hip)),
      pole = vnorm(vsub(forward, vmul(axis, vdot(forward, axis)))),
      mid = rigMid(hip, ankle);
    if (Math.hypot(...pole) > 0.1) {
      const d = vdot(vsub(knee.p, mid), pole);
      if (d < 0) knee.p = vadd(knee.p, vmul(pole, -d + 0.003));
    }

    for (const i of [k, a]) {
      const q = p[i],
        v = vsub(q.p, hip),
        height = vdot(v, up);
      if (height > 0.035) q.p = vsub(q.p, vmul(up, height - 0.035));
      const cross = vdot(vsub(q.p, p[0].p), side) * sign;
      if (cross < 0.105) q.p = vadd(q.p, vmul(side, sign * (0.105 - cross)));
    }
  }

  for (const [i, j, r] of [
    [0, 10, 0.31],
    [0, 13, 0.31],
    [1, 10, 0.36],
    [1, 13, 0.36],
    [0, 11, 0.34],
    [0, 14, 0.34],
    [1, 11, 0.37],
    [1, 14, 0.37],
    [10, 13, 0.25],
    [11, 14, 0.27]
  ])
    constrain(p[i], p[j], r, Infinity);
  resolveArmHeadCollision(b);
}
updateBodies = function (dt) {
  if (!player) return;
  if (player.dead && !ownBody) {
    ownBody = createBody({ ...player, role: equipped, sourceMeshRuntime: player });
    ownBody.own = true;
    bodies.push(ownBody);
  } else if (!player.dead) ownBody = null;
  let live = new Set();
  for (let b of bots) {
    let key = b.id || b;
    live.add(key);
    let prev = seenActors.get(key);
    const dead = !!b.dead;
    if (dead && prev?.dead !== true) bodies.push(createBody(b));
    // Відстеження живих і мертвих оновлюється лише при зміні стану життя.
    if (!prev || prev.dead !== dead) seenActors.set(key, { dead });
  }
  for (let k of seenActors.keys()) if (!live.has(k)) seenActors.delete(k);
  const step = 1 / 60;
  for (let b of bodies) {
    b.age += dt;
    if (b.fragmentCombatModels && !b.own) continue;
    if (b.sleeping) {
      if (b.revision === terrainRevision) continue;
      b.sleeping = false;
      b.sleep = 0;
      b.acc = 0;
      for (const q of b.points) q.old = q.p.slice();
    }
    b.revision = terrainRevision;
    b.acc = Math.min(step * 3, (b.acc || 0) + dt);
    for (; b.acc >= step; b.acc -= step) {
      let energy = 0;
      for (let q of b.points) {
        const p = q.p.slice(), old = q.old;
        // Та сама інтеграція Верле, гравітація й порядок контактів; без тимчасових масивів швидкості, прискорення та додавання на кожному кроці.
        q.p = [
          p[0] + (p[0] - old[0]) * 0.965 + 0,
          p[1] + (p[1] - old[1]) * 0.965 + (-27 * step * step),
          p[2] + (p[2] - old[2]) * 0.965 + 0
        ];
        q.old = p;
        const pre = q.p[1];
        terrainContact(q);
        if (
          !b.fragmentCombatModels &&
          !b.bodyContact238 &&
          (q === b.points[0] || q === b.points[1]) &&
          q.p[1] > pre + 0.001 &&
          p[1] - pre > 0.018
        ) {
          b.bodyContact238 = true;
          spatial('body', { x: q.p[0], y: q.p[1] - 0.85, z: q.p[2] }, 0.57);
        }
      }
      for (let n = 0; n < (crowdPerformanceState.heavy && !b.own ? 6 : 12); n++) {
        for (let [i, j, l] of b.links) constrain(b.points[i], b.points[j], l);
        for (let [i, j, lo, hi] of b.joints) constrain(b.points[i], b.points[j], lo, hi);
        anatomicalArmRig(b);
        for (let q of b.points) terrainContact(q);
      }
      resolveArmHeadCollision(b);
      for (const q of b.points) {
        const dx = q.p[0] - q.old[0], dy = q.p[1] - q.old[1], dz = q.p[2] - q.old[2];
        energy += 0 + dx * dx + dy * dy + dz * dz;
      }
      b.sleep = energy < 0.00012 ? b.sleep + step : 0;
      if (b.sleep > 0.42 && b.age > 1) {
        b.sleeping = true;
        for (let q of b.points) q.old = q.p.slice();
        break;
      }
    }
  }
};

// Передає вже завантажену модель Blender у буфер рендерера; не створює форму.
function orientedBox(center, A, size, col, shape) {
  return emitMeshPrimitives(dynamic.data, center, A, size, col, shape);
}
