// Крок симуляції матчу та перемикання між локальною і мережевою симуляцією.

'use strict';

function update(dt) {
  if (typeof netActive !== 'undefined' && netActive) {
    updateOnline(dt);
    return;
  }
  if (!studioRangeSession || modeIndex !== TRAINING_MODE_ID || !player) return;
  matchElapsed += dt;
  tickCollection(dt);
  cool -= dt;
  medCooldown = Math.max(0, medCooldown - dt);
  if (player.dead) reload = 0;
  if (reload > 0) {
    reload -= dt;
    if (reload <= 0) {
      reload = 0; // Завершення таймера відкриває наступну автоматичну перезарядку.
      let i = slot - 1,
        cap = i === 0 ? getLocalMagazineCapacity(0) : getLocalMagazineCapacity(1);
      // Полігон має нескінченний запас, але магазин і час перезарядки звичайні.
      // Не використовуємо Infinity як числове значення та не змінюємо мережеву симуляцію.
      if (i === 0 || i === 1) mag[i] = cap;
    }
  }
  recoil = Math.max(0, recoil - dt * 0.65);
  damageFlash = Math.max(0, damageFlash - dt);
  tickBattleNotices();
  tickCombatFeed(dt);
  if (player.awaitingDeployment) {
    aim = false;
  } else if (player.dead) {
    player.dead = Math.max(1, player.dead - dt);
  } else {
    if (
      cfg.autoReload !== false &&
      slot >= 1 &&
      slot <= 2 &&
      !reload &&
      !mag[slot - 1] &&
      reserve[slot - 1] > 0 &&
      !player.zombie
    )
      beginReload();
    aim = aimAllowed();
    let p = player,
      movement = classMovementFor(p),
      inp = localMotionControls(false);
    p.crouchAmount = movement.stance(p.crouchAmount, inp.crouch, dt, (h) => collides(p.x, p.y, p.z, 0.29, h));
    aim = aimAllowed();
    const [vx, vz] = movement.intent(
      p,
      p.zombie
        ? 3.15
        : movement.heldSpeed(
            slot,
            (classes[equipped] || classes.kx12).speed,
            ownedEquipmentState.side,
            selectedSpecialKind
          ),
      inp,
      aim,
      dt,
      true,
      isStaminaGrounded(p, (x, y, z, h) => collides(x, y, z, 0.29, h))
    );
    footsteps(dt, !!(inp.f || inp.s), p.sprint104, p);
    move(p, vx * dt, vz * dt, dt, movement.jump(p, inp), !!inp.jump, !!inp.swimFast);
    p.jumpHeld107 = inp.jump;
    aim = aimAllowed();
    if (!p.dead && mouse[0] && slot !== 3) fire();
  }
  tickCombatParticles(dt);
  updateHUD();
}
