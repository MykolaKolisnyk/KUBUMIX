// Індикація спорядження в бою.

'use strict';

const helmetHudIndicator = uiElement('span', 'helmetHudIconContainer');
helmetHudIndicator.id = 'helmetHudIndicator';
helmetHudIndicator.hidden = true;
helmetHudIndicator.append(window.createGameIcon('helmet'));
$('hud').querySelector('.vitals').append(helmetHudIndicator);
const updateHudBeforeHelmetIndicator = updateHUD;
updateHUD = function () {
  const r = updateHudBeforeHelmetIndicator();
  const live = !!player && !player.dead && !player.awaitingDeployment && ['play', 'chat'].includes(state);
  helmetHudIndicator.hidden = !live || typeof player.helmet !== 'boolean';
  if (!helmetHudIndicator.hidden) {
    helmetHudIndicator.classList.toggle('broken', !player.helmet);
    helmetHudIndicator.title = player.helmet
      ? labelClassAbilities("HELMET EQUIPPED", "КАСКА НАДІТА")
      : labelClassAbilities("NO HELMET", "БЕЗ КАСКИ");
    helmetHudIndicator.setAttribute('aria-label', helmetHudIndicator.title);
  }
  return r;
};

const hitShade = uiElement('div', 'ui-equipmentHud-hitShade-div');
hitShade.id = 'hitShade';
$('hud').append(hitShade);
let hitTrack = null,
  hitAtEquipmentHud = -Infinity,
  hitPower = 0,
  hitColor = 'red';
const frameEquipmentHud = frame;
frame = function (now) {
  frameEquipmentHud(now);
  const active = !!player && !player.dead && !player.awaitingDeployment && ['play', 'chat'].includes(state);
  if (!active) {
    hitTrack = null;
    hitAtEquipmentHud = -Infinity;
    hitShade.style.opacity = '0';
    return;
  }
  let p = player,
    old = hitTrack;
  if (old && old.actor === p && old.spawn === p.spawn) {
    let hp = Math.max(0, old.hp - p.hp),
      armor = Math.max(0, old.armor - p.armor),
      helmet = old.helmet && !p.helmet;
    if (hp || armor || helmet) {
      hitAtEquipmentHud = now;
      hitPower = Math.min(0.95, 0.55 + (hp + armor) * 0.012);
      hitColor = hp ? 'red' : 'armor';
      hitShade.dataset.kind = hitColor;
    }
  }
  hitTrack = { actor: p, spawn: p.spawn, hp: p.hp, armor: p.armor, helmet: p.helmet };
  hitShade.style.opacity = String(hitPower * Math.pow(Math.max(0, 1 - (now - hitAtEquipmentHud) / 620), 1.4));
};
