// Затемнення та звук після смерті, індикатор захисту й оновлення бойового інтерфейсу.

'use strict';

const deathShade = uiElement('div', 'ui-physicalGameplay-deathShade-div');
deathShade.id = 'deathShade';
document.body.append(deathShade);
const shieldBadge = uiElement('div', 'ui-physicalGameplay-shieldBadge-div');
shieldBadge.id = 'shieldBadge';
shieldBadge.hidden = true;
$('hud').append(shieldBadge);
let shieldBadgeAt = -Infinity,
  deathFade = 0,
  deathFilter = null,
  deathGain = null,
  deathMaster = null;
function deathAudio(f) {
  if (!audio || !master) return;
  if (deathMaster !== master) {
    const destination = audioLimiter || audio.destination;
    let filter = null,
      gain = null;
    try {
      filter = audio.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 20000;
      gain = audio.createGain();
      gain.gain.value = 1;
      filter.connect(gain);
      gain.connect(destination);
      // Зберігаємо прямий маршрут до встановлення нового повного маршруту.
      master.connect(filter);
      try {
        master.disconnect(destination);
      } catch (e) {
        try {
          master.disconnect();
          master.connect(filter);
        } catch {
          throw e;
        }
      }
      deathFilter = filter;
      deathGain = gain;
      deathMaster = master;
    } catch (e) {
      try {
        master.disconnect();
        master.connect(destination);
      } catch {}
      try {
        filter?.disconnect();
        gain?.disconnect();
      } catch {}
      deathFilter = null;
      deathGain = null;
      deathMaster = master;
    }
  }
  if (!deathFilter || !deathGain) return;
  try {
    const t = audio.currentTime;
    deathFilter.frequency.setTargetAtTime(20000 * Math.pow(620 / 20000, f), t, 0.09);
    deathGain.gain.setTargetAtTime(1 - 0.73 * f, t, 0.09);
  } catch {}
}
function presentationPhysicalGameplay(dt) {
  const active = !!player && ['play', 'chat', 'pause'].includes(state),
    dead = active && !!player.dead;
  if (dead) {
    if (!deathAt) deathAt = performance.now();
    const elapsed = performance.now() - deathAt;
    const ease = (t) => {
      t = clamp(t, 0, 1);
      return t * t * (3 - 2 * t);
    };
    deathFade =
      elapsed < 850
        ? ease(elapsed / 850)
        : elapsed < DEATH_CAMERA_SWITCH_MS
          ? 1
          : 1 - ease((elapsed - DEATH_CAMERA_SWITCH_MS) / (DEATH_FADE_END_MS - DEATH_CAMERA_SWITCH_MS));
  } else deathFade = 0;
  deathShade.style.opacity = String(deathFade);
  deathAudio(deathFade);
  const left = active && !dead && !player.awaitingDeployment ? shieldLeft(player) : 0;
  shieldBadge.hidden = left <= 0;
  if (left > 0 && performance.now() - shieldBadgeAt >= 150) {
    shieldBadgeAt = performance.now();
    const slots = $('slots'),
      rect = slots ? gameViewport.rect(slots) : null;
    shieldBadge.style.bottom = rect && rect.height > 0 ? Math.max(0, gameViewport.height - rect.top + 12) + 'px' : '';
    shieldBadge.textContent =
      (gameLanguage === 'uk' ? 'ЗАХИСТ ПРИ ПОЯВІ' : 'SPAWN PROTECTION') +
      ', ' +
      Math.ceil(left) +
      gameText("S", "С");
  }
}
const presentBase = update;
update = function (dt) {
  let r = presentBase(dt);
  presentationPhysicalGameplay(dt);
  return r;
};
const presentMenu = menu;
menu = function () {
  deathFade = 0;
  deathShade.style.opacity = '0';
  shieldBadge.hidden = true;
  deathAudio(0);
  return presentMenu();
};
