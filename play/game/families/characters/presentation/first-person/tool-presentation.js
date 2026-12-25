// Відображення готових моделей інструментів і спорядження в руках.

'use strict';

function viewTool() {
  beginGameView(.08);
}
function toolViewEmitter(strength = .65, observed = false) {
  const shift = observed ? [0, 0, 0] : heldTurnOffset(strength);
  return (p, a, s, c, k) => emitMeshPrimitives(view.data, vadd(p, shift), a, s, c, k);
}
// Blend the carry pose out during an active tool animation, then restore it.
function toolSprintCarry(age = Infinity, duration = 0, motion = motionViewmodelMotion) {
  const amount = clamp(motion?.sprint || 0, 0, 1);
  const action = age >= 0 && age < duration
    ? smoothEquipPose(Math.min(1, age / 45, (duration - age) / 70))
    : 0;
  return amount * (1 - action);
}
function drawMine() {
  if (slot !== 8 || !player || player.dead || throwAction || !isMine(selectedSpecialKind)) return false;
  viewTool();
  const a = isMinePlacementActive() ? minePlacementAction : null,
    age = a ? mineAnimationAge(a) : Infinity,
    p = toolMotion.mine(age),
    model = specialMesh(selectedSpecialKind),
    sc = MINE_MODEL_SCALE,
    sw = smoothEquipPose(Number(weaponSwap) || 0);
  const m = motionViewmodelMotion,
    blend = a?.placed ? 0.25 : 1,
    sprint = toolSprintCarry(age,650),
    r = 0.14 + p.tilt + (m.pitch || 0) * 0.45 + (m.breath || 0) * 0.65 + .2 * sprint,
    roll = -0.1 + (m.tilt || 0) * 0.5 - .08 * sprint,
    f = [0, Math.sin(r), -Math.cos(r)],
    u = [0, Math.cos(r), Math.sin(r)],
    side = [1, 0, 0],
    A = [
      f,
      vadd(vmul(u, Math.cos(roll)), vmul(side, Math.sin(roll))),
      vadd(vmul(side, Math.cos(roll)), vmul(u, -Math.sin(roll)))
    ],
    origin = [
      p.x - 0.035 + (m.handX || 0) * 0.85 * blend + .045 * sprint,
      p.y - sw * 0.22 - 0.025 + (m.handY || 0) * 0.9 * blend - .07 * sprint,
      p.z - 0.18 + (m.handZ || 0) * 0.8 * blend + .13 * sprint
    ];
  const pt = (x, y, z) => origin.map((v, i) => v + sc * (A[0][i] * x + A[1][i] * y + A[2][i] * z));
  const emit = toolViewEmitter(.65 * blend),
    P = firstPersonPalette(player, classDef.gun);
  const free =
      !!a &&
      age >= 310 &&
      (age < 650 || !selectedSpecialAmmo || !a.done) &&
      (!!a.preview || a.placed || a.authoritative),
    spread = free ? 0.08 : 0;
  if (!free)
    for (const g of model)
      emit(pt(g.x + g.w / 2, g.y + g.h / 2, g.z + g.d / 2), A, [g.w * sc, g.h * sc, g.d * sc], g.c, g.shape);
  const q = gripPoints('MINE_CARRY', model, 'gear');
  fpArm(
    [0.48, -0.8, -0.24],
    pt(q.right[0], q.right[1], q.right[2] + spread),
    A,
    'mineCarry',
    true,
    P,
    emit,
    free ? null : { contactNormal292: A[2], overlap292: 0.022 }
  );
  fpArm(
    [-0.5, -0.78, -0.24],
    pt(q.left[0], q.left[1], q.left[2] - spread),
    A,
    'mineCarry',
    false,
    P,
    emit,
    free ? null : { contactNormal292: vmul(A[2], -1), overlap292: 0.022 }
  );
  upload(view);
  draw(view);
  return true;
}
function drawHeavy() {
  if (slot !== 8 || !player || player.dead || throwAction || !isLauncher(selectedSpecialKind)) return false;
  viewTool();
  const kind = selectedSpecialKind,
    model = specialMesh(kind),
    q = gripPoints('SPECIAL', model, 'gear'),
    kneel = kind === 'lx80' ? Math.max(0, Math.min(1, player.crouchAmount || 0)) : 0;
  const m = motionViewmodelMotion,
    walk = firstPersonMotionState.walk || 0,
    phase = firstPersonMotionState.phase || 0,
    sw = typeof weaponSwap === 'number' ? smoothEquipPose(weaponSwap) : 0;
  const shot = player.heavyShot71,
    age = shot && shot.life === player.spawn && shot.kind === kind ? performance.now() - shot.at : Infinity,
    h = toolMotion.heavy(age, kind),
    sprint = toolSprintCarry(age,h.duration),
    pitch =
      (kind === 'lx80'
        ? (launcherPitch(kind, heavyAction?.pitch ?? player.pitch ?? 0) - (player.pitch || 0)) *
          (0.25 + 0.75 * kneel)
        : kind === 'lx60'
          ? 0.06
          : 0) +
      h.pitch +
      (m.pitch || 0) * 0.22 +
      sw * 0.27 + .24 * sprint,
    roll = h.roll + (m.tilt || 0) * 0.45 - .12 * sprint;
  const A = firearmViewAxes(-0.065 + Math.sin(phase) * 0.018 * walk, pitch, roll),
    [f, u, side] = A,
    sc = (kind === 'lx60' ? 0.44 : kind === 'lx80' ? 0.43 : 0.47) * 1.15 * 1.07;
  const rd =
      kind === 'lx10' && selectedSpecialAmmo > 0 && typeof rocketReloadRemaining === 'function'
        ? rocketReloadRemaining() / (heavyTypes.lx10.cool * 1000)
        : 0,
    rp = rd ? reloadVisualPose(1 - rd, 'LX10') : { dip: 0, hand: 0, pull: 0 },
    load = rp.dip,
    ads = kind === 'lx10' && !rd ? Math.max(0, Math.min(1, firstPersonMotionState.ads || 0)) : 0;
  const turn = heldTurnOffset(.6 * (1 - ads));
  const shared = [(m.handX * .68 + Math.sin(phase) * walk * .025) * (1 - ads) + turn[0],
    m.handY * .72 * (1 - ads) + turn[1], m.handZ * .65 * (1 - ads)];
  const origin = [
    0.3 * (1 - ads) + .035 * sprint,
    -0.39 - 0.06 * kneel + h.lift - sw * 0.24 - load * 0.34 + ads * 0.02 - .065 * sprint,
    -1.14 + h.back + sw * 0.08 + load * 0.12 + ads * 0.2 + .09 * sprint
  ];
  const pt = (x, y, z) => origin.map((v, i) => v + sc * (A[0][i] * x + A[1][i] * y + A[2][i] * z));
  const emit = (p, a, s, c, k) =>
      emitMeshPrimitives(
        view.data,
        p.map((v, i) => v + shared[i]),
        a,
        s,
        c,
        k
      ),
    P = firstPersonPalette(player, classDef.gun);
  const drum = kind === 'lx60' ? (h.drum * h.drum * (3 - 2 * h.drum) * Math.PI) / 3 : 0,
    co = Math.cos(drum),
    si = Math.sin(drum),
    D = [f, vadd(vmul(u, co), vmul(side, si)), vadd(vmul(side, co), vmul(u, -si))];
  for (const m of model) {
    let x = m.x + m.w / 2,
      y = m.y + m.h / 2,
      z = m.z + m.d / 2;
    if (m.drum70) {
      emit(pt(x, y * co - z * si, y * si + z * co), D, [m.w * sc, m.h * sc, m.d * sc], m.c, m.shape);
    } else emit(pt(x, y, z), A, [m.w * sc, m.h * sc, m.d * sc], m.c, m.shape);
  }
  const rightSurface = q.right.slice(),
    leftSurface = q.left.slice();
  // Фактичні рукоятки установки; міномет натомість має дві бічні ручки.
  if (kind === 'lx80') {
    rightSurface[0] = -0.315;
    rightSurface[1] = -0.18;
    rightSurface[2] = 0.295;
    leftSurface[2] = -0.2;
  } else {
    rightSurface[2] = kind === 'lx10' ? 0.115 : 0.1;
    leftSurface[2] = kind === 'lx10' ? -0.11 : -0.095;
  }
  fpArm(
    [0.44, -0.69, -0.24],
    pt(...rightSurface),
    A,
    'heavyRight',
    true,
    P,
    emit,
    { contactNormal292: side, overlap292: 0.025 },
    1.14 + q.right[0] * sc
  );
  const left = pt(...leftSurface);
  if (load > 0.02) {
    left[0] -= 0.1 * rp.hand;
    left[1] -= 0.15 * rp.hand;
    left[2] -= 0.08 * rp.pull;
    if (rd > 0.22 && rd < 0.78) {
      const ammo = rocketMesh();
      for (const g of ammo) {
        const offset = [(g.x + g.w / 2) * 0.31, (g.y + g.h / 2) * 0.31, (g.z + g.d / 2) * 0.31].reduce(
          (p, v, i) => vadd(p, vmul(A[i], v)),
          left.slice()
        );
        emit(offset, A, [g.w * 0.31, g.h * 0.31, g.d * 0.31], g.c, g.shape);
      }
    }
  }
  fpArm(
    [-0.44, -0.69, -0.24],
    left,
    A,
    'heavyLeft',
    false,
    P,
    emit,
    load > 0.02 ? null : { contactNormal292: vmul(side, -1), overlap292: 0.025 },
    1.14 + q.left[0] * sc
  );
  if (typeof cfg !== 'undefined' && cfg.effects !== false) {
    if (typeof launcherMuzzleSmoke === 'function')
      launcherMuzzleSmoke(player, shot, kind, pt, A, shared, true, model);
  }
  upload(view);
  draw(view);
  return true;
}
function drawKnife() {
  if (slot !== 4 || !player || player.dead || throwAction) return false;
  if (knifeChoice === 'bx06') return drawShovel(true);
  viewTool();
  const age = performance.now() - knifeAt,
    sprint = toolSprintCarry(age,300),
    p = toolMotion.knife(age, knifeChoice),
    idle = toolMotion.knife(Infinity, knifeChoice),
    phase = firstPersonMotionState.phase || 0,
    sw = typeof weaponSwap === 'number' ? smoothEquipPose(weaponSwap) : 0;
  const yaw = p.yaw - .13 * sprint, pitch = p.pitch - .42 * sprint, roll = p.roll - .16 * sprint;
  const f = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)],
    side = [Math.cos(yaw), 0, Math.sin(yaw)],
    up = vnorm(vcross(side, f)),
    c = Math.cos(roll),
    s = Math.sin(roll);
  const A = [f, vadd(vmul(up, c), vmul(side, s)), vadd(vmul(side, c), vmul(up, -s))],
    sc = 0.34 * 1.15 * 1.07,
    model = gearModel(4),
    contacts = gripPoints('KNIFE', model, 'gear'),
    handle = model[0],
    grip =
      handle && handle.w > 0.2
        ? [handle.x + handle.w * 0.44, handle.y + handle.h * 0.5, handle.z + handle.d * 0.5]
        : contacts.right;
  const hand = [
    0.12 + p.x * 0.93 + motionViewmodelMotion.handX * 0.48 + Math.sin(phase) * 0.014 * firstPersonMotionState.walk + .035 * sprint,
    p.y -
      0.045 +
      motionViewmodelMotion.handY * 0.62 -
      sw * 0.18 +
      Math.sin(phase * 2) * 0.012 * firstPersonMotionState.walk - .06 * sprint,
    p.z - 0.12 + motionViewmodelMotion.handZ * 0.52 + .19 * sprint
  ];
  const origin = hand.map((v, i) => v - sc * grip.reduce((n, q, j) => n + q * A[j][i], 0));
  const pt = (x, y, z) => origin.map((v, i) => v + sc * (A[0][i] * x + A[1][i] * y + A[2][i] * z));
  const emit = toolViewEmitter(),
    P = firstPersonPalette(player, classDef.gun);
  for (const m of model)
    emit(pt(m.x + m.w / 2, m.y + m.h / 2, m.z + m.d / 2), A, [m.w * sc, m.h * sc, m.d * sc], m.c, m.shape);

  const strike = clamp((idle.x - p.x) * 1.6, -0.25, 1),
    left = [
      -0.55 - strike * 0.035 + motionViewmodelMotion.handX * 0.25 + .06 * sprint,
      -0.53 + strike * 0.055 + Math.sin(phase - 1) * 0.012 * firstPersonMotionState.walk - sw * 0.13 - .035 * sprint,
      -0.84 - strike * 0.045 + motionViewmodelMotion.handZ * 0.25 + .13 * sprint
    ];
  // Незайнята кисть не обертається разом із ножем.
  fpArm([-0.51, -0.84, -0.2], left, [[0,0,-1],[0,1,0],[1,0,0]], 'meleeFree', false, P, emit);
  fpArm([0.42, -0.77, -0.2], hand, A, 'blade', true, P, emit);
  upload(view);
  draw(view);
  return true;
}
function drawShovel(melee = false, actor = player, observedMotion = null) {
  // Відображає лопату як локального гравця, так і бійця в камері спостереження.
  if (!actor || actor.dead || (!observedMotion && (slot !== (melee ? 4 : 7) || throwAction))) return false;
  const movement = observedMotion
    ? { handX: 0, handY: -(observedMotion.land || 0) * 0.35, handZ: 0, sprint: observedMotion.sprint }
    : motionViewmodelMotion;
  viewTool();
  const age = performance.now() - (observedMotion ? ((melee ? actor.knifeSwing : actor.digSwing) ?? -Infinity) : knifeAt),
    sprint = toolSprintCarry(age,toolMotion.shovelDuration,movement),
    p = toolMotion.shovel(age),
    phase = (observedMotion?.phase ?? firstPersonMotionState.phase) || 0,
    bob = Math.sin(phase * 2) * 0.009 * (observedMotion?.blend ?? firstPersonMotionState.walk),
    sw = observedMotion ? 0 : typeof weaponSwap === 'number' ? smoothEquipPose(weaponSwap) : 0;
  const idle = toolMotion.shovel(Infinity),
    tilt = 0.23 + (p.tilt - idle.tilt) * 0.95 + .38 * sprint,
    A0 = vnorm([-0.26 + (p.lean - idle.lean) * 0.45 - .38 * sprint, Math.cos(tilt), -Math.sin(tilt)]),
    A2 = vnorm(vsub([1, 0, 0], vmul(A0, A0[0]))),
    A1 = vnorm(vcross(A2, A0)),
    A = [A0,A1,A2],
    scale = toolMotion.shovelScale * 1.15 * 1.07;
  const hand = [
    p.x + 0.025 + movement.handX * 0.55 + .035 * sprint,
    p.y - 0.11 + bob + movement.handY * 0.55 - sw * 0.25 - .07 * sprint,
    p.z + 0.40 + movement.handZ * 0.45 + .115 * sprint
  ];
  const model = gearModel(7);
  const q = shovelViewContacts(model);
  const origin = vsub(
    hand,
    q.right.reduce((sum, v, i) => vadd(sum, vmul(A[i], v * scale)), [0, 0, 0])
  );
  const pt = (x, y, z) => origin.map((v, i) => v + scale * (A[0][i] * x + A[1][i] * y + A[2][i] * z));
  const emit = toolViewEmitter(.65, !!observedMotion),
    P = firstPersonPalette(
      actor,
      observedMotion ? classes[visualLoadout(actor).primaryWeaponClass]?.gun : classDef.gun
    );
  for (const m of model)
    emit(
      pt(m.x + m.w / 2, m.y + m.h / 2, m.z + m.d / 2),
      A,
      [m.w * scale, m.h * scale, m.d * scale],
      m.c,
      m.shape
    );
  fpArm([0.56, -0.76, -0.24], pt(...q.right), A, 'shovel', true, P, emit);
  fpArm([-0.52, -0.76, -0.24], pt(...q.left), A, 'shovel', false, P, emit, {
    contactNormal292: vmul(A[2], -1),
    // Ліва рукавичка охоплює держак, а не лише торкається його кутом.
    // Глибина контакту прив'язана до товщини авторської деталі GLB.
    overlap292: q.leftDepth * scale * 1.65
  });
  upload(view);
  draw(view);
  return true;
}
function drawBlock() {
  if (slot !== 3 || !player || player.dead || throwAction) return false;
  viewTool();
  const phase = firstPersonMotionState.phase || 0,
    sw = typeof weaponSwap === 'number' ? smoothEquipPose(weaponSwap) : 0,
    handBasis = [
      [0, 0, -1],
      [0, 1, 0],
      [1, 0, 0]
    ];
  const emit = toolViewEmitter(),
    P = firstPersonPalette(player, classDef.gun);
  {
    const age = performance.now() - blockAt,
      sprint = toolSprintCarry(age,240),
      p = toolMotion.block(age),
      sc = 0.43,
      angle = p.tilt + motionViewmodelMotion.pitch * 0.23 + .18 * sprint,
      A = [
        [0, Math.sin(angle), -Math.cos(angle)],
        [0, Math.cos(angle), Math.sin(angle)],
        [1, 0, 0]
      ];
    const origin = [
      p.x + motionViewmodelMotion.handX * 0.34 + Math.sin(phase) * 0.005 * firstPersonMotionState.walk + .035 * sprint,
      p.y + motionViewmodelMotion.handY * 0.45 - sw * 0.21 - .065 * sprint,
      p.z + motionViewmodelMotion.handZ * 0.32 + .12 * sprint
    ];
    const pt = (x, y, z) => origin.map((v, i) => v + sc * (A[0][i] * x + A[1][i] * y + A[2][i] * z));
    for (const m of blockEquipmentMesh(selectedSupply(), player.team))
      emit(pt(m.x + m.w / 2, m.y + m.h / 2, m.z + m.d / 2), A, [m.w * sc, m.h * sc, m.d * sc], m.c, m.shape);
    fpArm([0.44, -0.69, -0.24], pt(-0.13, -0.33, 0.5), handBasis, 'block', true, P, emit, {
      contactNormal292: A[2],
      overlap292: 0.022
    });
    fpArm([-0.44, -0.69, -0.24], pt(-0.13, -0.33, -0.5), handBasis, 'block', false, P, emit, {
      contactNormal292: vmul(A[2], -1),
      overlap292: 0.022
    });
  }
  upload(view);
  draw(view);
  return true;
}

// Точки контакту читаються з позначених деталей авторської моделі.
function shovelViewContacts(model) {
  const point = (role) => {
    const part = model.find(p => p.viewGripRole === role);
    if (!part || !Array.isArray(part.viewGripAnchor) || part.viewGripAnchor.length !== 3 ||
        !part.viewGripAnchor.every(x => Number.isFinite(x) && x >= 0 && x <= 1))
      throw Error('Missing shovel hand contact: ' + role);
    return [part.x + part.w * part.viewGripAnchor[0],
      part.y + part.h * part.viewGripAnchor[1], part.z + part.d * part.viewGripAnchor[2]];
  };
  return { right: point('right'), left: point('left'), leftDepth: model.find(p => p.viewGripRole === 'left').d };
}
