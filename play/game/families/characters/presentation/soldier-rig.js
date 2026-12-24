// Скелет, пози та анімація моделей бійців.

'use strict';

// Скелет оператора та пози спорядження.

// Шість сіток оператора надає game/object-types/characters/shared/body-parts.glb.
rigPose = combatPose;
const characterGripPoses = weaponGripStage('soldier');
armsArmRig = function (p, type) {
  let A = rigAxes(vsub(p[1], p[0]), vsub(p[6], p[3])),
    f = vmul(A[2], -1),
    s = A[0],
    u = A[1],
    scale = 0.29,
    g = characterGripPoses[type] || characterGripPoses.KX12,
    origin = vadd(p[1], vadd(vmul(s, 0.145), vadd(vmul(f, 0.235), vmul(u, -0.075))));
  let anchor = (x, y, z) =>
    vadd(origin, vadd(vmul(f, x * scale), vadd(vmul(u, y * scale), vmul(s, z * scale))));
  for (let [a, b, c, target, side] of [
    [3, 4, 5, anchor(g[1], -0.13, -0.12), -1],
    [6, 7, 8, anchor(g[0], -0.3, 0.025), 1]
  ]) {
    let d = vsub(target, p[a]),
      l = Math.hypot(...d),
      dir = vnorm(d),
      L = actorArmUpper,
      M = actorArmLower,
      reach = clamp(l, 0.05, L + M - 0.002),
      along = (L * L - M * M + reach * reach) / (2 * reach),
      pole = vadd(vmul(u, -1), vmul(s, side * 0.48));
    pole = vnorm(vsub(pole, vmul(dir, vdot(pole, dir))));
    p[c] = vadd(p[a], vmul(dir, reach));
    p[b] = vadd(p[a], vadd(vmul(dir, along), vmul(pole, Math.sqrt(Math.max(0, L * L - along * along)))));
  }
  return { origin, G: [f, u, s], scale };
};

// Воксельна геометрія солдатів.

let poseContext = 0;
rigPose = function (phase = 0, move = 0, preview = false, zombie = false, crouch = poseContext, gait = null) {
  return combatPose(phase, move, preview, zombie, crouch, gait);
};
rigPalette = function (n, team, zombie) {
  let o = outfits[n % outfits.length] || outfits[0],
    t = team == null ? [0.17, 0.37, 0.67] : teams[team]?.col || teams[0].col;
  return {
    n,
    skinVariant: !zombie && n >= 9 && n < outfits.length ? n : 0,
    cloth: zombie ? [0.28, 0.46, 0.22] : rigMix(o.c, t, 0.83),
    team: t,
    helmet: o.helmet,
    vest: [0.15, 0.17, 0.17],
    dark: [0.075, 0.09, 0.105],
    skin: zombie ? [0.52, 0.67, 0.32] : [0.94, 0.77, 0.48],
    hair: [0.055, 0.052, 0.052],
    zombie
  };
};

const renderActor = soldier;
soldier = function (b) {
  let before = poseContext;
  poseContext = b.crouchAmount || 0;
  try {
    return renderActor(b);
  } finally {
    poseContext = before;
  }
};
const createBodyVoxelSoldiers = createBody;
createBody = function (b) {
  let before = poseContext;
  poseContext = b.crouchAmount || 0;
  try {
    return createBodyVoxelSoldiers(b);
  } finally {
    poseContext = before;
  }
};

const setVoxelSoldiers = set;
set = function (x, y, z, t) {
  let changed = get(x, y, z) !== t;
  let r = setVoxelSoldiers(x, y, z, t);
  if (changed && bodies.length && state !== 'menu') {
    for (let b of bodies) {
      if (!b.sleeping) continue;
      let p = b.points[0].p;
      if (Math.abs(p[0] - x - 0.5) > 2.5 || Math.abs(p[2] - z - 0.5) > 2.5 || Math.abs(p[1] - y - 0.5) > 2.5)
        continue;
      b.sleeping = false;
      b.sleep = 0;
      deadMesh.delete(b);
    }
  }
  return r;
};

function drawBodies() {
  let v = battleViewProjection;
  for (let b of bodies) {
    if (b.fragmentCombatModels || (b === ownBody && player?.dead)) continue;
    let [x, y, z] = b.points[0].p;
    if (v) {
      let X = v[0] * x + v[4] * y + v[8] * z + v[12],
        Y = v[1] * x + v[5] * y + v[9] * z + v[13],
        D = v[3] * x + v[7] * y + v[11] * z + v[15],
        r = (i) => 2 * (Math.abs(v[i]) + Math.abs(v[i + 4]) + Math.abs(v[i + 8]));
      if (D + r(3) < 0.06 || D - r(3) > 135 || Math.abs(X) > D + r(3) + r(0) || Math.abs(Y) > D + r(3) + r(1))
        continue;
    }
    let data = b.sleeping ? deadMesh.get(b) : null;
    if (!data) {
      const mesh = startMaterialCapture([]);
      const pose = b.detachedCombatModels ? b.points.map((q) => q.p) : null;
      bodyRig(b, (p, A, size, col, shape) => {
        if (!pose || !b.detachedCombatModels.has(bodyGroup(pose, p, shape)))
          emitMeshPrimitives(mesh, p, A, size, col, shape);
      });
      data = finishMaterialCapture(mesh);
      if (b.sleeping) deadMesh.set(b, data);
    }
    // Готовий типізований меш передаємо потоком, без покомпонентного JS-копіювання.
    if (!queueDynamicPose(data, 0, 0, 0)) appendMaterialMesh(dynamic.data, data);
  }
}
