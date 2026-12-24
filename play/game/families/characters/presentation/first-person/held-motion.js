// Візуальна інерція предметів у руках при повороті персонажа.
'use strict';

const heldInertia = { owner: null, spawn: null, yaw: 0, pitch: 0, turnX: 0, turnY: 0, velocityX: 0, velocityY: 0, at: 0 };
// Відхилення вимірюємо як швидкість миші за реальний час кадру, а не
// як число імпульсів за крок симуляції. Однаковий фільтр для камери та TAB.
function updateHeldMotion(now) {
  const p = player, f = heldInertia;
  if (!p || p.dead || f.owner !== p || f.spawn !== p.spawn) {
    Object.assign(f, {
      owner: p, spawn: p?.spawn, yaw: p?.yaw || 0, pitch: p?.pitch || 0,
      turnX: 0, turnY: 0, velocityX: 0, velocityY: 0, at: now
    });
    scoreboardMouseDelta[0] = scoreboardMouseDelta[1] = 0;
    return;
  }
  const dt = (now - f.at) / 1000;
  if (!Number.isFinite(dt) || dt <= 0) return;
  let dx = Math.atan2(Math.sin(p.yaw - f.yaw), Math.cos(p.yaw - f.yaw)),
    dy = p.pitch - f.pitch;
  f.yaw = p.yaw;
  f.pitch = p.pitch;
  f.at = now;
  if (isScoreboardMovementActive()) {
    dx = scoreboardMouseDelta[0] * 0.0022;
    dy = -scoreboardMouseDelta[1] * 0.0022;
  } else if (!isCombatInputFocused()) dx = dy = 0;
  scoreboardMouseDelta[0] = scoreboardMouseDelta[1] = 0;
  // Після довгої паузи не відтворюємо старий рух курсора. 60 Гц — лише
  // одиниця масштабу, а не окрема частота симуляції.
  if (dt > .25 || !Number.isFinite(dx + dy)) {
    f.turnX = f.turnY = f.velocityX = f.velocityY = 0;
    return;
  }
  const scale = (1 / 60) / Math.max(dt, 1 / 240);
  advanceHeldInertia(f, 'turnX', 'velocityX', clamp(-dx * scale * .32, -.055, .055), dt);
  advanceHeldInertia(f, 'turnY', 'velocityY', clamp(-dy * scale * .27, -.045, .045), dt);
}
const worldBeforeHeldMotion = drawWorld;
drawWorld = function (eye, yaw, pitch, zoom, roll = 0) {
  updateHeldMotion(performance.now());
  return worldBeforeHeldMotion(eye, yaw, pitch, zoom, roll);
};

// Аналітична критично демпфована пружина: плавне прискорення і повернення
// без розкачування, незалежно від частоти кадрів.
function advanceHeldInertia(m, key, velocity, target, dt) {
  const x = Number.isFinite(m[key]) ? m[key] : 0;
  const v = Number.isFinite(m[velocity]) ? m[velocity] : 0;
  const t = Math.max(0, Math.min(.25, Number.isFinite(dt) ? dt : 0));
  const omega = 22, delta = x - target, impulse = v + omega * delta;
  const decay = Math.exp(-omega * t);
  m[key] = target + (delta + impulse * t) * decay;
  m[velocity] = (v - omega * impulse * t) * decay;
}
// Спільний зсув предмета й рук, а не поворот камери або прицілу.
function heldTurnOffset(strength = 1) {
  return [heldInertia.turnX * strength, heldInertia.turnY * strength, 0];
}
