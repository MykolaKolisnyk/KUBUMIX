// Спорядження в руках персонажа та рендеринг моделі.
'use strict';

const heldEquipmentVisualState = { drops: [], created: 0, near: 0, far: 0 };
// Визначає слот для відображення; під час спеціальної дії він тимчасово може відрізнятися від вибраного
// слота.
function displaySlot(a) {
  const rawSlot = a.renderSlot147 ?? a.slot ?? 1,
    slot = rawSlot === 5 ? 1 : rawSlot,
    shot = a.heavyShot71,
    mine = a.minePlace149;
  if (!a.dead && mine && mine.life === a.spawn && performance.now() - mine.at < (mine.prep ? 360 : 180))
    return 8;
  if (
    slot === 1 &&
    !a.dead &&
    shot &&
    shot.life === a.spawn &&
    performance.now() - shot.at < toolMotion.heavy(0, shot.kind).duration
  )
    return 8;
  return slot;
}
// Відбирає спорядження поточного життя персонажа, не використовуючи застарілий мережевий знімок після
// відродження.
function visualLoadout(a) {
  // Мережевий знімок спорядження придатний лише для відомого поточного життя.
  // Короткі дані про вбивцю можуть не містити ані spawn, ані renderLoadout86.
  const snapshot = a.renderLoadout86;
  const raw = netActive && snapshot && a.spawn != null && snapshot.spawn === a.spawn ? snapshot : a;
  const primary =
    [raw.primaryWeaponClass, raw.cls, raw.role, a.cls, a.role].find((k) => Object.hasOwn(classes, k)) || 'kx12';
  return {
    ...raw,
    primaryWeaponClass: primary,
    side110: Object.hasOwn(sideCatalog, raw.side110) ? raw.side110 : 'px05',
    knife123: Object.hasOwn(knifeNames, raw.knife123) ? raw.knife123 : 'bx06'
  };
}
function equipmentEquipmentRuntime(a, slotOverride = null) {
  let own = a === player || a?.own || (a?.id && a.id === myId),
    v = own ? a : visualLoadout(a);
  let rawSlot =
      slotOverride ??
      (own ? slot : !netActive && !a.zombie && performance.now() < (a.digUntil || 0) ? 7 : displaySlot(a)),
    s = rawSlot === 5 ? 1 : rawSlot,
    k = own ? equipped : v.primaryWeaponClass,
    gun = classes[k]?.gun || 'KX12',
    side = own ? ownedEquipmentState.side : v.side110,
    finish = own ? (s === 2 ? sideFinishSelection : primaryFinishSelection) : v[s === 2 ? 'sideFinish110' : 'finish110'] || 0;
  if (
    slotOverride === null &&
    !own &&
    !a.dead &&
    performance.now() - (a.throwAt ?? -1e9) < 640 &&
    !isMine(a.throwKind) &&
    !isLauncher(a.throwKind)
  ) {
    let age = performance.now() - a.throwAt;
    return {
      mesh: age < 310 ? grenadeModel(a.throwKind || a.grenadeKind147) : [],
      kind: 'gear',
      type: 'THROW149',
      scale: 0.3,
      throwAge: age
    };
  }
  if (s === 2) {
    return combatFirearm('PISTOL', side, finish, own ? sideOpticSelection : v.sideOptic116);
  }
  if (s === 8) {
    const mine = a.minePlace149;
    if (
      !own &&
      slotOverride === null &&
      mine &&
      mine.life === a.spawn &&
      performance.now() - mine.at < (mine.prep ? 360 : 180)
    )
      return {
        variant: mine.kind,
        mesh: mine.prep && performance.now() - mine.at < 180 ? specialMesh(mine.kind) : [],
        kind: 'gear',
        type: 'SPECIAL',
        scale: MINE_MODEL_SCALE,
        mineAge: mine.prep ? mineAnimationAge(mine) : 310 + ((performance.now() - mine.at) * 340) / 180
      };
  }
  if (s === 8)
    return {
      variant: own ? selectedSpecialKind : v.specialKind147,
      mesh: specialMesh(own ? selectedSpecialKind : v.specialKind147),
      kind: 'gear',
      type: 'SPECIAL',
      scale: isLauncher(own ? selectedSpecialKind : v.specialKind147)
        ? (own ? selectedSpecialKind : v.specialKind147) === 'lx80'
          ? 0.49
          : 0.52
        : isMine(own ? selectedSpecialKind : v.specialKind147)
          ? MINE_MODEL_SCALE
          : 0.3
    };
  // Блок залишається в руках навіть за порожнього запасу: це тільки модель.
  if (s >= 3)
    return {
      variant:
        s === 4
          ? own
            ? knifeChoice
            : v.knife123
          : s === 6
            ? own
              ? selectedGrenadeKind
              : v.grenadeKind147
            : null,
      mesh:
        s === 3
          ? own && typeof blockEquipmentMesh === 'function'
            ? blockEquipmentMesh(selectedSupply(), a.team)
            : typeof blockEquipmentMesh === 'function'
              ? blockEquipmentMesh(a.supplyVisual501, a.team)
              : buildBlockModel(a.team)
          : s === 4
            ? knifeMesh(own ? knifeChoice : v.knife123)
            : s === 6
              ? grenadeModel(own ? selectedGrenadeKind : v.grenadeKind147)
              : gearModel(7),
      kind: 'gear',
      type: s === 3 ? 'BLOCKS' : s === 4 ? 'KNIFE' : s === 7 ? 'SHOVEL' : 'GEAR',
      scale:
        s === 3
          ? 0.43
          : s === 7 || (s === 4 && (own ? knifeChoice : v.knife123) === 'bx06')
            ? toolMotion.shovelWorldScale
            : 0.3
    };
  return combatFirearm(gun, side, finish, own ? primaryOpticSelection : v.optic116);
}

function leanTeamDeployment(p, actor) {
  const motion = actor && typeof anim !== 'undefined' ? anim.get(actor) : null;
  const aim = clamp(motion?.pitch ?? actor?.pitch ?? 0, -1.48, 1.48),
    pivot = p[0];
  const A = rigAxes(vsub(p[1], pivot), vsub(p[6], p[3])),
    side = A[0];
  const rot = (v, ang, axis = side) =>
    vadd(
      vadd(vmul(v, Math.cos(ang)), vmul(vcross(axis, v), Math.sin(ang))),
      vmul(axis, vdot(axis, v) * (1 - Math.cos(ang)))
    );
  const torso = clamp(aim * 0.16, -0.22, 0.22);
  const baseSeat = vsub(p[2], [0, 0.245, 0]);
  p.rigBodyTopHeight = clamp(vdot(vsub(baseSeat, pivot), A[1]) + 0.04, 0.36, 0.72);
  p.rigBodyExtraLength = clamp((Math.hypot(...vsub(p[2], pivot)) - 0.65) * 0.8, 0, 0.148);
  for (let i = 1; i <= 8; i++) p[i] = vadd(pivot, rot(vsub(p[i], pivot), torso));
  const yaw = motion?.yaw ?? actor?.yaw;
  const right = Number.isFinite(yaw) ? [Math.cos(yaw), 0, Math.sin(yaw)] : side;
  const neutral = rigAxes([0, 1, 0], right);
  const seat = vadd(pivot, rot(vsub(baseSeat, pivot), torso));
  const headPitch = clamp(aim * 0.42, -0.47, 0.58),
    H = neutral.map((v) => rot(v, headPitch, neutral[0]));
  const lift = 0,
    neck = vadd(seat, vmul(neutral[1], lift));
  p[2] = vadd(neck, vmul(H[1], 0.245));
  p.headAxes89 = H;
  p.headSeat89 = seat;
  p.headNeck89 = neck;

  return aim;
}
function gripEquipmentRuntime(p, info, pitch = 0) {
  let A = rigAxes(vsub(p[1], p[0]), vsub(p[6], p[3])),
    s = A[0],
    u = A[1],
    f = vmul(A[2], -1),
    a = clamp(pitch, -0.65, 0.65),
    G = [
      vadd(vmul(f, Math.cos(a)), vmul(u, Math.sin(a))),
      vadd(vmul(u, Math.cos(a)), vmul(f, -Math.sin(a))),
      s
    ],
    scale = info.scale;
  let origin = vadd(
    p[1],
    vadd(
      vmul(s, info.kind === 'side' ? 0.025 : 0.14),
      vadd(vmul(f, info.kind === 'side' ? 0.48 : 0.31), vmul(u, -0.055))
    )
  );
  let g = grips[info.type] || [-0.43, 0.35];
  let anchors =
    info.kind === 'primary'
      ? [
          [g[1], -0.15, -0.065],
          [g[0], -0.29, 0.025]
        ]
      : info.kind === 'side'
        ? [
            [-0.3, -0.3, -0.15],
            [-0.39, -0.33, 0.095]
          ]
        : [
            [0.18, -0.22, -0.18],
            [-0.3, -0.2, 0.1]
          ];
  for (let [i, j, k, idx, sign] of [
    [3, 4, 5, 0, -1],
    [6, 7, 8, 1, 1]
  ]) {
    let q = anchors[idx],
      target = origin.slice();
    for (let l = 0; l < 3; l++) target = vadd(target, vmul(G[l], q[l] * scale));
    let d = vsub(target, p[i]),
      len = Math.hypot(...d),
      dir = vnorm(d),
      L = actorArmUpper,
      M = actorArmLower,
      r = clamp(len, 0.05, L + M - 0.002),
      along = (L * L - M * M + r * r) / (2 * r),
      pole = vadd(vmul(u, -1), vmul(s, sign * 0.5));
    pole = vnorm(vsub(pole, vmul(dir, vdot(pole, dir))));
    p[k] = vadd(p[i], vmul(dir, r));
    p[j] = vadd(p[i], vadd(vmul(dir, along), vmul(pole, Math.sqrt(Math.max(0, L * L - along * along)))));
  }
  return { origin, G, scale };
}
const lowMesh = new WeakMap();
function equipmentRenderMesh(mesh) {
  let filtered = lowMesh.get(mesh);
  if (!filtered) {
    filtered = mesh
      .filter(
        (g) =>
          g.muzzle243 ||
          g.launcherMuzzle393 ||
          g.launcherRear393 ||
          g.contactRole203 ||
          g.contactRole204 ||
          g.motionPart === 'charge' ||
          (Math.min(g.w, g.h, g.d) >= 0.042 && g.w * g.h * g.d >= 0.0015)
      )
      .map((g) => ({
        ...g,
        shape: g.coarse204 || (g.shape?.startsWith('voxelArt_') ? 'blockChamferedMesh' : g.shape)
      }));
    if (!filtered.length) filtered = mesh.map((g) => ({ ...g, shape: g.coarse204 || 'blockChamferedMesh' }));
    if (typeof stabilizeWeaponMesh === 'function') filtered = stabilizeWeaponMesh(filtered);
    lowMesh.set(mesh, filtered);
  }
  return filtered;
}
function meshEquipmentRuntime(info, grip, emit, low = false, prepared = null) {
  const { origin, G, scale } = grip;
  let mesh = prepared || (low ? equipmentRenderMesh(info.mesh) : info.mesh);
  const muzzlePart = ['primary', 'side'].includes(info.kind) ? findMuzzleMeshPart(mesh) : null;
  let muzzlePose = null;
  for (const g of mesh) {
    let x = (g.x + g.w / 2) * scale,
      y = (g.y + g.h / 2) * scale,
      z = (g.z + g.d / 2) * scale,
      axes = reloadPartAxes(G, g.motionRotation84);
    if (g.drum70 && grip.magazineDrumRotation) {
      const co = Math.cos(grip.magazineDrumRotation),
        si = Math.sin(grip.magazineDrumRotation),
        yy = y * co - z * si;
      z = y * si + z * co;
      y = yy;
      axes = [G[0], vadd(vmul(G[1], co), vmul(G[2], si)), vadd(vmul(G[2], co), vmul(G[1], -si))];
    }
    const p = [
      origin[0] + G[0][0] * x + G[1][0] * y + G[2][0] * z,
      origin[1] + G[0][1] * x + G[1][1] * y + G[2][1] * z,
      origin[2] + G[0][2] * x + G[1][2] * y + G[2][2] * z
    ];
    emit(
      p,
      axes,
      [g.w * scale, g.h * scale, g.d * scale],
      g.c,
      low && info.type !== 'BLOCKS' ? (g.shape?.split('|item/')[0] === 'grip' || g.shape?.split('|item/')[0] === 'mag' ? 'bevel' : g.shape) : g.shape
    );
    if (g === muzzlePart) muzzlePose = getMuzzleMeshPose(g, p, axes, scale);
  }
  if (muzzlePose && !actorShadowOnly) worldMuzzle(info, muzzlePose);
  const actor = actorEquipment,
    shot = actor?.heavyShot71;
  if (
    !actorShadowOnly &&
    typeof cfg !== 'undefined' &&
    cfg.effects !== false &&
    info.type === 'SPECIAL' &&
    isLauncher(info.variant) &&
    shot &&
    actor &&
    shot.life === actor.spawn &&
    shot.kind === info.variant &&
    !actor.dead
  ) {
    const age = performance.now() - shot.at,
      pt = (x, y, z) => origin.map((v, i) => v + scale * (x * G[0][i] + y * G[1][i] + z * G[2][i]));
    if (typeof launcherMuzzleSmoke === 'function')
      launcherMuzzleSmoke(actor, shot, info.variant, pt, G, [0, 0, 0], false, mesh);
  }
}

function drawEquippedVoxelBody(
  p,
  P,
  emit,
  armed = false,
  preview = false,
  type = 'KX12',
  color = [0.25, 0.28, 0.3],
  detail = true
) {
  if (!armed || P.zombie) return drawVoxelBody(p, P, emit, false, preview, type, color, detail);
  let a = actorEquipment,
    info =
      a && !preview
        ? equipmentEquipmentRuntime(a)
        : {
            mesh: gunModel(type, color),
            kind: 'primary',
            type,
            scale: getWeaponModelScale(type, gunModel(type, color))
          };
  let relative = a && !preview ? leanTeamDeployment(p, a) : 0;
  if (info.type === 'SHOVEL' && a?.digSwing)
    relative += 0.65 * Math.sin(Math.PI * clamp((performance.now() - a.digSwing) / toolMotion.shovelDuration, 0, 1));
  if (info.type === 'BLOCKS' && a?.blockSwing30)
    relative += 0.9 * Math.sin(Math.PI * clamp((performance.now() - a.blockSwing30) / 240, 0, 1));
  let g = gripEquipmentRuntime(p, info, relative);
  drawVoxelBody(p, P, emit, false, preview, type, color, detail);
  meshEquipmentRuntime(info, g, emit, !detail || compactActorGeometry);
}
