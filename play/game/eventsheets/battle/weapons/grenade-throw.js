// Кидання гранат і рух снаряда.

'use strict';

const THROW_READY_MS = 110,
  THROW_RELEASE_MS = 310,
  THROW_END_MS = 640;
let throwAction = null;

const throwFrames = [
  [0, [0.3, -0.4, -0.66], [-0.25, -0.5, -0.62]],
  [70, [0.27, -0.32, -0.65], [0.09, -0.3, -0.65]],
  [THROW_READY_MS, [0.3, -0.3, -0.64], [-0.23, -0.43, -0.6]],
  [220, [0.36, -0.24, -0.68], [-0.29, -0.56, -0.59]],
  [THROW_RELEASE_MS, [0.2, -0.23, -0.78], [-0.31, -0.57, -0.56]],
  [405, [0.22, -0.37, -0.79], [-0.33, -0.64, -0.57]],
  [THROW_END_MS, [0.41, -0.77, -0.57], [-0.36, -0.77, -0.57]]
];
function throwTangent(i, hand, axis) {
  if (i === 0 || i === throwFrames.length - 1 || throwFrames[i][0] === THROW_READY_MS) return 0;
  const a = throwFrames[i - 1],
    b = throwFrames[i],
    c = throwFrames[i + 1],
    left = (b[hand][axis] - a[hand][axis]) / (b[0] - a[0]),
    right = (c[hand][axis] - b[hand][axis]) / (c[0] - b[0]);
  return left * right > 0 ? (2 * left * right) / (left + right) : 0;
}
function throwPose(t) {
  t = Math.max(0, Math.min(THROW_END_MS, t));
  let i = 1;
  while (i < throwFrames.length - 1 && t > throwFrames[i][0]) i++;
  const a = throwFrames[i - 1],
    b = throwFrames[i],
    span = b[0] - a[0],
    u = (t - a[0]) / span,
    u2 = u * u,
    u3 = u2 * u;
  const hand = (h) =>
    a[h].map(
      (v, j) =>
        (2 * u3 - 3 * u2 + 1) * v +
        (u3 - 2 * u2 + u) * span * throwTangent(i - 1, h, j) +
        (-2 * u3 + 3 * u2) * b[h][j] +
        (u3 - u2) * span * throwTangent(i, h, j)
    );
  return { right: hand(1), left: hand(2) };
}
const releaseGrenade = throwGrenade;
function tickThrow(now) {
  const a = throwAction;
  if (!a) return;
  if (
    state !== 'play' ||
    player !== a.owner ||
    player.dead ||
    player.zombie ||
    player.spawn !== a.spawn ||
    document.hidden ||
    document.pointerLockElement !== canvas
  ) {
    throwAction = null;
    return;
  }
  if (a.payment === 'denied') {
    throwAction = null;
    return;
  }

  const speed = a.quickTap126 ? 1.28 : 1.15,
    recover = 1.3;
  const dt = Math.max(0, Math.min(100, now - (a.animationTick128 ?? a.at)));
  a.animationTick128 = now;
  let t = a.poseTime || 0;
  if (!a.holdReleased) {
    a.poseTime = Math.min(THROW_READY_MS, t + dt * 1.35);
    if (a.poseTime >= 70 && !a.pinPlayed136) {
      a.pinPlayed136 = true;
      sound('grenadePin124', 0.62);
    }
    return;
  }
  if (a.released) t = THROW_RELEASE_MS + (now - a.actualRelease126) * recover;
  else t = Math.min(THROW_RELEASE_MS, t + dt * speed);
  t = a.poseTime = Math.min(THROW_END_MS, t);
  if (t >= 70 && !a.pinPlayed136) {
    a.pinPlayed136 = true;
    sound('grenadePin124', 0.62);
  }

  if (t >= 220 && !a.swingPlayed138) {
    a.swingPlayed138 = true;
    sound('grenadeThrow124', 0.85);
  }
  if (t >= 220 && !a.prepared && a.payment === 'paid') {
    a.prepared = true;
    if (netActive) send({ ...inputPacket(false), throwPrep149: true, throwAge258: 220 });
  }
  if (t >= THROW_RELEASE_MS && !a.released && (a.payment === 'paid' || a.payment === 'pending')) {
    a.released = releaseGrenade(a);
    if (!a.released) {
      throwAction = null;
      return;
    }
    a.actualRelease126 = now;
    a.poseTime = THROW_RELEASE_MS;
    if (!a.swingPlayed138) {
      a.swingPlayed138 = true;
      sound('grenadeThrow124', 0.85);
    }
  }

  if (t >= THROW_END_MS) {
    throwAction = null;
    if (slot === 6 && !ownedEquipmentState.grenades) equip(1);
    startWeaponSwap(true);
  }
}
const throwFrame = frame;
frame = function (now) {
  tickThrow(performance.now());
  return throwFrame(now);
};
const throwUpdate = update;
update = function (dt) {
  let r = throwUpdate(dt);
  if (throwAction) aim = false;
  return r;
};
const throwInput = inputPacket;
inputPacket = function (idle = false) {
  const m = throwInput(idle);
  if (slot === 6 || slot === 8 || throwAction) {
    m.fire = false;
    m.tap = false;
    m.alt = false;
    m.reload = false;
  }
  return m;
};
const throwFire = fire;
fire = function () {
  if (slot === 6 || throwAction) return;
  return throwFire();
};
document.addEventListener(
  'mousedown',
  (e) => {
    if (e.button === 0 && slot === 6 && isCombatInputFocused()) {
      throwGrenade();
    }
  },
  true
);
function drawThrow(actor = player, observedAction = null) {
  const action = observedAction || throwAction;
  if (!action || !actor || actor.dead) return false;
  const t = action.poseTime ?? 0,
    p = throwPose(t),
    P = firstPersonPalette(
      actor,
      observedAction ? classes[visualLoadout(actor).primaryWeaponClass]?.gun : classDef.gun
    );
  beginGameView(.08);
  const shift = observedAction ? [0, 0, 0] : heldTurnOffset(.35);
  const emit = (center, axes, size, col, shape) =>
    emitMeshPrimitives(view.data, vadd(center, shift), axes, size, col, shape);
  const throwArm = (side, palm) =>
    continuousVoxelArm(
      [side * 0.43, -0.69, -0.53],
      null,
      palm,
      [1, 0, 0],
      firstPersonArmFit(palm, 0.045, 0.83).width,
      P.cloth,
      voxelHandColor(P),
      emit,
      false,
      firstPersonArmFit(palm, 0.045, 0.83),
      P.skinVariant
    );
  throwArm(1, p.right);
  throwArm(-1, p.left);
  if (!action.released) {
    const k = Math.min(1, t / 220),
      angle = -0.3 + k * k * (3 - 2 * k) * 0.9,
      c = Math.cos(angle),
      s = Math.sin(angle),
      A = [
        [1, 0, 0],
        [0, c, s],
        [0, -s, c]
      ],
      scale = 0.3565 * 1.07,
      base = vadd(p.right, [0, 0.082, -0.018]);
    const model = grenadeModel(action.kind ?? selectedGrenadeKind);
    for (let m of model) {
      if (t >= 90 && m.pinEquipmentMeshes) continue;
      let v = [m.x + m.w / 2, m.y + m.h / 2, m.z + m.d / 2],
        center = base.map((b, i) => b + scale * (A[0][i] * v[0] + A[1][i] * v[1] + A[2][i] * v[2]));
      emit(center, A, [m.w * scale, m.h * scale, m.d * scale], m.c, m.shape);
    }
    if (t >= 90 && t < 220) {
      // Декоративна деталь з тієї ж GLB-моделі переходить до лівої кисті.
      const parts = model.filter(m => m.pinEquipmentMeshes);
      if (parts.length) {
        const origin = ['x','y','z'].map((axis,i) => (
          Math.min(...parts.map(m => m[axis])) +
          Math.max(...parts.map(m => m[axis] + m[['w','h','d'][i]]))
        ) * .5);
        const hand = vadd(p.left, [0, .06, -.025]);
        for (const m of parts) {
          const local = [m.x+m.w*.5-origin[0],m.y+m.h*.5-origin[1],m.z+m.d*.5-origin[2]];
          const center=hand.map((b,i)=>b+scale*local.reduce((sum,x,j)=>sum+x*A[j][i],0));
          emit(center,A,[m.w*scale,m.h*scale,m.d*scale],m.c,m.shape);
        }
      }
    }
  }
  upload(view);
  draw(view);
  return true;
}
