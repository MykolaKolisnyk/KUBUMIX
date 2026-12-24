// Візуальний ефект спринту.

'use strict';
(() => {
  const overlay = document.createElement('div');
  overlay.id = 'sprintBlur';
  overlay.setAttribute('aria-hidden', 'true');
  document.body.insertBefore(overlay, $('hud'));
  let enabled = true;
  try {
    enabled = accountStore.getItem('sprint_blur') !== 'off';
  } catch {}
  const pane = $('page-options')?.querySelector('.legacyLobbySettingsPane');
  if (pane) {
    let label = document.createElement('label');
    label.className = 'blurSettings';
    let check = uiElement('input', 'ui-sprintEffect-check-input');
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
    intensity = 0;
    overlay.style.opacity = '0';
    overlay.classList.remove('activeSprintEffect');
    lastPlayer = null;
  }
  function tick(dt) {
    let p = player;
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
      lastPlayer = p;
      x = p.x;
      z = p.z;
      intensity = 0;
      overlay.style.opacity = '0';
      overlay.classList.remove('activeSprintEffect');
      return;
    }
    let speed = Math.hypot(p.x - x, p.z - z) / Math.max(dt, 0.001);
    x = p.x;
    z = p.z;
    const heldSpeed = classMovementFor(p).heldSpeed(
      slot,
      (classes[equipped] || classes.kx12).speed,
      ownedEquipmentState.side,
      selectedSpecialKind
    );
    let sprint =
      !!p.sprint104 &&
      !(keys.ControlLeft || keys.ControlRight) &&
      !aim &&
      (p.crouchAmount || 0) < 0.08 &&
      (keys.KeyW || keys.KeyS || keys.KeyA || keys.KeyD) &&
      speed > heldSpeed * 0.8 &&
      speed < heldSpeed * 3;
    let target = sprint ? 1 : 0;
    intensity += (target - intensity) * (1 - Math.exp(-dt * (sprint ? 6 : 11)));
    if (intensity < 0.012) {
      overlay.style.opacity = '0';
      overlay.classList.remove('activeSprintEffect');
    } else {
      overlay.classList.add('activeSprintEffect');
      overlay.style.opacity = String(Math.min(0.86, intensity * 0.86));
    }
  }
  const base = update;
  update = function (dt) {
    base(dt);
    tick(dt);
  };
  window.addEventListener('blur', reset);
  document.addEventListener('pointerlockchange', () => {
    if (!isMovementInputFocused()) reset();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) reset();
  });
})();
