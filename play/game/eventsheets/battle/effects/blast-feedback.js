// Візуальний ефект вибуху та реакція камери.
'use strict';

let blastAt = -Infinity,
  blastPower = 0;
function blastFX(g) {
  playBlast(g);
  applyConcussion(g);
  blastBodies(g);
  let d = player ? Math.hypot(player.x - g.x, player.y - g.y, player.z - g.z) : 100;
  blastParticles(g);
  if (d < 28 && ['play', 'chat'].includes(state) && player && !player.dead) {
    blastAt = performance.now();
    blastPower = clamp(1 - d / 28, 0, 1);
  }
}

function blastShake(t, power, phase) {
  if (
    !['play', 'chat'].includes(phase) ||
    !Number.isFinite(t) ||
    t < 0 ||
    t >= 900 ||
    !Number.isFinite(power) ||
    power <= 0
  )
    return 0;
  return power * Math.exp(-t / 260) * Math.sin(t * 0.057) * 0.047;
}
const blastWorld = drawWorld;
drawWorld = function (eye, yaw, pitch, zoom, roll = 0) {
  const now = performance.now(),
    t = now - blastAt,
    shake = blastShake(t, blastPower, state),
    dizzy = activeConcussion(now),
    age = dizzy ? now - concussion.at : 0;
  const sway = dizzy * Math.sin(age * 0.009) * 0.035,
    tilt = dizzy * Math.sin(age * 0.007) * 0.055;
  const y = yaw + shake * 0.65 + sway,
    p = pitch + shake + dizzy * Math.sin(age * 0.011) * 0.018,
    r0 = roll + shake * 0.65 + tilt;
  const amount = 1;
  return blastWorld(
    eye,
    yaw + (y - yaw) * amount,
    pitch + (p - pitch) * amount,
    zoom,
    roll + (r0 - roll) * amount
  );
};
const blastMenu = menu;
menu = function () {
  clearHold();
  throwAction = null;
  blastAt = -Infinity;
  return blastMenu();
};
