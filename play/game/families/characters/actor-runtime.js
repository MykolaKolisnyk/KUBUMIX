// Згладжує рух персонажів між кадрами: положення, напрямок, фазу ходьби, прицілювання й присідання.
// Візуальний стан відділений від бойових координат.

'use strict';

const anim = new WeakMap();
function actorGround(b, m, now, simplified) {
  const c = b.crouchAmount || 0,
    k = m.groundCheck147;
  if (
    k &&
    m.ground &&
    now - k.at < (simplified ? 100 : 65) &&
    k.rev === terrainRevision &&
    Math.abs(b.y - k.y) < 0.025 &&
    Math.abs(b.x - k.x) + Math.abs(b.z - k.z) < 0.08 &&
    Math.abs(c - k.c) < 0.05
  )
    return true;
  const remote = netActive && b !== player,
    ground = remote
      ? collides(b.x, b.y - 0.2, b.z, 0.25, 0.32)
      : collides(b.x, b.y - 0.09, b.z, 0.29, 1.72 - 0.45 * c);
  m.groundCheck147 = { at: now, x: b.x, y: b.y, z: b.z, c, rev: terrainRevision };
  return ground;
}
// Фаза кроку просувається неперервно. Аудіоконтакт підлаштовує
// швидкість фази, а не телепортує ноги до нового кадру.
function advanceActorGaitPhase(phase, hz, dt, contact, now, spawn, groundSince) {
  const turn = Math.PI * 2,
    step = Math.max(0, hz) * turn * dt;
  let next = phase + step;
  const age = contact ? now - contact.at : Infinity;
  if (step > 0 && contact && contact.spawn === spawn && Number.isFinite(contact.phase) &&
      age >= 0 && age < 150 && contact.at >= groundSince) {
    const target = contact.phase + age * 0.001 * hz * turn,
      error = Math.atan2(Math.sin(target - next), Math.cos(target - next));
    // Обмежуємо поправку, щоб фаза не відмотувалась назад навіть на низькому FPS.
    next += clamp(error * (1 - Math.exp(-dt * 9)), -step * 0.45, Math.min(step * 0.65, dt * 4.5));
  }
  return ((next % turn) + turn) % turn;
}
// Зберігає часовий стан для кожного актора, щоб переходи між рухами не залежали від стрибків мережевих
// даних або FPS.
function actorMotion(b, now = performance.now(), simplified = false) {
  let m = anim.get(b);
  if (!m || m.spawn !== b.spawn || m.life !== b.life51) {
    m = {
      x: b.x,
      y: b.y,
      z: b.z,
      t: now,
      phase: b.phase || 0,
      blend: 0,
      yaw: b.yaw || 0,
      pitch: clamp(b.pitch || 0, -1.48, 1.48),
      speed: 0,
      sprint: 0,
      aimBlend: 0,
      vx: 0,
      vz: 0,
      dx: 0,
      dz: -1,
      air: 0,
      land: 0,
      landPeak541: 0,
      landAge541: 0,
      landingSequence: b.landingSequence,
      vy: 0,
      rawVy: Number.isFinite(b.vy) ? b.vy : 0,
      gaitGroundSince: now,
      ground: true,
      swimming: false,
      wall: 0,
      crouch: clamp(b.crouchAmount || 0, 0, 1),
      spawn: b.spawn,
      life: b.life51,
      breathOffset87:
        ([...String(b.id ?? b.name ?? b.x)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 628) / 100
    };
    anim.set(b, m);
  }
  const elapsed = (now - m.t) / 1000,
    dt = clamp(elapsed, 0, 0.1),
    dx = b.x - m.x,
    dz = b.z - m.z,
    d = Math.hypot(dx, dz);
  if (dt > 0.001) {
    const safeYaw = Number.isFinite(b.yaw) ? b.yaw : m.yaw;
    const mix = (a, c, k) => a + (c - a) * (1 - Math.exp(-dt * k)),
      vy = Number.isFinite(b.vy) ? b.vy : clamp((b.y - m.y) / Math.max(elapsed, 0.001), -46, 9),
      ground = vy < 0.8 && actorGround(b, m, now, simplified);
    m.crouch = mix(m.crouch, clamp(b.crouchAmount || 0, 0, 1), 10);
    const wet = movementWaterAmount(b,1.72-.45*m.crouch,
      (x,y,z)=>resolvedBlockId(get(Math.floor(x),Math.floor(y),Math.floor(z))));
    const swimVisual=wet>=2/3;
    const gaitGround=ground||swimVisual;
    const local = b === player && !b.dead && !b.zombie;
    const localPresentation = local && firstPersonMotionState.player === b && firstPersonMotionState.spawn === b.spawn;
    const wantAim =
      !b.dead &&
      !b.zombie &&
      !b.sprint104 &&
      (b.renderSlot147 ?? b.slot ?? 1) <= 2 &&
      !b.reload &&
      !b.reloading &&
      (b === player ? typeof aim !== 'undefined' && aim : b.aiming103 === true);
    // Власна тінь отримує ту саму плавну фазу ADS, що й видима модель від першої особи.
    // Перевірка життя виключає перенесення пози з попереднього відродження.
    m.aimBlend = localPresentation
      ? clamp(firstPersonMotionState.ads || 0, 0, 1)
      : local ? 0 : mix(m.aimBlend || 0, wantAim ? 1 : 0, wantAim ? 11 : 14);
    if (!b.zombie) {
      if (!simplified || m.wallAt141 == null || now - m.wallAt141 >= 120) {
        m.wallTarget141 = weaponWall(b, 1.45).amount;
        m.wallAt141 = now;
      }
      const target = m.wallTarget141 || 0;
      m.wall = mix(m.wall || 0, target, target > (m.wall || 0) ? 19 : 8);
    }
    if (d > 3 || elapsed > 0.5 || !Number.isFinite(d)) {
      Object.assign(m, {
        speed: 0,
        sprint: 0,
        blend: 0,
        yaw: safeYaw,
        pitch: clamp(b.pitch || 0, -1.48, 1.48),
        air: 0,
        land: 0,
        landPeak541: 0,
        landAge541: 0,
        vy: 0,
        gaitGroundSince: now,
        vx: 0,
        vz: 0,
        dx: 0,
        dz: -1
      });
    } else {
      const sample =
        netActive &&
        b !== player &&
        b.gaitSample87 &&
        b.gaitSample87.spawn === b.spawn &&
        now - b.gaitSample87.at < 220
          ? b.gaitSample87
          : null;
      m.vx = mix(m.vx, sample?.vx ?? dx / elapsed, 14);
      m.vz = mix(m.vz, sample?.vz ?? dz / elapsed, 14);
      m.speed = mix(m.speed, clamp(Math.hypot(m.vx, m.vz), 0, 9), 12);
      m.blend = mix(m.blend, gaitGround ? clamp(m.speed / (swimVisual ? 1.1 : 1.65), 0, 1) : 0, gaitGround ? 9 : 8);
      m.pitch = mix(m.pitch ?? 0, clamp(b.pitch || 0, -1.48, 1.48), 12);
      m.yaw += Math.atan2(Math.sin(safeYaw - m.yaw), Math.cos(safeYaw - m.yaw)) * (1 - Math.exp(-dt * 10));
      if (m.speed > 0.12) {
        const x = m.vx * Math.cos(m.yaw) + m.vz * Math.sin(m.yaw),
          z = -m.vx * Math.sin(m.yaw) + m.vz * Math.cos(m.yaw),
          l = Math.hypot(x, z) || 1;
        m.dx = mix(m.dx, x / l, 12);
        m.dz = mix(m.dz, z / l, 12);
      }

      const movement = classMovementFor(b),
        base =
          movement.heldSpeed(
            b.slot ?? 1,
            (classes[b.primaryWeaponClass || b.role || b.cls] || classes.kx12).speed,
            b.side110,
            b.specialKind147
          ) * protectionSpeed(b),
        running =
          !b.zombie && ground && !swimVisual && m.crouch < movement.sprintCrouchLimit && !(b.reload > 0) && now - (b.shotAt152 ?? -1e6) > 200;
      const sprintTarget = running
        ? clamp((m.speed - base * 0.98) / Math.max(0.6, base * (movement.sprintMultiplier - 1)), 0, 1) *
          Math.max(0.65, Math.abs(m.dz))
        : 0;
      // Фаза бігу належить прогнозованому руху, а не видимій анімації спорядження.
      const localSprint = running &&
        (typeof b.sprint104 === 'boolean' ? b.sprint104 : isLocalPlayerSprinting())
        ? clamp(m.speed / 1.35, 0, 1) * (1 - m.aimBlend)
        : 0;
      const sprint = local ? localSprint : sprintTarget;
      m.sprint = mix(m.sprint || 0, sprint, sprint > m.sprint ? 9 : 12);
      if (ground !== m.ground) m.gaitGroundSince = now;
      const hz = movement.cadence(m.speed, m.sprint, m.crouch);
      if (gaitGround) m.phase = advanceActorGaitPhase(m.phase, hz, dt, swimVisual?null:b.audioGait140, now, b.spawn, m.gaitGroundSince);
      const impact = b.landingSequence !== undefined && b.landingSequence !== m.landingSequence;
      const justLanded = ground && !swimVisual && !m.swimming && (impact || !m.ground);
      if (justLanded) startLandingAnimation(m, impact ? b.landingSpeed541 : -Math.min(m.rawVy, vy));
      m.land = advanceLandingAnimation(m, dt);
      // Зберігаємо плавну позу ніг при приземленні; окремий rawVy визначає силу удару.
      m.vy = mix(m.vy, vy, 16);
      m.air = mix(m.air, gaitGround ? 0 : 1, gaitGround ? 13 : 11);
      if (m.air < 0.001) m.air = 0;
      else if (m.air > 0.999) m.air = 1;
    }
    Object.assign(m, { x: b.x, y: b.y, z: b.z, t: now, rawVy: vy, ground, swimming:swimVisual, landingSequence: b.landingSequence });
  }
  motionCharacterRig.set(b, m);
  return m;
}
// Візуальне погойдування на воді, незалежне від мережевого такту.
// На землі або біля суцільної перешкоди зсув обмежується колізією;
// фізичне положення, рівень плавучості й вихід на берег незмінні.
const visualSwimMotion = new WeakMap();
function advanceVisualSwim(state, dt, wet, ground, speed) {
  const amount = !ground && wet >= 2 / 3 ? .035 + .035 * Math.min(1, Math.max(0, speed) / 2.2) : 0;
  const frequency = .85 + .4 * Math.min(1, Math.max(0, speed) / 2.2);
  state.amplitude += (amount - state.amplitude) * -Math.expm1(-dt * 7);
  state.phase = (state.phase + dt * Math.PI * 2 * frequency) % (Math.PI * 2);
  if (ground || state.amplitude < .0005) return 0;
  return Math.sin(state.phase) * state.amplitude;
}
function visualSwimOffset(actor, now = performance.now(), motion = null) {
  if (!actor || actor.dead || actor.zombie || actor.awaitingDeployment) return 0;
  let s = visualSwimMotion.get(actor);
  if (!s || s.spawn !== actor.spawn || now - s.at > 500 || now < s.at) {
    s = { spawn: actor.spawn, at: now, amplitude: 0, phase: 0, offset: 0 };
    visualSwimMotion.set(actor, s);
  }
  if (now - s.at < 3) return s.offset;
  const height = 1.72 - .45 * (actor.crouchAmount || 0);
  const wet = motion ? (motion.swimming ? 2 / 3 : 0) : movementWaterAmount(actor, height,
    (x,y,z) => resolvedBlockId(get(Math.floor(x),Math.floor(y),Math.floor(z))));
  if (wet < 2 / 3 && s.amplitude < .0005) {
    s.amplitude = 0; s.at = now; return s.offset = 0;
  }
  const ground = motion ? motion.ground : collides(actor.x, actor.y - .065, actor.z, .29, height);
  const speed = motion?.speed ?? Math.hypot(actor.actorMotionState?.vx || 0, actor.actorMotionState?.vz || 0);
  let offset = advanceVisualSwim(s, Math.min(.1, (now - s.at) / 1000), wet, ground, speed);
  if (offset && collides(actor.x, actor.y + offset, actor.z, .29, height)) offset = 0;
  s.at = now;
  return s.offset = offset;
}
function actorPose(b, m) {
  const p = rigPose(m.phase, m.blend, false, b.zombie, m.crouch, m);
  const swimOffset = visualSwimOffset(b, performance.now(), m);
  if (swimOffset) for (const joint of p) joint[1] += swimOffset;
  if (b.zombie) {
    const t = clamp((performance.now() - Math.max(b.zSwing || -1e6, b.digSwing || -1e6)) / 190, 0, 1),
      strike = Math.sin(Math.PI * t) ** 2;
    for (const [s, e, w, side] of [
      [3, 4, 5, -1],
      [6, 7, 8, 1]
    ]) {
      const shoulder = p[s],
        angle = -0.17 + 0.64 * strike + Math.sin(m.phase + side * 0.65) * 0.035 * m.blend * (1 - strike),
        direction = vnorm([side * 0.028, Math.sin(angle), -Math.cos(angle)]);

      // У витягнутій позі атаки залишається невеликий природний згин ліктя. Ціль руки й тривалість незмінні.
      const bend = 0.035 * (1 - 0.45 * strike);
      p[e] = vadd(vadd(shoulder, vmul(direction, 0.31)), [side * 0.012, -bend, 0]);
      p[w] = vadd(shoulder, vmul(direction, 0.63));
    }
  }
  return p;
}
// Перетворює локальні суглоби у світові координати; порядок арифметики
// збігається з actorLocal, тому положення рук, ніг і зброї не змінюється.
function actorPoseToWorld(actor, local) {
  const a = -actor.yaw, c = Math.cos(a), s = Math.sin(a);
  return local.map(([x, y, z]) => [
    actor.x + x * c + z * s,
    actor.y + y,
    actor.z - x * s + z * c
  ]);
}
// Кути стоп передаються разом із перетвореним скелетом, а не зі світовими осями.
function actorWorldPose(b, m, actor) {
  const local = actorPose(b, m);
  // Усі суглоби мають один поворот навколо вертикальної осі.
  // Обчислюємо синус і косинус один раз для всієї пози, не змінюючи координат.
  const p = actorPoseToWorld(actor, local);
  p.footPitch = local.footPitch;
  // Візуальний рівень опори лише на землі, не у воді чи стрибку.
  // Використовується виключно для стику штанини з підошвою.
  if (m.ground && !m.swimming && (m.crouch > .1 || m.land > .001)) p.renderFloorY = actor.y;
  return p;
}
soldier = function (b) {
  // Вибір деталізації натовпу виконується раз на кадр світу; прев'ю й близькі персонажі повністю деталізовані.
  const compact = b !== player && typeof actorLodCamera !== 'undefined' && !!actorLodCamera &&
    crowdPerformanceState.renderHeavy && !crowdPerformanceState.full.has(b);
  const previous = compactActorGeometry;
  compactActorGeometry = compact;
  try {
    const m = actorMotion(b, performance.now(), compact),
      actor = { ...b, yaw: m.yaw, phase: m.phase, moving: m.blend > 0.15 },
      pts = actorWorldPose(b, m, actor);
    rigParts(
      pts,
      rigPalette(rigOutfit(b), b.team, b.zombie),
      orientedBox,
      true,
      false,
      classes[b.role || b.cls]?.gun || 'KX12',
      undefined,
      !compact
    );
  } finally {
    compactActorGeometry = previous;
  }
};

const bodyActorRuntime = createBody;
createBody = function (actor) {
  let m = anim.get(actor);
  if (!m) return bodyActorRuntime(actor);
  let copy = { ...actor, yaw: m.yaw, phase: m.phase, sourceMeshRuntime: actor };
  motionCharacterRig.set(copy, m);
  return bodyActorRuntime(copy);
};
const previewCache = new WeakMap(),
  previewActorRuntime = renderPreview;
renderPreview = function (c, model, yaw, pitch, zoom, offset, actor) {
  if (!c || !c.clientWidth || !c.clientHeight) return;
  let main = c.id === 'operatorPreview' || c.id === 'weaponPreview',
    now = performance.now(),
    last = previewCache.get(c);
  if (
    main &&
    last &&
    last.page === page &&
    last.slot === inventorySlot &&
    last.outfit === outfit &&
    last.selected === previewOutfit &&
    (c.id === 'operatorPreview' || last.model === model) &&
    Math.abs(last.yaw - yaw) < 0.008 &&
    Math.abs(last.zoom - zoom) < 0.002 &&
    now - last.t < 50
  )
    return;
  if (
    main &&
    last &&
    now - last.t < 28 &&
    last.page === page &&
    last.slot === inventorySlot &&
    (c.id === 'operatorPreview' || last.model === model)
  )
    return;
  previewCache.set(c, {
    t: now,
    page,
    slot: inventorySlot,
    outfit,
    selected: previewOutfit,
    model,
    yaw,
    zoom
  });
  return previewActorRuntime(c, model, yaw, pitch, zoom, offset, actor);
};
