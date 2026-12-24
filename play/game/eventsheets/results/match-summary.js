// Завершення матчу, підсумкові показники й відображення статистики.
'use strict';

const finishBeforeMatchSummary = finish;
finish = function (win) {
  if (netActive) return finishBeforeMatchSummary(win);
  if (!['play', 'chat'].includes(state) || localMatchStatistics.done) return;
  localMatchStatistics.done = true;
  let wasChat = state === 'chat';
  if (wasChat) {
    $('chatForm').hidden = true;
    $('matchChat').classList.remove('editing');
    $('chatInput').blur();
    state = 'play';
  }
  let relevant = scores.slice(0, modes[modeIndex].teams),
    top = Math.max(...relevant),
    tie = modeIndex !== 3 && modeIndex !== TRAINING_MODE_ID && relevant.filter((v) => v === top).length > 1;
  win = !!win && !tie;
  finishBeforeMatchSummary(tie ? null : win);
  let result = modeIndex === 3 ? 'survival' : tie ? 'draw' : win ? 'win' : 'loss';
  if (history[0]) {
    Object.assign(history[0], {
      result,
      shots: localMatchStatistics.shots,
      hits: localMatchStatistics.hits,
      damage: Math.round(localMatchStatistics.damage),
      duration: Math.round(matchElapsed),
      ammoPicked: localMatchStatistics.ammoPicked,
      healthPicked: Math.round(localMatchStatistics.healthPicked)
    });
    try {
      accountStore.setItem('battle_history', JSON.stringify(history));
    } catch {}
  }
  if (tie) $('modalTitle').textContent = matchStatsText('DRAW', 'DRAW');
  $('modalLabel').textContent = matchStatsText('РЕЗУЛЬТАТИ МАТЧУ', 'MATCH RESULTS');
  let body = $('modalBody');
  body.replaceChildren();
  let grid = document.createElement('div');
  grid.className = 'legacyResultMetrics';
  let metrics = [
    [matchStatsText("KILLS", "KILLS"), kills],
    [matchStatsText("DEATHS", "DEATHS"), deaths],
    [
      matchStatsText("ТОЧНІСТЬ", "ACCURACY"),
      localMatchStatistics.shots ? Math.round((100 * localMatchStatistics.hits) / localMatchStatistics.shots) + '%' : '—'
    ],
    [matchStatsText("ЗАВДАНА ШКОДА", "DAMAGE DEALT"), Math.round(localMatchStatistics.damage)],
    [matchStatsText("ПОБУДОВАНО БЛОКІВ", "BLOCKS BUILT"), builds]
  ];
  for (let [label, value] of metrics) {
    let cell = uiElement('div', 'ui-battleTactics-cell-div'),
      s = uiElement('small', 'ui-battleTactics-s-small'),
      b = uiElement('strong', 'ui-battleTactics-b-strong');
    s.textContent = label;
    b.textContent = value;
    cell.append(s, b);
    grid.append(cell);
  }
  body.append(grid);
  if (modeIndex === 3) {
    let p = uiElement('p', 'ui-battleTactics-p');
    p.textContent = matchStatsText("ДОСЯГНУТА ХВИЛЯ: ", "WAVE REACHED: ") + wave;
    body.append(p);
  } else {
    let strip = document.createElement('div');
    strip.className = 'legacyResultTeamScores';
    for (let i = 0; i < relevant.length; i++) {
      let el = uiElement('div', 'ui-battleTactics-el-div');
      el.style.color = teams[i].hex;
      el.textContent = localize(teams[i].name) + ', ' + relevant[i];
      strip.append(el);
    }
    body.append(strip);
  }
  board();
  let tables = $('board').querySelectorAll('table');
  if (tables.length) {
    let wrap = document.createElement('div');
    wrap.className = 'legacyResultScoreTable';
    for (let table of tables) wrap.append(table.cloneNode(true));
    body.append(wrap);
  }
  $('board').hidden = true;
  refreshProfile();
};
const renderStatsBeforeMatchSummary = renderStats;
renderStats = function () {
  renderStatsBeforeMatchSummary();
  let shots = history.reduce((a, h) => a + (h.shots || 0), 0),
    hits = history.reduce((a, h) => a + (h.hits || 0), 0),
    draws = history.filter((h) => h.result === 'draw').length;
  for (let [k, v] of [
    [matchStatsText("ТОЧНІСТЬ", "ACCURACY"), shots ? Math.round((hits / shots) * 100) + '%' : '—'],
    [matchStatsText("НІЧИЇ", "DRAWS"), draws]
  ]) {
    let el = uiElement('div', 'ui-battleTactics-el-div'),
      s = uiElement('small', 'ui-battleTactics-s-small'),
      b = uiElement('strong', 'ui-battleTactics-b-strong');
    s.textContent = k;
    b.textContent = v;
    el.append(s, b);
    $('statCards').append(el);
  }
  Array.from($('history').children).forEach((r, i) => {
    if (history[i]?.result === 'draw' && r.children[2]) r.children[2].textContent = matchStatsText("DRAW", "DRAW");
  });
};
