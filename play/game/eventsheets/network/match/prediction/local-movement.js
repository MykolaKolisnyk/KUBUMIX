// Локальний ввід, рух, стрибок, колізії, історія позицій та обчислення корекції.

'use strict';

// Після мережевого зависання потрібно відпустити пробіл перед новим стрибком.
let jumpReleaseRequired = false;
let pendingLocalJump = false;
// Лише перехід клавіші, а не repeat. Короткий tap бачать і локальна
// фізика, і сервер, навіть якщо між двома кадрами/heartbeat.
function sendJumpInputChange(pressed) {
  if (!netActive || !player || player.dead || player.awaitingDeployment || netEnded ||
      !isOnlineInputFocused() || !isNetworkSnapshotFresh() || window.isBattleSettingsOpen?.()) return;
  if (pressed && !jumpReleaseRequired && localMotionControls().jump)
    pendingLocalJump = true;
  send(inputPacket());
}
// Зміна напрямку передається в той самий момент, що й локальна клавіша.
// Повтори клавіатури та клавіші, які не змінюють фактичний рух, не створюють пакетів.
function getMovementControlsBeforeChange(code) {
  if (!['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight'].includes(code) ||
      !netActive || !player || player.dead || player.awaitingDeployment || netEnded ||
      !isOnlineInputFocused() || !isNetworkSnapshotFresh() || window.isBattleSettingsOpen?.()) return null;
  return localMotionControls();
}
function sendMovementInputChange(code, previous) {
  if (!previous) return;
  const current = getMovementControlsBeforeChange(code);
  if (!current || (current.f === previous.f && current.s === previous.s &&
      current.run === previous.run && current.swimFast === previous.swimFast && current.crouch === previous.crouch)) return;
  send(inputPacket());
}
const baseLocalMotionControls = localMotionControls;
localMotionControls = function (idle = false) {
  const input = baseLocalMotionControls(idle);
  if (!keys.Space) jumpReleaseRequired = false;
  if (netActive && jumpReleaseRequired) input.jump = false;
  return input;
};
function resetNetworkPrediction() {
  jumpReleaseRequired = false;
  resetNetworkTiming();
  clearMovementOffset();
  Object.assign(movementPrediction, {
    snap: null,
    at: 0,
    lastError: 0,
    RTT: null,
    packetAt: 0,
    offset: { x: 0, y: 0, z: 0 },
    jitter: 0,
    interval: 50,
    corrections: 0,
    serverTick: null,
    serverLoad: null,
    serverTickMs: null,
    serverSnapshotHz: null,
    serverDroppedMs: null,
    stalled: false,
    recoveries: 0
  });
}
function isPredictedPositionSolid(x, y, z, h) {
  return collides(x, y, z, 0.29, h);
}
function clearMovementOffset() {
  pendingLocalJump = false;
  movementPrediction.offset = { x: 0, y: 0, z: 0 };
  movementPrediction.applied = { x: 0, y: 0, z: 0 };
  movementPrediction.blockedSince = movementPrediction.blockedAt = movementPrediction.verticalSince = null;
  movementPrediction.supportBlocked581 = false;
  movementPrediction.history.length = 0;
  movementPrediction.ackClock290 = null;
  movementPrediction.mismatchSince = null;
  movementPrediction.mismatchCount = 0;
}
// Очищаємо лише узгодження введення, не час з'єднання чи останню серверну позу.
function resetOnlineInput() {
  clearMovementOffset();
  sentPose.clear();
  if (player) { player.actorMotionState = null; player.jumpHeld107 = false; }
}
const PRECISE_POSE_FIELDS = Object.freeze(["x", "y", "z", "vy", "crouchAmount"]);
function getPreciseNetworkPose(p, own) {
  const exact = own?.pose226;
  const fields = PRECISE_POSE_FIELDS;
  if (!Array.isArray(exact) || exact.length !== fields.length || exact[4] < 0 || exact[4] > 1) return p;
  let changed = false;
  for (let i = 0; i < fields.length; i++) {
    const v = exact[i], prior = p[fields[i]];
    if (!Number.isFinite(v) || (Number.isFinite(prior) && Math.abs(v - prior) > 0.002)) return p;
    if (!Object.is(prior, v)) changed = true;
  }
  return changed ? { ...p, x: exact[0], y: exact[1], z: exact[2], vy: exact[3], crouchAmount: exact[4] } : p;
}
// Сумісність зі старими хостами, округлені координати яких можуть опинитися трохи всередині стіни.
// Один раз сортуємо зміщення за тією самою відстанню, зберігаючи порядок
// рівних варіантів. Перший вільний варіант — попередній найближчий результат.
const ROUNDED_POSE_OFFSETS = (() => {
  const steps = [-0.002, 0, 0.002], offsets = [];
  for (const dx of steps) for (const dy of steps) for (const dz of steps) {
    const d = dx * dx + dy * dy + dz * dz;
    if (d !== 0) offsets.push({ dx, dy, dz, d });
  }
  return offsets.sort((a, b) => a.d - b.d);
})();
function repairRoundedNetworkPose(p, solid) {
  const h = 1.72 - 0.45 * (p.crouchAmount || 0);
  if (!solid(p.x, p.y, p.z, h)) return false;
  for (const { dx, dy, dz } of ROUNDED_POSE_OFFSETS) {
    const x = p.x + dx, y = p.y + dy, z = p.z + dz;
    if (solid(x, y, z, h)) continue;
    p.x = x; p.y = y; p.z = z;
    return true;
  }
  return false;
}
function isOnlineInputFocused() {
  return isMovementInputFocused();
}
function predictNetworkMovement(p, dt, inp) {
  const movement = classMovementFor(p),
    steps = Math.max(1, Math.ceil(dt * 60)),
    step = dt / steps;
  for (let i = 0; i < steps; i++) {
    p.crouchAmount = movement.stance(p.crouchAmount, !!inp.crouch, step, (h) => isPredictedPositionSolid(p.x, p.y, p.z, h));
    // Стан прицілювання вже перевірено aimAllowed() для цього кадру.
    const aiming = !!inp.alt,
      [vx, vz] = movement.intent(
        p,
        p.zombie
          ? 3.15
          : movement.heldSpeed(
              inp.slot ?? slot,
              (classes[equipped] || classes.kx12).speed,
              ownedEquipmentState.side,
              selectedSpecialKind
            ),
        inp,
        aiming,
        step,
        supportsStamina,
        !supportsAirStamina || isStaminaGrounded(p, isPredictedPositionSolid)
      );
    movement.simulate(
      p,
      vx,
      vz,
      step,
      movement.jump(p, inp),
      isPredictedPositionSolid,
      true,
      !supportsUpdatedPhysics,
      (x, y, z) => resolvedBlockId(get(Math.floor(x), Math.floor(y), Math.floor(z))),
      supportsEdgeJump, supportsWaterSwim && !!inp.jump, supportsWaterSwim && !!inp.swimFast
    );
    p.jumpHeld107 = !!inp.jump;
  }
}
// Корекція не повинна піднімати гравця над підлогою або розвертати його рух назад.
function calculateMovementCorrection(o, dt, dx, dz, grounded) {
  const elapsed = Math.min(0.25, Math.max(0, dt)),
    k = 1 - Math.exp(-elapsed * 8),
    x = (Number.isFinite(o.x) ? o.x : 0) * k,
    z = (Number.isFinite(o.z) ? o.z : 0) * k,
    length = Math.hypot(x, z),
    scale = length ? Math.min(1, 1.8 * elapsed / length) : 1;
  let cx = x * scale, cz = z * scale;
  const moved = Math.hypot(dx, dz);
  if (moved > 0.0001) {
    const ux = dx / moved, uz = dz / moved,
      opposite = cx * ux + cz * uz;
    if (opposite < -moved * 0.55) {
      const excess = -moved * 0.55 - opposite;
      cx += excess * ux;
      cz += excess * uz;
    }
  }
  const y = grounded || !Number.isFinite(o.y) ? 0 :
    Math.max(-0.55 * elapsed, Math.min(0.55 * elapsed, o.y * k));
  return { x: cx, y, z: cz };
}
function applyMovementOffset(p, dt, dx = 0, dz = 0) {
  const o = movementPrediction.offset;
  // Перевірка підлоги потрібна лише для суттєвої вертикальної корекції.
  // Горизонтальне узгодження та синхронізація motion108 не змінюються.
  const grounded = Number.isFinite(o.y) && Math.abs(o.y) >= 0.003 && isStaminaGrounded(p, isPredictedPositionSolid),
    h = 1.72 - 0.45 * (p.crouchAmount || 0),
    deltas = calculateMovementCorrection(o, dt, dx, dz, grounded);
  if (grounded) o.y = 0;
  // Only a correction (not intentional player movement) must preserve
  // a standing player's support. Do not silently slide them off a ledge.
  const hasHorizontal = Math.abs(o.x) >= 0.003 || Math.abs(o.z) >= 0.003;
  const onSupport = hasHorizontal && Math.abs(p.vy || 0) <= 0.01 &&
    isPredictedPositionSolid(p.x, p.y - 0.065, p.z, h);
  for (const axis of ['x', 'z', 'y']) {
    if (!Number.isFinite(o[axis]) || Math.abs(o[axis]) < 0.003) {
      o[axis] = 0;
      continue;
    }
    const delta = deltas[axis],
      count = Math.max(1, Math.ceil(Math.abs(delta) / 0.12)),
      step = delta / count;
    if (!step) continue;
    for (let i = 0; i < count; i++) {
      const x = axis === 'x' ? p.x + step : p.x,
        y = axis === 'y' ? p.y + step : p.y,
        z = axis === 'z' ? p.z + step : p.z;
      const leavesSupport = axis !== 'y' && onSupport && !isPredictedPositionSolid(x, y - 0.065, z, h);
      if (leavesSupport || isPredictedPositionSolid(x, y, z, h)) {
        if (axis !== 'y' && (leavesSupport || Math.abs(o[axis]) >= 0.25)) {
          const now = performance.now();
          if (movementPrediction.blockedAt === null || now - movementPrediction.blockedAt > 150)
            movementPrediction.blockedSince = now;
          movementPrediction.blockedAt = now;
          movementPrediction.supportBlocked581 = leavesSupport;
        }
        o[axis] = 0;
        break;
      }
      p[axis] += step;
      o[axis] -= step;
      movementPrediction.applied[axis] += step;
    }
  }
  if (p.actorMotionState) {
    p.actorMotionState.x = p.x;
    p.actorMotionState.z = p.z;
  }
}
function rebaseVerticalMovement(old, authoritative, now, solid, historyError) {
  // Нормальний знімок не потребує перевірки підлоги. Це не змінює поріг чи
  // часовий ліміт корекції, лише уникає запитів до воксельного світу без розбіжності.
  if (!Number.isFinite(historyError) || Math.abs(historyError) <= 0.45) {
    movementPrediction.verticalSince = null;
    return false;
  }
  const gap = Math.abs(authoritative.y - old.y);
  const mismatch = isStaminaGrounded(authoritative, solid) &&
    (isStaminaGrounded(old, solid) ? gap > 0.45 : gap > 3);
  if (!mismatch || solid(authoritative.x, authoritative.y, authoritative.z, 1.72 - 0.45 * (authoritative.crouchAmount || 0))) {
    movementPrediction.verticalSince = null;
    return false;
  }
  if (movementPrediction.verticalSince === null) movementPrediction.verticalSince = now;
  return now - movementPrediction.verticalSince >= 350;
}
function restoreNetworkMotion(p, own) {
  const m = own?.motion229;
  if (Array.isArray(m) && m.length === 4 && m.slice(0, 2).every(v => Number.isFinite(v) && Math.abs(v) <= 20)
      && typeof m[2] === 'boolean' && typeof m[3] === 'boolean') {
    p.actorMotionState = { vx: m[0], vz: m[1], x: p.x, z: p.z, spawn: p.spawn };
    p.jumpHeld107 = m[2] || !!keys.Space;
    p.spawnFallActive = m[3];
  } else {
    p.actorMotionState = null;
    p.jumpHeld107 = !!keys.Space;
  }
}
// Корекція не перетинає тверду стіну. Відновлюємо позицію після повторних ознак стійкої розбіжності, якщо авторитетна ціль вільна.
function correctBlockedNetworkMovement(old, authoritative, error, now, solid) {
  return movementPrediction.blockedSince !== null &&
    now - movementPrediction.blockedSince >= 350 &&
    now - movementPrediction.blockedAt <= 150 &&
    error > 0.45 &&
    Math.hypot(authoritative.x - old.x, authoritative.z - old.z) > (movementPrediction.supportBlocked581 ? 0.45 : 0.9) &&
    !solid(authoritative.x, authoritative.y, authoritative.z, 1.72 - 0.45 * (authoritative.crouchAmount || 0));
}
// Підтверджене сервером будівництво може підняти опору, поки передбачення ще падає крізь колишню порожню комірку. Узгоджуємо позицію лише коли серверний знімок справді стоїть на новій опорі, без вигаданого стрибка.
function reconcilePlacedBlockSupport(old, snapshot, events, owner, solid, get) {
  if (!Array.isArray(events) || !Number.isFinite(snapshot.vy) || snapshot.vy > 0.05) return null;
  const h = 1.72 - 0.45 * (old.crouchAmount || 0);
  const overlaps = (p, x, z) => p.x + 0.29 > x && p.x - 0.29 < x + 1 &&
    p.z + 0.29 > z && p.z - 0.29 < z + 1;
  for (const e of events) {
    if (e.type !== 'block' || e.source !== owner || e.action122 !== 'place' || !e.value || !Array.isArray(e.v)) continue;
    const [x, y, z] = e.v, top = y + 1;
    if (!get(x, y, z) || !overlaps(old, x, z) || !overlaps(snapshot, x, z) ||
        snapshot.y < top - 0.021 || snapshot.y > top + 0.065 ||
        old.y > top + 0.12 || old.vy > 0.05) continue;
    if (solid(old.x, snapshot.y, old.z, h) || !solid(old.x, snapshot.y - 0.065, old.z, h)) continue;
    return { ...old, y: snapshot.y, vy: 0 };
  }
  return null;
}
function isNetworkSnapshotFresh(now = performance.now()) {
  return (
    !!movementPrediction.snap &&
    now - movementPrediction.packetAt < Math.min(1500, Math.max(750, movementPrediction.interval * 6 + movementPrediction.jitter * 5))
  );
}

// Знімок описує рух від попереднього введення, не поточну локальну позицію. Зіставляємо з часовим вікном того введення; коротка історія не містить уже застосованих зміщень узгодження.
function rememberMovement(p, now = performance.now()) {
  const h = movementPrediction.history, o = movementPrediction.applied;
  if (h.length && h[h.length - 1].spawn !== p.spawn) h.length = 0;
  const sample = { at: now, spawn: p.spawn, x: p.x - o.x, y: p.y - o.y, z: p.z - o.z };
  if (h.length && now <= h[h.length - 1].at) h[h.length - 1] = sample;
  else if (!h.length || now - h[h.length - 1].at >= 8) h.push(sample);
  while (h.length > 256 || (h.length > 2 && h[1].at < now - 2000)) h.shift();
}

// Шукаємо найближчу точку шляху, обрізаного за часом, зокрема між кадрами. Це не дає сприйняти затримку надсилання, повороти й зупинки як рух назад. Вікно обмежене: справжня розбіжність не може нескінченно приховуватися вздовж старого маршруту.
// ACK підтверджує прийом введення, а не час кожного наступного знімка.
// Якщо хост кілька тіків використовує той самий input, його позиція все одно
// змінюється. Просуваємо вікно історії на проміжок серверного годинника,
// замість порівняння всіх таких знімків із однією застарілою позицією.
function calculateMovementSnapshotCenter(snapshot, old, now, rtt, interval, ack, recentAck, serverTime, own) {
  if (!recentAck) {
    movementPrediction.ackClock290 = null;
    return now - rtt;
  }
  // Новий хост передає фактично просимульований час після застосування ACK.
  // Не враховуємо паузи event loop як пройдений фізичний шлях.
  const sent = Number.isFinite(ack.transmittedAt298) ? ack.transmittedAt298 : ack.at;
  const pose = own?.ackPose, motionClock = own?.motionClock301;
  if (pose?.seq === snapshot.inputAckSequence && Number.isFinite(pose.clock301) &&
      Number.isFinite(motionClock) && motionClock >= pose.clock301 &&
      motionClock - pose.clock301 <= 1200) {
    const center = Math.min(now, Math.max(now - 1200, sent + motionClock - pose.clock301));
    if (movementPrediction.ackClock290?.seq === snapshot.inputAckSequence) networkTiming.repeatedAck290++;
    movementPrediction.ackClock290 = { seq: snapshot.inputAckSequence, spawn: old.spawn, sent, serverAt: null, center };
    return center;
  }
  const serverMs = typeof serverTime === 'number' ? serverTime * 1000 : NaN,
    serverAt = typeof serverTime === 'number' && Number.isFinite(serverMs) && serverMs >= 0 ? serverMs : null;
  const prev = movementPrediction.ackClock290;
  const repeat = prev && prev.seq === snapshot.inputAckSequence && prev.spawn === old.spawn && prev.sent === sent;
  let center = sent + interval * 0.5;
  if (repeat) {
    networkTiming.repeatedAck290++;
    const elapsed = serverAt !== null && prev.serverAt !== null ? serverAt - prev.serverAt : NaN;
    // Без придатного годинника (старий хост/скидання) беремо оцінку RTT.
    // Не розширюємо допуск похибки й не переносимо стару прив'язку на нове життя.
    center = elapsed > 0 && elapsed <= 1200 ? prev.center + elapsed : now - rtt;
  }
  center = Math.min(now, Math.max(now - 1200, center));
  movementPrediction.ackClock290 = { seq: snapshot.inputAckSequence, spawn: old.spawn, sent, serverAt, center };
  return center;
}

function movementHistoryError(snapshot, old, now, serverTime, own) {
  const h = movementPrediction.history, o = movementPrediction.applied,
    rtt = Number.isFinite(movementPrediction.RTT) ? Math.min(900, Math.max(0, movementPrediction.RTT)) : 100,
    interval = Math.max(25, Math.min(150, movementPrediction.interval || 50)),
    jitter = Math.max(0, Math.min(150, movementPrediction.jitter || 0)),
    ack = sentPose.get(snapshot.inputAckSequence),
    recentAck = ack && ack.spawn === old.spawn && ack.at <= now &&
      now - ack.at <= Math.max(450, rtt + 250),
    center = calculateMovementSnapshotCenter(snapshot, old, now, rtt, interval, ack, recentAck, serverTime, own),
    pad = Math.min(260, Math.max(65, interval + jitter * 2)),
    lo = Math.max(now - 1200, center - pad),
    hi = Math.min(now, center + pad);
  if (!h.length || h[0].at > hi || h[h.length - 1].at < lo) return null;
  let best = null;
  const consider = (x, y, z) => {
    const dx = snapshot.x - x - o.x, dz = snapshot.z - z - o.z,
      dy = snapshot.y - y - o.y,
      error = Math.hypot(dx, dz),
      score = error * error + dy * dy * 0.16;
    // Один результат на знімок, а не новий об'єкт при кожному кращому кандидатові.
    if (!best) best = { x: dx, y: dy, z: dz, error, score };
    else if (score < best.score) {
      best.x = dx; best.y = dy; best.z = dz;
      best.error = error; best.score = score;
    }
  };
  // Пропускаємо старі вибірки за часом, зберігаючи сегмент, що перетинає нижню межу.
  let left = 0, right = h.length;
  while (left < right) {
    const mid = (left + right) >>> 1;
    if (h[mid].at < lo) left = mid + 1; else right = mid;
  }
  for (let i = Math.max(0, left - 1); i < h.length; i++) {
    const a = h[i], b = h[i + 1];
    if (a.at > hi) break;
    if (a.spawn !== old.spawn) continue;
    if (a.at >= lo && a.at <= hi) consider(a.x, a.y, a.z);
    if (!b || b.spawn !== old.spawn || b.at <= a.at || b.at < lo || a.at > hi) continue;
    // Не інтерполюємо через довге зависання кадру або відсутню вибірку.
    if (b.at - a.at > 200) continue;
    const min = Math.max(0, (lo - a.at) / (b.at - a.at)),
      max = Math.min(1, (hi - a.at) / (b.at - a.at)),
      dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z,
      length = dx * dx + dz * dz + 0.16 * dy * dy,
      t = length ? Math.max(min, Math.min(max, ((snapshot.x - o.x - a.x) * dx +
        (snapshot.z - o.z - a.z) * dz + 0.16 * (snapshot.y - o.y - a.y) * dy) / length)) : min;
    consider(a.x + dx * t, a.y + dy * t, a.z + dz * t);
  }
  return best;
}

function reconcileMovement(snapshot, old, now, serverTime, own) {
  const e = movementHistoryError(snapshot, old, now, serverTime, own);
  if (!e) {
    movementPrediction.mismatchSince = null;
    movementPrediction.mismatchCount = 0;
    // Історію щойно скинуто після появи, фокуса чи відновлення. Не використовуємо неповну вибірку для нової корекції.
    return { error: 0, hard: false, usable: false };
  }
  if (e.error <= 0.14) {
    movementPrediction.mismatchSince = null;
    movementPrediction.mismatchCount = 0;
    return { error: e.error, verticalError: e.y, hard: false, usable: true, x: 0, z: 0 };
  }
  if (movementPrediction.mismatchSince === null) movementPrediction.mismatchSince = now;
  movementPrediction.mismatchCount++;
  const duration = now - movementPrediction.mismatchSince,
    confirmed = movementPrediction.mismatchCount >= 3 && duration >= 100,
    hard = confirmed && duration >= 200 && e.error > 5 &&
      Math.hypot(snapshot.x - old.x, snapshot.z - old.z) > 5;
  return { error: e.error, verticalError: e.y, hard, usable: true,
    x: confirmed ? e.x : 0, z: confirmed ? e.z : 0 };
}
