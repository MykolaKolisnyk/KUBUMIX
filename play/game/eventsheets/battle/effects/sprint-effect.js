// Візуальний ефект спринту.

'use strict';
(() => {
  const overlay = document.createElement('div');
  overlay.id = 'sprintBlur';
  overlay.setAttribute('aria-hidden', 'true');
  document.body.insertBefore(overlay, $('hud'));
  let enabled = true, check = null;
  try {
    enabled = accountStore.getItem('sprint_blur') !== 'off';
  } catch {}
  const pane = $('page-options')?.querySelector('.legacyLobbySettingsPane');
  if (pane) {
    let label = document.createElement('label');
    label.className = 'blurSettings';
    check = uiElement('input', 'ui-sprintEffect-check-input');
    check.type = 'checkbox';
    check.checked = enabled;
    label.append(check, document.createTextNode("SPRINT PERIPHERAL BLUR"));
    pane.append(label);
    check.onchange = () => {
      enabled = check.checked;
      try {
        accountStore.setItem('sprint_blur', enabled ? 'on' : 'off');
      } catch {}
      if (!enabled) reset();
    };
  }
  let intensity = 0,
    lastPlayer = null,
    x = 0,
    z = 0;
  function reset() {
    if (intensity || overlay.classList.contains('activeSprintEffect')) {
      overlay.style.opacity = '0';
      overlay.classList.remove('activeSprintEffect');
    }
    intensity = 0;
    lastPlayer = null;
  }
  function tick(dt) {
    // Account hydration can arrive after this control is created.
    try {
      const saved = accountStore.getItem('sprint_blur') !== 'off';
      if (saved !== enabled) {
        enabled = saved;
        if (check) check.checked = enabled;
      }
    } catch {}
    const p = player;
    if (
      !enabled ||
      document.hidden ||
      state !== 'play' ||
      !p ||
      p.dead ||
      p.awaitingDeployment ||
      !isMovementInputFocused()
    ) {
      reset();
      return;
    }
    if (lastPlayer !== p) {
      reset();
      lastPlayer = p;
      x = p.x;
      z = p.z;
      return;
    }
    if (!(dt > 0)) return;
    const speed = Math.hypot(p.x - x, p.z - z) / dt;
    x = p.x;
    z = p.z;
    // Respect mapped controls and actual simulated sprint, not just a held Shift.
    // Absolute displacement gives slower equipment and blocked movement less blur.
    const motion = localMotionControls(),
      sprint = !!p.sprint104 && motion.run && !motion.crouch && !aim,
      validSpeed = Number.isFinite(speed) && speed < 14 ? speed : 0,
      target = sprint && validSpeed > 0.08
        ? Math.min(1, Math.pow(validSpeed / 7, 2))
        : 0;
    intensity += (target - intensity) * (1 - Math.exp(-dt * (target > intensity ? 7 : 11)));
    if (intensity < 0.012) {
      overlay.style.opacity = '0';
      overlay.classList.remove('activeSprintEffect');
    } else {
      overlay.classList.add('activeSprintEffect');
      overlay.style.opacity = String(Math.min(0.9, intensity * 0.9));
    }
  }
  // Run once per rendered frame, after movement simulation, including pause/menu resets.
  window.tickSprintPeripheralBlur = tick;
  window.addEventListener('blur', reset);
  document.addEventListener('pointerlockchange', () => {
    if (!isMovementInputFocused()) reset();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) reset();
  });
})();
