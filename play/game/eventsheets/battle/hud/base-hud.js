// Базове оновлення HUD і таблиці.

'use strict';

document.getElementById('staminaMeter')?.prepend(window.createGameIcon('stamina'));

let lastHud = 0,
  lastQuickHud = -Infinity;
function ammoReserveLabel(weaponSlot) {
  if (!netActive && modeIndex === TRAINING_MODE_ID && typeof studioRangeSession !== 'undefined' &&
      studioRangeSession && weaponSlot === (studioRangeSession.kind === 'side' ? 2 : 1)) return '∞';
  return String(reserve[weaponSlot - 1]);
}
// Єдині кольорові стани всіх скінченних запасів. Невідоме або нескінченне не фарбуємо.
function battleResourceState(amount, capacity, minimum = 1) {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return 'normal';
  if (amount <= 0) return 'empty';
  const limit = Math.max(minimum, Number.isFinite(capacity) ? Math.floor(capacity * .2) : minimum);
  return amount <= limit ? 'low' : 'normal';
}
function battleSlotResource(id, supplyItem = null, readout = false) {
  if (id === 1 || id === 2) {
    const cap = getLocalMagazineCapacity(id - 1);
    return battleResourceState(mag[id - 1], cap, 2);
  }
  if (id === 3) {
    const supply = supplyItem || (typeof selectedSupply === 'function' && selectedSupply()
      ? shopEconomy.catalog.get('block:' + selectedSupply()) : null);
    return supply ? battleResourceState(shopEconomy.quantity(supply.id), null, 2)
      : battleResourceState(blocksLeft, getClassEquipmentKit(equipped).blocks, 2);
  }
  if (id === 6) return selectedGrenadeKind === 'none' ? 'normal' : battleResourceState(ownedEquipmentState.grenades, 2);
  if (id === 8) {
    if (selectedSpecialKind === 'none') return 'normal';
    if (readout && selectedSpecialKind === 'lx10' && rocketReloadRemaining()) return 'empty';
    return battleResourceState(selectedSpecialAmmo, specialCapacity(selectedSpecialKind));
  }
  return 'normal';
}
function paintBattleResourceHud(active) {
  if (!active) {
    setHudAttribute($('mag'), 'data-resource-state', 'normal');
    setHudAttribute($('reserve'), 'data-resource-state', 'normal');
    return;
  }
  const id = throwAction ? 6 : slot;
  setHudAttribute($('mag'), 'data-resource-state', battleSlotResource(id, null, true));
  const text = $('reserve').textContent, value = /^\/\d+$/.test(text) ? Number(text.slice(1)) : NaN;
  const capacity = id === 1 ? getLocalMagazineCapacity(0) * 4 : id === 2 ? sideAmmo(ownedEquipmentState.side).reserve : null;
  setHudAttribute($('reserve'), 'data-resource-state',
    !throwAction ? battleResourceState(value, capacity, 2) : 'normal');
}
function updateHUD() {
  let p = player;
  if (!p) return;
  let now = performance.now();
  if (now - lastQuickHud < 40) return;
  lastQuickHud = now;
  const staminaHud = $('staminaMeter');
  if (staminaHud) {
    const energy = getPlayerStamina(p),
      pct = Math.floor(energy * 100),
      eligible = !p.dead && !p.awaitingDeployment && (!netActive || supportsStamina),
      visible = eligible && (!!p.sprint104 || energy < 1);
    if (staminaHud.hidden !== !eligible) staminaHud.hidden = !eligible;
    staminaHud.classList.toggle('staminaActive', visible);
    staminaHud.classList.toggle('staminaLow', energy <= 0.5 && energy > 0.2);
    staminaHud.classList.toggle('staminaExhausted', energy <= 0.2);
    const energyText = String(energy);
    if (staminaHud.style.getPropertyValue('--stamina-energy') !== energyText)
      staminaHud.style.setProperty('--stamina-energy', energyText);
    setHudAttribute(staminaHud, 'aria-hidden', String(!visible));
    setHudAttribute(staminaHud, 'aria-valuenow', String(pct));
    // aria-label="STAMINA" уже задано у HTML і перекладається спільним словником.
    // Не перевстановлюємо англійський текст кожні 40 мс поверх готового перекладу.
    setHudText(staminaHud.querySelector('.staminaValueLabel'), pct + '%');
  }
  setHudText($('hp'), Math.max(0, Math.ceil(p.hp)));
  $('hpbar').style.width = (100 * p.hp) / classDef.hp + '%';
  setHudText($('armor'), Math.max(0, Math.ceil(p.armor)));
  $('damage').style.opacity = damageFlash * 1.5;
  $('cross').style.opacity = aim ? 0.65 : 1;
  setHudText(
    $('weapon'),
    slot === 1
      ? primaryName(equipped)
      : slot === 2
        ? sideStats().name
        : slot === 3
          ? 'BUILD SYSTEM'
          : slot === 4 || slot === 7
            ? knifeLabel(knifeChoice, gameLanguage === 'uk')
            : slot === 6
              ? grenadeName()
              : ''
  );
  setHudText(
    $('mag'),
    slot <= 2
      ? mag[slot - 1]
      : slot === 3
        ? blocksLeft
        : slot === 4 || slot === 7
          ? '∞'
          : slot === 6
            ? ownedEquipmentState.grenades
            : ''
  );
  setHudText($('reserve'), slot <= 2 ? '/' + ammoReserveLabel(slot) : '');
  setHudText(
    $('action'),
    slot <= 2
      ? reload > 0
        ? 'RELOAD…'
        : 'R: RELOAD'
      : slot === 3
        ? 'LMB: BUILD'
        : slot === 4
          ? 'LMB: ATTACK / BREAK'
          : slot === 7
            ? 'LMB: DIG / ATTACK'
            : slot === 6
              ? 'LMB: THROW'
              : ''
  );
  if (performance.now() - lastHud < 100) return;
  lastHud = performance.now();
  let count = modes[modeIndex].teams;
  // Рахуємо учасників команд один раз замість подвійної фільтрації нового масиву на кожну команду при оновленні рахунку.
  let teamTotals, teamAlive;
  if (modeIndex !== 3 && modeIndex !== TRAINING_MODE_ID && modeIndex !== 5) {
    teamTotals = new Array(count).fill(0);
    teamAlive = new Array(count).fill(0);
    const add = (a) => {
      const t = a.team;
      if (!Number.isInteger(t) || t < 0 || t >= count) return;
      teamTotals[t]++;
      if (!a.dead) teamAlive[t]++;
    };
    add(player);
    for (const a of bots) add(a);
  }
  setHtml(
    $('scores'),
    modeIndex === 5
      ? infectionScores()
      : modeIndex === 3
        ? `<div class="score battleScoreObjective"><small class="ui-game-updateHUD-small">WAVE</small><b class="ui-game-updateHUD-b">${wave}</b></div><div class="score infectionScoreGroup"><small class="ui-game-updateHUD-small">INFECTED</small><b class="ui-game-updateHUD-b">${bots.filter((b) => b.zombie && !b.dead).length}</b></div>`
        : modeIndex === TRAINING_MODE_ID
          ? `<div class="score battleScoreObjective"><small class="ui-game-updateHUD-small">BUILDING</small><b class="ui-game-updateHUD-b">${builds}</b></div>`
          : teams
              .slice(0, count)
              .map(
                (t, i) =>
                  `<div class="score" style="--team:${t.hex}"><small class="ui-game-small">${t.name}${i === player.team ? ', YOU' : ''}</small><b class="ui-game-b">${scores[i]}</b><span class="aliveModularWeaponMeshes">${teamAlive[i]}/${teamTotals[i]}</span></div>`
              )
              .join('')
  );
  renderCombatFeed(feed, now);
  if (!$('board').hidden) board();
}
// Зберігаємо вихідний напис, а не перетираємо переклад MutationObserver
// кожним оновленням HUD. Зміна значення, мови або стороння зміна DOM
// не блокується кешем; локалізація продовжує бачити оригінальний текст.
const hudTextSource = new WeakMap();
function setHudText(el, value) {
  const text = String(value), current = el.textContent;
  const previous = hudTextSource.get(el);
  if (current === text) {
    if (previous && previous.source !== text) hudTextSource.delete(el);
    return;
  }
  if (previous?.source === text && previous.node === el.firstChild && gameLanguage !== 'en') {
    if (previous.language === gameLanguage && previous.translated === current) return;
    const translated = window.translateUiText?.(text);
    if (translated === current) {
      previous.language = gameLanguage;
      previous.translated = translated;
      return;
    }
  }
  el.textContent = text;
  hudTextSource.set(el, {source: text, node: el.firstChild, language: '', translated: null});
}
function setHudAttribute(el, name, value) {
  if (el.getAttribute(name) !== value) el.setAttribute(name, value);
}
function setHtml(el, html) {
  if (el._cachedHudHtml !== html) {
    el.innerHTML = html;
    el._cachedHudHtml = html;
  }
}
function board() {
  $('board').innerHTML =
    "<h2 class=\"ui-game-board-h2\">SCOREBOARD</h2><table class=\"ui-game-board-table\"><tr class=\"ui-game-board-tr\"><th class=\"ui-game-board-th\">OPERATOR</th><th class=\"ui-game-board-th\">TEAM</th><th class=\"ui-game-board-th\">KILLS</th><th class=\"ui-game-board-th\">DEATHS</th></tr>" +
    [{ name: $('nickname').value || player.name || '—', team: player.team, kills, deaths }, ...bots]
      .sort((a, b) => b.kills - a.kills)
      .map(
        (b) =>
          `<tr class="ui-game-tr"><td class="ui-game-td" data-preserve-case>${String(b.name).replace(/[&<>]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[ch])}</td><td style="color:${teams[b.team].hex}">${teams[b.team].name}</td><td class="ui-game-td">${b.kills}</td><td class="ui-game-td">${b.deaths}</td></tr>`
      )
      .join('') +
    '</table>';
}
