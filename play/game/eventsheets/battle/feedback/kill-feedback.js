// Індикатор бойових подій та візуальні ефекти.
'use strict';

const combatFeedbackState = {
  streak: 0, headshots: 0, assists: 0, until: 0, exitAt: 0,
  xpTotal: 0, xpShown: 0, xpFrom: 0, xpStarted: 0,
  casings: [], lastPlayer: null, spawn: null
};
const COMBAT_FEEDBACK_HOLD_MS = 2400, COMBAT_FEEDBACK_EXIT_MS = 400, COMBAT_FEEDBACK_XP_COUNT_MS = 260;
const combatFeedbackMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const combatFeedback = uiElement('div', 'ui-battleTactics-combatFeedback-div');
combatFeedback.id = 'combatFeedback';
combatFeedback.hidden = true;
combatFeedback.setAttribute('aria-live', 'polite');
function createCombatFeedbackMetric(className, icon, en, uk) {
  const line = document.createElement('div');
  line.className = 'combatFeedbackMetric ' + className;
  const number = document.createElement('span');
  number.className = 'combatFeedbackCount';
  const glyph = window.createGameIcon(icon, localize(gameText(en, uk)));
  line.append(glyph, number);
  line.hidden = true;
  return { line, number, glyph, en, uk };
}
const killsLine = createCombatFeedbackMetric('combatFeedbackKills', 'combatElimination', 'KILLS', 'ВБИВСТВА'),
  headsLine = createCombatFeedbackMetric('combatFeedbackHeadshots', 'headshot', 'HEADSHOTS', 'ХЕДШОТИ'),
  assistLine = createCombatFeedbackMetric('combatFeedbackAssists', 'combatAssist', 'ASSISTS', 'АСИСТИ'),
  xpLine = createCombatFeedbackMetric('combatFeedbackExperience', 'combatExperience', 'EXPERIENCE', 'ДОСВІД');
xpLine.line.id = 'xpToast';
const combatFeedbackMetrics = [killsLine, headsLine, assistLine, xpLine];
combatFeedback.append(...combatFeedbackMetrics.map(item => item.line));
hudBattleHudExtras.append(combatFeedback);
const respawnCountdownNotice = uiElement('div', 'ui-battleTactics-respawnCountdownNotice-div');
respawnCountdownNotice.id = 'respawnCountdownNotice';
respawnCountdownNotice.hidden = true;
hudBattleHudExtras.append(respawnCountdownNotice);
// Один життєвий цикл показу вбивств, влучань у голову та XP без незалежних таймерів приховання.
function hideCombatFeedback() {
  combatFeedbackState.until = combatFeedbackState.exitAt = 0;
  combatFeedbackState.xpTotal = combatFeedbackState.xpShown = combatFeedbackState.xpFrom = combatFeedbackState.xpStarted = 0;
  combatFeedback.hidden = true;
  delete combatFeedback.dataset.phase;
  for (const item of combatFeedbackMetrics) {
    item.line.hidden = true;
    item.number.textContent = '';
    item.number.getAnimations().forEach(a => a.cancel());
    item.line.getAnimations().forEach(a => a.cancel());
  }
}
function resetStreak() {
  combatFeedbackState.streak = combatFeedbackState.headshots = combatFeedbackState.assists = 0;
  hideCombatFeedback();
}
function renderCombatFeedbackCounts() {
  for (const [item, count] of [[killsLine, combatFeedbackState.streak], [headsLine, combatFeedbackState.headshots], [assistLine, combatFeedbackState.assists]]) {
    item.line.hidden = count <= 0;
    item.number.textContent = count > 0 ? String(count) : '';
    item.glyph.setAttribute('aria-label', localize(gameText(item.en, item.uk)));
  }
  xpLine.glyph.setAttribute('aria-label', localize(gameText(xpLine.en, xpLine.uk)));
}

function updateCombatFeedback(now = performance.now()) {
  if (combatFeedback.hidden) return;
  if (combatFeedbackState.xpShown !== combatFeedbackState.xpTotal) {
    const t = combatFeedbackMotion.matches ? 1 : Math.min(1, Math.max(0, (now - combatFeedbackState.xpStarted) / COMBAT_FEEDBACK_XP_COUNT_MS));
    const shown = Math.min(combatFeedbackState.xpTotal, Math.round(combatFeedbackState.xpFrom + (combatFeedbackState.xpTotal - combatFeedbackState.xpFrom) * (1 - (1 - t) ** 3)));
    if (shown !== combatFeedbackState.xpShown) {
      combatFeedbackState.xpShown = shown;
      xpLine.number.textContent = '+' + shown;
    }
  }
  if (now >= combatFeedbackState.until + COMBAT_FEEDBACK_EXIT_MS || (combatFeedbackMotion.matches && now >= combatFeedbackState.until)) {
    hideCombatFeedback();
  } else if (now >= combatFeedbackState.until && !combatFeedbackState.exitAt) {
    combatFeedbackState.exitAt = combatFeedbackState.until + COMBAT_FEEDBACK_EXIT_MS;
    combatFeedback.dataset.phase = 'exit';
  }
}
function showCombatFeedback(now) {
  if (combatFeedback.hidden) {
    combatFeedback.dataset.phase = 'enter';
    combatFeedback.hidden = false;
    // Спочатку фіксуємо прозору позу, потім переходимо до видимої.
    combatFeedback.getBoundingClientRect();
  }
  combatFeedbackState.until = now + COMBAT_FEEDBACK_HOLD_MS;
  combatFeedbackState.exitAt = 0;
  combatFeedback.dataset.phase = 'visible';
}
function pulseCombatFeedback(element, frames, duration) {
  if (combatFeedbackMotion.matches) return;
  element.getAnimations().forEach(a => a.cancel());
  element.animate(frames, { duration, easing: 'ease-out' });
}
function showKillXp(amount) {
  if (!player || player.dead || !Number.isSafeInteger(amount) || amount <= 0) return;
  syncStreakLife();
  const now = performance.now();
  updateCombatFeedback(now);
  combatFeedbackState.xpFrom = combatFeedbackState.xpShown;
  combatFeedbackState.xpTotal += amount;
  combatFeedbackState.xpStarted = now;
  if (combatFeedbackMotion.matches) combatFeedbackState.xpShown = combatFeedbackState.xpTotal;
  xpLine.line.hidden = false;
  xpLine.number.textContent = '+' + Math.max(1, combatFeedbackState.xpShown);
  renderCombatFeedbackCounts();
  showCombatFeedback(now);
}
function showAssistNotice(killer) {
  // false = гравець допоміг союзнику. Допомога, отримана від союзника,
  // не є власним асистом і не додається до його лічильника.
  if (killer !== false || !player || player.dead) return;
  syncStreakLife();
  const now = performance.now();
  updateCombatFeedback(now);
  combatFeedbackState.assists++;
  renderCombatFeedbackCounts();
  showCombatFeedback(now);
  pulseCombatFeedback(assistLine.number, [
    { transform: 'scale(1)' }, { transform: 'scale(1.2)', offset: .35 }, { transform: 'scale(1)' }
  ], 220);
}
function syncStreakLife() {
  if (combatFeedbackState.lastPlayer !== player || combatFeedbackState.spawn !== player?.spawn) {
    resetStreak();
    combatFeedbackState.lastPlayer = player;
    combatFeedbackState.spawn = player?.spawn;
    combatFeedbackState.casings = [];
  }
}
function registerKill(head) {
  syncStreakLife();
  if (!player || player.dead) return;
  combatFeedbackState.streak++;
  if (head) combatFeedbackState.headshots++;
  const now = performance.now();
  updateCombatFeedback(now);
  renderCombatFeedbackCounts();
  showCombatFeedback(now);
  const pulse = [{ transform: 'scale(1)' }, { transform: 'scale(1.2)', offset: .35 }, { transform: 'scale(1)' }];
  pulseCombatFeedback(killsLine.number, pulse, 220);
  if (head) {
    pulseCombatFeedback(headsLine.number, pulse, 220);
    pulseCombatFeedback(headsLine.line, [
      { textShadow: '0 1px 3px #0008' },
      { textShadow: '0 0 12px #ffc86ab0', offset: .35 },
      { textShadow: '0 1px 3px #0008' }
    ], 300);
  }
}
registerDamageLayer(
  'battle-tactics',
  (applyDamageBeforeCombatFeedback) =>
    function (e, d, a) {
      let alive = !e.dead;
      const head = typeof hitContext !== 'undefined' && hitContext?.zone === 'head';
      applyDamageBeforeCombatFeedback(e, d, a);
      if (!netActive && alive && e.dead && a === player && e !== player) registerKill(head);
      if (e === player && alive && e.dead) resetStreak();
    }
);
function emitCasing(a) {
  if (cfg.effects === false || !a || ![a.x, a.y, a.z, a.yaw].every(Number.isFinite)) return;
  let d = dir(a.yaw, 0),
    r = [Math.cos(a.yaw), 0, Math.sin(a.yaw)];
  const p = [a.x + d[0] * 0.45 + r[0] * 0.35, a.y + 1.22, a.z + d[2] * 0.45 + r[2] * 0.35];
  combatFeedbackState.casings.push({
    p, x:p[0], y:p[1], z:p[2],
    v:[r[0] * 2 + d[0] * 0.25, 1.9, r[2] * 2 + d[2] * 0.25],
    half:[.013,.013,.033], rotation237:[.2,a.yaw,.4], omega237:[4,5,3],
    casingVisual:true, life:4.0
  });
  const limit = perfPerformance.level >= 2 ? 8 : 16;
  while (combatFeedbackState.casings.length > limit) combatFeedbackState.casings.shift();
}
const fireBeforeCasingFeedback = fire;
fire = function () {
  let old = slot <= 2 ? mag[slot - 1] : 0;
  fireBeforeCasingFeedback();
  if (player && !player.dead && slot <= 2 && mag[slot - 1] < old) {
    emitCasing(player);
  }
};
const updateBeforeCombatFeedback = update;
update = function (dt) {
  updateBeforeCombatFeedback(dt);
  if (!player) return;
  syncStreakLife();
  if (player.dead) {
    if (combatFeedbackState.streak || !combatFeedback.hidden) resetStreak();
  } else updateCombatFeedback();
  respawnCountdownNotice.hidden = onlineWarmup() || !player.dead || player.dead > 10 || modeIndex === 3 || modeIndex === 5;
  if (!respawnCountdownNotice.hidden)
    respawnCountdownNotice.textContent =
      (gameLanguage === 'uk' ? "ВІДРОДЖЕННЯ ЧЕРЕЗ " : "RESPAWN IN ") +
      Math.ceil(player.dead) +
      (gameLanguage === 'uk' ? "С" : "S");
  const solid = (x,y,z) => {const t=resolvedBlockId(get(x,y,z));return !!t && t!==24;};
  const water = (x,y,z) => resolvedBlockId(get(x,y,z))===24;
  for (const c of combatFeedbackState.casings) {
    const impact=stepDebris(c,dt,solid,blocks,voxelMutation,water);
    [c.x,c.y,c.z]=c.p;
    if (impact>0.7 && !c.landed280) {
      c.landed280=true;
      spatial('casing280',c,0.52,'metal');
    }
  }
  // Прибираємо відпрацьовані гільзи без виділення масиву кожного кадру.
  let casingWrite = 0;
  for (const c of combatFeedbackState.casings)
    if (c.life > 0 && c.y > 0) combatFeedbackState.casings[casingWrite++] = c;
  combatFeedbackState.casings.length = casingWrite;
};
// Підбирання в локальному матчі та ефекти гільз використовують спільний редагований завантажувач GLB.
