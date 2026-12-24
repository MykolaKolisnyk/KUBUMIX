// Діагностичні показники HUD.

'use strict';

const hudBattleHudExtras = $('hud');
let scopeBattleHud = uiElement('div', 'ui-battleHud-scopeBattleHud-div');
scopeBattleHud.id = 'scopeBattleHud';
scopeBattleHud.hidden = true;
scopeBattleHud.innerHTML =
  '<div class="scope-circle"><i class="ui-battleHud-i"></i><b class="ui-battleHud-b"></b><em class="ui-battleHud-em"></em></div>';
hudBattleHudExtras.append(scopeBattleHud);
let deathBattleHud = uiElement('div', 'ui-battleHud-deathBattleHud-div');
deathBattleHud.id = 'deathBattleHud';
deathBattleHud.hidden = true;
hudBattleHudExtras.append(deathBattleHud);
let killerBattleHud = null;
registerDamageLayer(
  'battle-hud',
  (hurtBattleHud) =>
    function (e, d, a) {
      let was = e.dead;
      hurtBattleHud(e, d, a);
      if (e === player && !was && e.dead)
        killerBattleHud = a ? { name: a.name || '—', weapon: classes[a.role || a.cls]?.gun || '—' } : null;
    }
);
const updateHUDBattleHud = updateHUD;
updateHUD = function () {
  updateHUDBattleHud();
  if (!player) return;
  deathBattleHud.hidden = !(player.dead && killerBattleHud);
  if (!deathBattleHud.hidden) {
    deathBattleHud.textContent =
      (gameLanguage !== 'uk' ? "KILLED BY: " : "ELIMINATED BY: ") +
      killerBattleHud.name +
      ', ' +
      killerBattleHud.weapon;
  }
};

const renderArsenalBeforeHudExtras = renderArsenal;
renderArsenal = function () {
  renderArsenalBeforeHudExtras();
  if (inventorySlot !== 1) return;
  for (let [i, b] of [...$('skinList').children].entries()) {
    let sw = b.querySelector('i');
    if (!sw || !skins[i]) continue;
    let c = document.createElement('canvas');
    c.className = 'skinPreview';
    sw.replaceWith(c);
    renderPreview(c, gunModel(classes[inspected].gun, skins[i].c), 0.08, -0.07, 0.96, 0, false);
  }
};

const settingsBeforeHudExtras = settings;
settings = function (paused = false) {
  settingsBeforeHudExtras(paused);
  const el = document.createElement('div');
  el.className = 'setting';
  const desc = uiElement('span', 'ui-battleHud-desc-span');
  desc.textContent =
    gameRendererLabel() + ', ' + canvas.width + ' × ' + canvas.height;
  const retry = uiElement('button', 'ui-battleHud-retry-button');
  retry.textContent = gameLanguage !== 'uk' ? "RETRY GPU" : "REDO LAUNCH GPU";
  retry.onclick = retryGraphics;
  el.append(desc, retry);
  $('modalBody').append(el);

};

