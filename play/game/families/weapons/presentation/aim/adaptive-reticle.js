// Адаптивна форма прицілу.

'use strict';

const updateHudAdaptiveReticle = updateHUD;
// Стала внутрішня відстань прицілу: стандартний зазор 3 відповідає 5px.
// Нуль лишається нулем, а всі власні значення зберігають відносний розмір.
function reticleDisplayGap(value = cfg.reticleGap ?? 3) {
  const gap = Math.max(0, Number(value) || 0);
  return gap + Math.min(gap, 2);
}
let crossAt = 0,
  crossGap = reticleDisplayGap(),
  configuredGap = crossGap,
  configuredSlot = null;
// Лише візуальна реакція прицілу на фактичні передбачені/підтверджені
// постріли власного гравця; не змінює симуляцію розкиду чи віддачу.
function reticleFireExpansion(now, weaponSlot, pulses) {
  let expansion = 0;
  for (const pulse of pulses) {
    const age = now - pulse.at;
    if (pulse.slot !== weaponSlot || age < 0 || age >= 420) continue;
    const remaining = 1 - age / 420;
    expansion += 5 * remaining * remaining;
  }
  return Math.min(12, expansion);
}
updateHUD = function () {
  updateHudAdaptiveReticle();
  if (!player) return;
  const now = performance.now(),
    dt = Math.min(0.2, Math.max(0, (now - crossAt) / 1000));
  if (now - crossAt < 25) return;
  crossAt = now;
  const cross = $('cross'),
    gap = reticleDisplayGap(),
    firearm = (slot === 1 || slot === 2) && !player.dead && !player.awaitingDeployment,
    dynamic = cfg.reticleDynamic !== false && firearm;
  if (configuredGap !== gap || configuredSlot !== slot) {
    crossGap = gap;
    configuredGap = gap;
    configuredSlot = slot;
  }
  // Цей список вже живиться з локальної анімації пострілу, у тому числі
  // на полігоні та в онлайні, і має монотонний час, незалежний від годинника матчу.
  const pulses = typeof firearmRecoilPulses === 'undefined' ? [] : firearmRecoilPulses;
  const desired = gap + (dynamic ? reticleFireExpansion(now, slot, pulses) : 0);
  crossGap = dynamic ? crossGap + (desired - crossGap) * (1 - Math.exp(-dt * 18)) : gap;
  if (Math.abs(crossGap - desired) < 0.01) crossGap = desired;
  cross.style.setProperty('--gapAdaptiveReticle', crossGap.toFixed(2) + 'px');
  cross.style.setProperty('--reticle-shoot-expansion', Math.max(0, crossGap - gap).toFixed(2) + 'px');
};

const prevNet = handleNet;
handleNet = function (m) {
  const life = player?.spawn;
  let result = prevNet(m);
  if (player && (m.type === 'joined' || (m.type === 'state' && life !== player.spawn))) {
    player.actorSpreadState = null;
    player.actorRecoilState = null;
    crossGap = configuredGap = reticleDisplayGap();
    configuredSlot = null;
    predicted = [];
    shotAt = 0;
  }
  return result;
};
const prevMenu = menu;
menu = function () {
  crossGap = configuredGap = reticleDisplayGap();
  configuredSlot = null;
  crossAt = 0;
  return prevMenu();
};

// Завантажувач model-assets встановлює пошук у каталозі GLB до запуску.
function knifeMesh(id = 'bx01') {
  throw Error('Model catalog not initialized: ' + id);
}
const combatSound = sound;
function audioInBattle() {
  return (
    !!player &&
    (['play', 'chat', 'spectate'].includes(state) || (state === 'teamselect' && !!battleRedeploy)) &&
    (!netActive || !netEnded)
  );
}
sound = function (...args) {
  if (audioInBattle()) return combatSound(...args);
};
function quiet() {
  if (typeof combatAudioState !== 'undefined') {
    for (const voice of combatAudioState.voices) {
      try {
        voice.stop();
      } catch {}
    }
    combatAudioState.voices.clear();
    voicePriority.clear();
    footVoices.clear();
    combatAudioState.pending = [];
  }
}
const pauseAdaptiveReticle = pause;
pause = function () {
  quiet();
  return pauseAdaptiveReticle();
};
const returnMenu = menu;
menu = function () {
  quiet();
  return returnMenu();
};
const prevFrame = frame;
frame = function (now) {
  if (!audioInBattle()) quiet();
  return prevFrame(now);
};
