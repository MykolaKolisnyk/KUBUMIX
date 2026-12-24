// Невразливість після появи, захисний щит і завершення захисту під час атаки.

'use strict';

const shieldNow = () => matchElapsed * 1000;
function grantShield(a) {
  if (a && (a === player || !a.zombie)) a.safeUntil = shieldNow() + 3000;
}
function shieldLeft(a) {
  return a
    ? netActive
      ? Math.max(0, a.spawnShieldSeconds || 0)
      : Math.max(0, ((a.safeUntil || 0) - shieldNow()) / 1000)
    : 0;
}

const shieldMesh = mesh();
shieldMesh.opacity = 0.92;
shieldMesh.transient = true;
let shieldRanges = [],
  shieldEye = null;
function beginShieldFrame(eye) {
  shieldRanges.length = 0;
  shieldEye = eye;
}
function captureShieldActor(a, data, start, end) {
  if (shieldEye && end > start && shieldLeft(a) > 0 && !a.dead && !a.awaitingDeployment)
    shieldRanges.push({ a, data, start, end });
}
function buildShield(eye) {
  shieldMesh.data.length = 0;
  for (const { a, data: d, start, end } of shieldRanges) {
    const centerY = a.y + 0.86 - 0.2 * clamp(a.crouchAmount || 0, 0, 1),
      c = teams[a.team]?.col || [0.2, 0.55, 1],
      tint = c.map((v) => 0.15 + 0.85 * v);

    if (
      typeof crowdPerformanceState !== 'undefined' &&
      crowdPerformanceState.heavy &&
      perfPerformance.level >= 2 &&
      !crowdPerformanceState.full.has(a)
    ) {
      emitWorldProp(shieldMesh, [a.x, a.y + .0475, a.z], [1, 1, 1], tint, "worldShieldRing93");
      // Переходить до наступної ітерації.
      continue;
    }

    for (let i = start; i + 26 < end; i += 27) {
      const facing =
        (eye[0] - d[i]) * d[i + 3] + (eye[1] - d[i + 1]) * d[i + 4] + (eye[2] - d[i + 2]) * d[i + 5];
      if (facing >= 0) continue;
      for (let j = i; j < i + 27; j += 9) {
        const x = d[j] - a.x,
          y = d[j + 1] - centerY,
          z = d[j + 2] - a.z;
        shieldMesh.data.push(
          a.x + x * 1.035,
          centerY + y * 1.025,
          a.z + z * 1.035,
          d[j + 3],
          d[j + 4],
          d[j + 5],
          ...tint
        );
      }
    }
  }
  if (shieldMesh.data.length) upload(shieldMesh);
  else shieldMesh.count = 0;
  shieldRanges.length = 0;
  shieldEye = null;
}
function drawShield() {
  if (!shieldMesh.count) return;
  setGameFlat(1);
  setGameTransparency(true);
  try {
    draw(shieldMesh);
  } finally {
    setGameTransparency(false);
    setGameFlat(0);
  }
}

const protectStart = start;
start = function () {
  const r = protectStart();
  if (!netActive) {
    grantShield(player);
    for (const b of bots) grantShield(b);
  }
  return r;
};
const protectRespawn = respawn;
respawn = function () {
  const r = protectRespawn();
  if (!netActive) grantShield(player);
  return r;
};
registerDamageLayer(
  'physical-gameplay',
  (protectHurt) =>
    function (e, d, a) {
      if (!netActive && d > 0) {
        if (a && a !== e) a.safeUntil = 0;
        if (shieldLeft(e) > 0 && hitContext?.gun !== 'FALL') return;
      }
      return protectHurt(e, d, a);
    }
);
const protectFire = fire;
fire = function () {
  if (
    !netActive &&
    player &&
    !player.dead &&
    cool <= 0 &&
    reload <= 0 &&
    ((slot <= 2 && mag[slot - 1] > 0) || slot === 4 || slot === 7 || (slot === 8 && selectedSpecialAmmo))
  )
    player.safeUntil = 0;
  return protectFire();
};
const protectThrow = releaseHold;
releaseHold = function (quick) {
  if (!netActive && holdEquipmentPreviews && holdEquipmentPreviews.quick === quick && player)
    player.safeUntil = 0;
  return protectThrow(quick);
};
