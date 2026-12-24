// Ігрова анімація першої особи, звуки прицілювання та представлення персонажа після загибелі.

'use strict';

const firstPersonMotionState = {
  speed: 0,
  phase: 0,
  walk: 0,
  ads: 0,
  adsVelocity: 0,
  dx: 0,
  dz: -1,
  player: null,
  spawn: null
};

function advanceAdsMotion(m, engaged, dt) {
  const target = engaged ? 1 : 0,
    omega = engaged ? 20 : 23;
  const t = Math.max(0, Math.min(0.12, Number.isFinite(dt) ? dt : 0));
  const x = Number.isFinite(m.ads) ? m.ads : 0,
    v = Number.isFinite(m.adsVelocity) ? m.adsVelocity : 0;
  const delta = x - target,
    coefficient = v + omega * delta,
    decay = Math.exp(-omega * t);
  let next = target + (delta + coefficient * t) * decay,
    nextVelocity = (v - omega * coefficient * t) * decay;
  if (next < 0 || next > 1) {
    next = Math.max(0, Math.min(1, next));
    nextVelocity = 0;
  }
  if (Math.abs(next - target) < 0.0005 && Math.abs(nextVelocity) < 0.012) {
    next = target;
    nextVelocity = 0;
  }
  m.ads = next;
  m.adsVelocity = nextVelocity;
  return next;
}
const adsAudio = { owner: null, spawn: null, slot: 0, engaged: false };
function updateAdsAudio(a, actor, weapon, engaged, valid, gun, play) {
  if (valid && a.owner === actor && a.spawn === actor?.spawn && a.slot !== weapon) {
    Object.assign(a, { slot: weapon, engaged });
    return;
  }
  if (!valid || a.owner !== actor || a.spawn !== actor?.spawn || a.slot !== weapon) {
    Object.assign(a, {
      owner: valid ? actor : null,
      spawn: valid ? actor?.spawn : null,
      slot: valid ? weapon : 0,
      engaged: false
    });
    if (!valid) return;
  }
  if (a.engaged === engaged) return;
  a.engaged = engaged;
  play(engaged ? 'adsIn144' : 'adsOut144', engaged ? 0.43 : 0.3, gun);
}
const tickBeforePresentation = update;
update = function (dt) {
  let p = player,
    x = p?.x,
    z = p?.z,
    alive = p && !p.dead;
  tickBeforePresentation(dt);
  const visualDt = Number.isFinite(dt) ? Math.max(0, Math.min(.12, dt)) : 0;
  const adsValid = !!(
    player &&
    !player.dead &&
    state === 'play' &&
    !document.hidden &&
    document.pointerLockElement === canvas &&
    ((slot >= 1 && slot <= 2) || rocketOpticActive()) &&
    reload <= 0 &&
    !throwAction
  );
  updateAdsAudio(
    adsAudio,
    player,
    slot,
    adsValid && (!!aim || rocketAimIntent()),
    adsValid,
    slot === 2 ? ownedEquipmentState.side : rocketOpticActive() ? 'lx10' : classDef?.gun,
    sound
  );
  if (!player) return;
  if (!Number.isFinite(firstPersonMotionState.speed + firstPersonMotionState.walk + firstPersonMotionState.ads + firstPersonMotionState.phase + firstPersonMotionState.adsVelocity + firstPersonMotionState.dx + firstPersonMotionState.dz)) {
    Object.assign(firstPersonMotionState, {speed:0, walk:0, ads:0, phase:0, adsVelocity:0, dx:0, dz:-1});
  }
  if (firstPersonMotionState.player !== player || firstPersonMotionState.spawn !== player.spawn || !alive || player.dead) {
    Object.assign(firstPersonMotionState, {
      speed: 0,
      phase: 0,
      walk: 0,
      ads: 0,
      adsVelocity: 0,
      dx: 0,
      dz: -1,
      player,
      spawn: player.spawn
    });
    return;
  }
  const vx = player.x - x,
    vz = player.z - z,
    d = hypot(vx, vz);
  let speed = Number.isFinite(d) && Number.isFinite(dt) && dt > 0 ? d / Math.max(0.001, dt) : 0;
  // Стрибок мережевої позиції не є кроком і не прискорює анімацію.
  if (speed > 15) speed = 0;
  if (speed > 0.12 && d > 0.00001) {
    const c = Math.cos(player.yaw),
      s = Math.sin(player.yaw),
      k = 1 - Math.exp(-visualDt * 12);
    firstPersonMotionState.dx += ((vx * c + vz * s) / d - firstPersonMotionState.dx) * k;
    firstPersonMotionState.dz += ((-vx * s + vz * c) / d - firstPersonMotionState.dz) * k;
  }
  firstPersonMotionState.speed += (speed - firstPersonMotionState.speed) * (1 - Math.exp(-visualDt * 6));
  firstPersonMotionState.walk += (clamp(firstPersonMotionState.speed / 4, 0, 1) - firstPersonMotionState.walk) * (1 - Math.exp(-visualDt * 5));
  advanceAdsMotion(firstPersonMotionState, adsValid && (!!aim || rocketAimIntent()), visualDt);
  firstPersonMotionState.phase =
    ((Number.isFinite(firstPersonMotionState.phase) ? firstPersonMotionState.phase : 0) +
      visualDt * gaitCadence(firstPersonMotionState.speed, motionViewmodelMotion.sprint, player.crouchAmount || 0) * Math.PI * 2) %
    (Math.PI * 2);
};

const deadMesh = new WeakMap();

const previewBeforePresentation = renderPreview,
  previewFrameCache = new WeakMap();
renderPreview = function (c, model, yaw, pitch, zoom, offset, actor) {
  if (!c) return;
  let now = performance.now(),
    last = previewFrameCache.get(c);
  if (actor && c.id === 'operatorPreview' && last && now - last.at < 33 && Math.abs(yaw - last.yaw) < 0.015)
    return;
  previewFrameCache.set(c, { at: now, yaw });
  return previewBeforePresentation(c, model, yaw, pitch, zoom, offset, actor);
};

const deathImpulse = new WeakMap(),
  createBodyBeforePresentation = createBody;
registerDamageLayer(
  'character-presentation',
  (hurtBeforePresentation) =>
    function (e, d, a) {
      let alive = e && !e.dead,
        px = e?.x,
        pz = e?.z;
      hurtBeforePresentation(e, d, a);
      if (alive && e.dead && a && a !== e) {
        let dx = px - a.x,
          dz = pz - a.z,
          l = hypot(dx, dz);
        if (l > 0.01) deathImpulse.set(e, [dx / l, dz / l]);
      }
    }
);
createBody = function (b) {
  let body = createBodyBeforePresentation(b),
    direction = deathImpulse.get(b.sourceMeshRuntime || b);
  if (direction) {
    let [x, z] = direction;
    for (let i = 0; i < body.points.length; i++) {
      let q = body.points[i],
        weight = i === 2 ? 1.15 : i === 0 ? 0.68 : 0.83;
      q.old[0] = q.p[0] - x * 0.032 * weight;
      q.old[2] = q.p[2] - z * 0.032 * weight;
      q.old[1] = q.p[1] - (i === 2 ? 0.006 : 0);
    }
  }
  return body;
};
