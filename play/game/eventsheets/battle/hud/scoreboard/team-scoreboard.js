// Таблиця рахунку команд.

'use strict';
const compareBattleRank = (a, b) =>
  (Number(b.points) || 0) - (Number(a.points) || 0) ||
  (b.kills || 0) - (a.kills || 0) ||
  (a.deaths || 0) - (b.deaths || 0) ||
  String(a.name).localeCompare(String(b.name));

// Жива таблиця й усі підсумкові екрани матчу використовують рівно ті самі чотири значення.
function matchScoreValues(p) {
  return [p.kills || 0, p.deaths || 0, p.assists ?? '—', p.points ?? '—'];
}

let boardKey = '',
  boardLayout = '',
  boardView = null;
const boardText = (el, value) => {
  value = String(value);
  if (el.textContent !== value) el.textContent = value;
};
board = function () {
  if (!player) return;
  const root = $('board'),
    uk = gameLanguage === 'uk',
    tr = (en, ua) => (uk ? ua : en),
    list = [
      {
        ...player,
        name: netActive ? player.name || $('nickname').value || '—' : $('nickname').value || '—',
        kills,
        deaths,
        selfTeamScoreboard: true,
        ...matchTableStats(player, true)
      },
      ...bots.map((b) => ({ ...b, ...matchTableStats(b) }))
    ].filter((p) => !p.awaitingDeployment),
    infectedMode = [3, 5].includes(modeIndex);
  const defs = infectedMode
    ? [
        {
          label: tr("HUMANS", "ЛЮДИ"),
          color: teamUiColor(0, true),
          test: (p) => !p.zombie
        },
        {
          label: tr("INFECTED", "ЗАРАЖЕНІ"),
          color: teamUiColor(1, true),
          test: (p) => !!p.zombie
        }
      ]
    : Array.from({ length: modes[modeIndex].teams }, (_, i) => ({
        label: uk ? ['Сині', 'Червоні', 'Зелені', 'Жовті'][i] || teams[i].name : teams[i].name,
        color: teamUiColor(i),
        test: (p) => p.team === i,
        score: scores[i] || 0
      }));
  const groups = defs.map((g) => {
    const players = list.filter(g.test).sort(compareBattleRank);
    // Зараження й виживання показують живих учасників, не вигадані очки вбивств.
    return { ...g, players, score: infectedMode ? players.filter(p => !p.dead).length : g.score };
  });
  const mapTitle = getMapName(mapIndex);
  const serverNumber = netActive ? window.matchServerNumber?.(netServer) : null;
  const locationText =
    mapTitle +
    (serverNumber != null
      ? ' — ' + (uk ? 'Сервер' : (window.translateUiText?.("SERVER") ?? 'Server')) + ' #' + serverNumber
      : '');
  const w = gameViewport.width,
    h = gameViewport.height,
    cols = w >= 960 && groups.length > 1 ? 2 : 1,
    avatar = window.accountService?.avatarURL() || '',
    layout = [
      gameLanguage,
      mapIndex,
      modeIndex,
      cols,
      netActive,
      locationText,
      cfg.colorblindTeams,
      cfg.colorblindPalette
    ].join('|');
  // Відлік матчу береться з фактичного стану симуляції, а не з годинника сторінки.
  const elapsed = Math.max(0, Math.floor(Number(matchElapsed) || 0)),
    clock = String(Math.floor(elapsed / 60)).padStart(2, '0') + ':' + String(elapsed % 60).padStart(2, '0');
  const limit = [0, 1, 2].includes(modeIndex) ? gameScoreLimit() : null;
  // Зараження: той самий відлік, що й у бойовому HUD. Під час мережевого
  // очікування без запущеного таймера не показуємо вигаданого часу.
  const infectionClock = modeIndex === 5
    ? onlineWarmup()
      ? onlineRoundPhase === 'countdown'
        ? serverRules.clock(onlineStartCountdown)
        : '—'
      : infectionRoundStarted
        ? infectionTimer()
        : serverRules.clock(MODE_START_DELAY_SECONDS - matchElapsed)
    : null;
  const stamp = JSON.stringify([
    layout,
    w,
    h,
    avatar,
    scores,
    clock,
    limit,
    infectionClock,
    typeof wave === 'undefined' ? 0 : wave,
    groups.map((g) =>
      g.players.map((p) => [
        p.id,
        p.name,
        p.cls,
        p.role,
        window.clanIdentityKey?.(p, !!p.selfTeamScoreboard),
        window.getMatchPlayerLevel(p, !!p.selfTeamScoreboard, !p.selfTeamScoreboard && (!netActive || p.botControlled)),
        p.selfTeamScoreboard ? shopEconomy.premium.active : Number(p.premiumUntil) > Date.now(),
        p.kills,
        p.deaths,
        p.assists,
        p.points,
        !!p.dead,
        !!p.selfTeamScoreboard,
        !!p.zombie
      ])
    )
  ]);
  if (stamp === boardKey && root.children.length) return;
  boardKey = stamp;
  if (layout !== boardLayout || !boardView || !root.contains(boardView.grid)) {
    boardLayout = layout;
    root.scrollTop = 0;
    root.replaceChildren();
    root.classList.add('compactMatchScoreboard');
    const head = nodeEquipmentCatalog('header', undefined, 'score-headTeamScoreboard'),
      label = nodeEquipmentCatalog('div', undefined, 'ui-teamScoreboard-label-div');
    const modeTitle = nodeEquipmentCatalog('h2', undefined, 'scoreModeTitle');
    if (window.menuIcon) modeTitle.append(window.menuIcon(modeIndex));
    modeTitle.append(nodeEquipmentCatalog('span', getModeName(modeIndex)));
    const location = nodeEquipmentCatalog('small', undefined, 'scoreLocation');
    location.textContent = locationText;
    location.dataset.noTranslate = '';
    label.append(modeTitle, location);
    // Центральний блок рахунку, окремий підпис часу матчу та загальна кількість гравців.
    const totals = nodeEquipmentCatalog('div', undefined, 'scoreMatchTotals'),
      totalValues = [];
    if (modeIndex !== TRAINING_MODE_ID) {
      for (const [i, g] of groups.entries()) {
        const value = nodeEquipmentCatalog('b', '', 'scoreMatchValue');
        value.style.setProperty('--teamTeamScoreboard', g.color);
        totalValues.push(value);
        totals.append(value);
      }
    }
    const goal = nodeEquipmentCatalog('small', '', 'scoreMatchGoal');
    // Ліміт розташований між командами, рівно посередині групи рахунків.
    totals.insertBefore(goal, totalValues[Math.ceil(totalValues.length / 2)] || null);
    const meta = nodeEquipmentCatalog('div', undefined, 'scoreMatchMeta'),
      clockNode = nodeEquipmentCatalog('strong', '', 'scoreMatchClock'),
      count = nodeEquipmentCatalog('span', '', 'scoreboardPlayerCount');
    meta.append(clockNode, count);
    head.append(label, totals, meta);
    root.append(head);
    const grid = nodeEquipmentCatalog('div', undefined, 'score-gridTeamScoreboard');
    grid.dataset.columns = String(cols);
    grid.style.gridTemplateColumns = 'repeat(' + cols + ',minmax(0,1fr))';
    root.append(grid);
    const panels = groups.map((g, i) => {
      const group = nodeEquipmentCatalog('section', undefined, 'score-teamTeamScoreboard');
      group.style.setProperty('--teamTeamScoreboard', g.color);
      const title = nodeEquipmentCatalog('header', undefined, 'score-teamhead'),
        alive = nodeEquipmentCatalog('small', undefined, 'ui-teamScoreboard-alive-small');
      title.append(
        nodeEquipmentCatalog(
          'strong',
          (cfg.colorblindTeams === true ? teamAccessibilitySymbol(i) + '  ' : '') + g.label,
          'ui-teamScoreboard-panels-strong'
        ),
        alive
      );
      group.append(title);
      // Сім колонок: місце, гравець, клан, K/D/A та XP поточного матчу.
      const table = uiElement('table', 'ui-teamScoreboard-table'),
        row = table.createTHead().insertRow();
      for (const v of ['№', tr("PLAYER", "ГРАВЕЦЬ"), tr("CLAN", "КЛАН"), 'K', 'D', 'A', 'XP']) {
        const th = uiElement('th', 'ui-teamScoreboard-th');
        th.textContent = v;
        if (v === tr("CLAN", "КЛАН")) th.classList.add('scoreClanCell');
        if (v === 'K') th.title = tr("KILLS", "ВБИВСТВА");
        if (v === 'D') th.title = tr("DEATHS", "СМЕРТІ");
        if (v === 'A') th.title = tr("ASSISTS", "ДОПОМОГИ");
        if (v === 'XP') th.title = tr("MATCH XP", "XP МАТЧУ");
        row.append(th);
      }
      const body = table.createTBody(),
        empty = uiElement('tr', 'ui-teamScoreboard-empty-tr'),
        cell = empty.insertCell();
      cell.colSpan = 7;
      cell.className = 'scoreEmpty';
      cell.textContent = tr("NO PLAYERS", "НЕМАЄ ГРАВЦІВ");
      group.append(table);
      grid.append(group);
      return { alive, body, empty, rows: new Map() };
    });
    boardView = { count, grid, panels, totalValues, goal, clockNode };
  }
  const plural = uk
    ? list.length % 10 === 1 && list.length % 100 !== 11
      ? 'гравець'
      : [2, 3, 4].includes(list.length % 10) && ![12, 13, 14].includes(list.length % 100)
        ? 'гравці'
        : 'гравців'
    : list.length === 1
      ? 'player'
      : 'players';
  boardText(boardView.count, list.length + ' ' + plural);
  // Оновлюємо лише числа, зберігаючи існуючі DOM-вузли таблиці.
  boardText(boardView.clockNode, tr("MATCH ", "МАТЧ ") + clock);
  for (const [i, v] of boardView.totalValues.entries()) boardText(v, groups[i].score || 0);
  boardText(
    boardView.goal,
    limit != null
      ? String(limit)
      : modeIndex === 3
        ? tr("WAVE ", "ХВИЛЯ ") + wave
        : modeIndex === 5
          ? infectionClock
          : ''
  );
  let units = 0;
  for (let i = 0; i < groups.length; i += cols)
    units += Math.max(1, ...groups.slice(i, i + cols).map((g) => g.players.length)) + 2;
  // Не стискаємо текст у переповнених матчах: таблиця прокручується коліщатком.
  const px = Math.max(22, Math.min(Math.max(23, Math.min(30, Math.round(h / 31))), Math.floor((h * 0.84 - 64 - 14 * Math.ceil(groups.length / cols)) / Math.max(1, units))));
  root.style.setProperty('--scoreboard-row-height', px + 'px');
  root.style.setProperty('--scoreboard-font-size', 'var(--match-table-font)');
  for (const [gi, g] of groups.entries()) {
    const { alive, body, empty, rows } = boardView.panels[gi];
    boardText(alive, g.players.length);
    const wanted = new Set();
    if (g.players.length) empty.remove();
    else if (empty.parentNode !== body) body.append(empty);
    for (const [i, p] of g.players.entries()) {
      const key = p.selfTeamScoreboard ? 'self' : String(p.id ?? p.name),
        isBot = !p.selfTeamScoreboard && (!netActive || p.botControlled || String(p.id || '').startsWith('botControlled-')),

        level = window.getMatchPlayerLevel(p, !!p.selfTeamScoreboard, isBot),
        premium = p.selfTeamScoreboard ? shopEconomy.premium.active : Number(p.premiumUntil) > Date.now(),
        identityKey = [
          gameLanguage,
          p.name,
          level,
          premium,
          !!p.selfTeamScoreboard,
          isBot,
          p.selfTeamScoreboard ? avatar : '',
          window.clanIdentityKey?.(p, !!p.selfTeamScoreboard)
        ].join('|');
      wanted.add(key);
      let item = rows.get(key);
      if (!item) {
        const row = uiElement('tr', 'ui-teamScoreboard-row-tr'),
          cells = Array.from({ length: 7 }, () => row.insertCell());
        cells[2].classList.add('scoreClanCell');
        item = { row, cells, identityKey: null };
        rows.set(key, item);
      }
      const { row, cells } = item;
      if (netActive && !isBot && !p.selfTeamScoreboard && p.id) row.dataset.playerAction = p.id;
      else delete row.dataset.playerAction;
      row.classList.toggle('youTeamScoreboard', !!p.selfTeamScoreboard);
      row.classList.toggle('scoreboardDeadPlayer', !!p.dead);
      boardText(cells[0], i + 1);
      if (item.identityKey !== identityKey) {
        item.identityKey = identityKey;
        const identity = nodeEquipmentCatalog('span', undefined, 'scorePlayerIdentity');
        identity.title = String(p.name || '—');
        identity.classList.toggle('scoreBotIdentity', isBot);
        identity.append(
          window.makePlayerAvatar(p.name, !!p.selfTeamScoreboard, isBot, false, netActive ? p : null),
          nodeEquipmentCatalog('span', String(p.name || '—'), 'ui-teamScoreboard-identity-span'),
          nodeEquipmentCatalog('span', level == null ? '[—]' : '[' + level + ']', 'scorePlayerLevel')
        );
        if (premium && window.makePremiumCrown) identity.append(window.makePremiumCrown());
        const clan = window.makeClanIdentity?.(p, !!p.selfTeamScoreboard);
        cells[1].replaceChildren(identity);
        cells[2].replaceChildren(...(clan ? [clan] : []));
      }
      // Записує фактичні K/D/A та XP поточного матчу.
      const values = matchScoreValues(p);
      // Нульові показники мають другорядний контраст, але не приховуються.
      for (const [j, value] of values.entries()) {
        boardText(cells[j + 3], value);
        cells[j + 3].classList.toggle('scoreZero', value === 0 || value === '—');
      }
      if (body.children[i] !== row) body.insertBefore(row, body.children[i] || null);
    }
    for (const [key, item] of rows)
      if (!wanted.has(key)) {
        item.row.remove();
        rows.delete(key);
      }
  }
};
window.addEventListener('blur', () => {
  $('board').hidden = true;
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) $('board').hidden = true;
});
window.addEventListener('resize', () => {
  if (!$('board').hidden) board();
});
// Коліщатко прокручує таблицю на малих екранах, навіть коли в бою захоплено курсор.
document.addEventListener(
  'wheel',
  (e) => {
    // Не втручаємося в керування, якщо таблиця закрита.
    const root = $('board');
    if (root.hidden) return;
    // Переводимо одиниці коліщатка в пікселі й прокручуємо лише вміст таблиці.
    e.preventDefault();
    root.scrollTop += window.gameUiScroll.wheelPixels(e, root.clientHeight);
  },
  { capture: true, passive: false }
);
