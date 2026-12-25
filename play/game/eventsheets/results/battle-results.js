// Екран результатів: підсумок бою, статистика команд і гравця, таймер та перехід до наступного бою.
// Екран результатів матчу.

'use strict';

let resultTimer = null,
  resultDeadline = 0;
let resultReadyButton = null, resultReadyPendingAt = null, resultReadySupported = false;
// Зупиняє таймер результатів і прибирає колір переможця перед іншим екраном.
function clearResult() {
  if (resultTimer !== null) clearInterval(resultTimer);
  resultTimer = null;
  resultDeadline = 0;
  resultReadyButton = null;
  resultReadyPendingAt = null;
  resultReadySupported = false;
  $('modal').classList.remove('battleResultsScreen');
  $('modal').style.removeProperty('--result-winner-color');
}
// Форматує залишок часу у хвилинах і секундах та оновлює заповнення таймера.
function resultsCountdown(seconds) {
  const timer = $('modalBody').querySelector('.battleLayout-countdown');
  if (!timer) return;
  const n = Math.max(0, Math.ceil(Number(seconds) || 0));
  timer.querySelector('b').textContent =
    String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');
  timer.style.setProperty('--result-countdown-progress', Math.min(100, (n / ROUND_REVIEW_SECONDS) * 100) + '%');
}
// Стан підтвердження належить кімнаті, не локальній кнопці.
function resultReadyLabel(ready) {
  return ready
    ? (gameLanguage === 'uk' ? 'ОЧІКУВАННЯ НОВОГО БОЮ' : localize('READY FOR NEXT MATCH'))
    : (gameLanguage === 'uk' ? 'ГРАТИ ДАЛІ' : localize('PLAY NEXT'));
}
function syncResultReady(m) {
  if (!resultReadyButton || state !== 'end' || typeof m?.own?.roundReady796 !== 'boolean') return;
  resultReadySupported = true;
  const ready = m.own.roundReady796;
  // Підтвердження від вузла авторитетне; незавершену спробу можна повторити після 2 секунд.
  if (ready || (resultReadyPendingAt !== null && performance.now() - resultReadyPendingAt >= 2000))
    resultReadyPendingAt = null;
  const pending = resultReadyPendingAt !== null;
  resultReadyButton.disabled = ready || pending;
  const label = resultReadyLabel(ready || pending);
  if (resultReadyButton.textContent !== label) resultReadyButton.textContent = label;
}
// Запускає наступний локальний матч; в онлайн-бою перезапуск визначає сервер.
function restartResult() {}
const menuBattleResults = menu;
menu = function () {
  clearResult();
  clearDamage();
  return menuBattleResults();
};
const startBattleResults = start;
start = function () {
  clearResult();
  clearDamage();
  return startBattleResults();
};
// Створює вкладки результатів, використовуючи тільки фактичну статистику матчу.
// Показуємо ті самі фактичні значення K/D/A/XP, що й жива таблиця, а не співвідношення.
// Збирає бойові показники для відображення у підсумковій таблиці.
function resultCombatMetrics(p) {
  const [k, d, a, xp] = matchScoreValues(p);
  return [
    ['K', k],
    ['D', d],
    ['A', a],
    ['XP', xp]
  ];
}
// Будує екран результатів і вибирає доступні дії залежно від типу матчу.
function showBattleResults(win, online = false) {
  if (state !== 'end' || !player) return;
  clearDamage();
  closeTacticalHud(false);
  const modalEl = $('modal'),
    body = $('modalBody'),
    uk = gameLanguage === 'uk',
    tr = (en, ua) => (uk ? ua : en);
  modalEl.classList.add('battleResultsScreen');
  body.replaceChildren();
  // Фіксуємо фінальні очки та склад команд до початку нового раунду.
  const count = modes[modeIndex].teams,
    special = modeIndex === 3,
    infected = modeIndex === 5,
    teamScores = scores.slice(0, count);
  const top = Math.max(...teamScores),
    winners = teamScores.map((s, i) => (s === top ? i : -1)).filter((i) => i >= 0),
    draw = !special && winners.length > 1;
  const ownResult = {
      ...player,
      name: player.name || $('nickname').value || '—',
      kills,
      deaths,
      builds,
      selfBattleResults: true,
      ...matchTableStats(player, true)
    },
    finalDamage = Math.round(localMatchStatistics.damage),
    finalProgressAllowed = progressAllowed();
  const roster = [ownResult, ...bots.map((b) => ({ ...b, ...matchTableStats(b) }))]
    .filter((p) => !p.awaitingDeployment);
  const sort = compareBattleRank;
  const ranking = roster.slice().sort(sort);
  // Створення DOM без небезпечного HTML із псевдонімами гравців.
  const el = (tag, cls, txt) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt !== undefined) n.textContent = txt;
    return n;
  };
  const bot = (p) => !p.selfBattleResults && (!online || p.botControlled || String(p.id || '').startsWith('botControlled-'));
  const identity = (p, podium = false) => {
    const n = el('span', 'resultPlayerIdentity');
    n.classList.toggle('resultBotIdentity', bot(p));
    n.title = String(p.name || '—');
    // У подіумі великий аватар окремо від імені; в таблиці залишається компактний рядок.
    const avatar = window.makePlayerAvatar(
      p.name,
      !!p.selfBattleResults,
      bot(p),
      false,
      online ? p : null
    );
    n.append(avatar);
    const info = el('span', 'resultIdentityInfo' + (podium ? ' resultPodiumIdentity' : '')),
      nameRow = el('span', 'resultIdentityNameRow');
    nameRow.append(
      el('span', 'resultPlayerName', p.name || '—'),
      window.makeMatchLevelBadge(window.getMatchPlayerLevel(p, !!p.selfBattleResults, bot(p)))
    );
    if ((p.selfBattleResults ? shopEconomy.premium.active : Number(p.premiumUntil) > Date.now()) && window.makePremiumCrown)
      nameRow.append(window.makePremiumCrown());
    info.append(nameRow);
    const clan = window.makeClanIdentity?.(p, !!p.selfBattleResults);
    if (clan) info.append(clan);
    n.append(info);
    return n;
  };
  const names = infectedUiMode()
    ? uk
      ? ['Люди', 'Заражені']
      : ['Humans', 'Infected']
    : uk
      ? ['Сині', 'Червоні', 'Зелені', 'Жовті']
      : teams.map((t) => t.name);
  const group = (i) =>
    roster.filter((p) => (infected ? (i === 1 ? !!p.zombie : !p.zombie) : p.team === i)).sort(sort);
  // Заголовок результату та встановлення кольору перемоги або поразки.
  paintMatchIdentity($('modalLabel'), modeIndex, getMapName(mapIndex));
  const winner = !special && !draw ? winners[0] : null,
    winnerColor = winner === null ? null : teamUiColor(winner, infected),
    won = winner !== null && winner === actorUiTeam(player);
  if (winnerColor) modalEl.style.setProperty('--result-winner-color', winnerColor);
  else modalEl.style.removeProperty('--result-winner-color');
  $('modalTitle').textContent = special
    ? tr('ROUND COMPLETE', 'РАУНД ЗАВЕРШЕНО')
    : draw
      ? tr('DRAW', 'НІЧИЯ')
      : infected
        ? winner === 1
          ? tr('INFECTED WIN', 'ЗАРАЖЕНІ ПЕРЕМОГЛИ')
          : tr('SURVIVORS WIN', 'ЛЮДИ ПЕРЕМОГЛИ')
        : won
          ? tr('VICTORY', 'ПЕРЕМОГА')
          : tr('DEFEAT', 'ПОРАЗКА');
  modalEl.dataset.outcome = draw ? 'draw' : special ? 'done' : won ? 'win' : 'loss';
  // Чотири окремі розділи, що не накладаються один на одного.
  const tabs = el('nav', 'resultTabs'),
    content = el('div', 'resultContent');
  const tabNames = [
    [tr("SUMMARY", "ПІДСУМОК"), 'summary'],
    [tr("TOP PLAYERS", "НАЙКРАЩІ"), 'best'],
    [tr("YOUR MATCH", "ВАШ МАТЧ"), 'mine'],
    [tr("SCOREBOARD", "ТАБЛИЦЯ"), 'table']
  ];
  const buttons = [];
  // Підсумок команд із реальними рахунками.
  // Формує загальну картку результатів матчу.
  function summary() {
    const grid = el('div', 'resultSummary');
    for (let i = 0; i < (special ? 1 : count); i++) {
      const card = el('section', 'resultSummaryCard');
      card.style.setProperty('--result-team-color', teamUiColor(i, infected) || '#fda510');
      card.append(
        el('h3', '', special ? tr("SURVIVAL", "ВИЖИВАННЯ") : names[i]),
        el('strong', '', String(special ? wave : teamScores[i] || 0)),
        el(
          'small',
          '',
          special ? tr("WAVES REACHED", "ХВИЛЬ ПРОЙДЕНО") : group(i).length + ' ' + tr("PLAYERS", "ГРАВЦІВ")
        )
      );
      if (!draw && !special && winners.includes(i))
        card.append(el('span', 'resultWinnerBadge', tr("WINNER", "ПЕРЕМОЖЕЦЬ")));
      grid.append(card);
    }
    content.append(grid);
  }
  // Подіум: перші три гравці за тим самим рейтингом, що і в бойовій таблиці.
  // Формує блок найкращих гравців.
  function best() {
    const podium = el('div', 'resultPodium');
    for (const [i, p] of ranking.slice(0, 3).entries()) {
      const card = el('section', 'resultPodiumCard');
      card.dataset.place = String(i + 1);
      card.dataset.bot = String(bot(p));
      // Колір і назва фактичної команди, включно з режимом Зараження.
      const groupIndex = actorUiTeam(p);
      card.style.setProperty('--result-team-color', actorUiColor(p) || '#fda510');
      // Реальний аватар або збільшена стандартна позначка BOT, без вигаданих портретів.
      const header = el('div', 'resultPodiumHeader');
      header.append(
        el('span', 'resultPodiumPlace', '№ ' + (i + 1)),
        el('span', 'resultPodiumTeamLabel', names[groupIndex] || '')
      );
      // Окремі числа та підписи статистики замість малопомітних рядків тексту.
      const metrics = el('div', 'resultPodiumMetrics');
      for (const [label, value] of resultCombatMetrics(p)) {
        const metric = el('div', 'resultPodiumMetric');
        metric.append(el('small', '', label), el('strong', '', String(value)));
        metrics.append(metric);
      }
      card.append(header, identity(p, true), metrics);
      podium.append(card);
    }
    content.append(podium);
  }
  // Особиста статистика без вигаданих нагород, очок чи досягнень.
  // Відображає особисті результати поточного гравця.
  function mine() {
    const stats = el('div', 'resultStats'),
      values = [
        ...resultCombatMetrics(ownResult),
        [tr("BLOCKS", "БЛОКИ"), ownResult.builds]
      ];
    if (!online) values.push([tr("DAMAGE", "ШКОДА"), finalDamage]);
    if (online && !finalProgressAllowed)
      values.push([
        tr("UNRANKED MATCH", "НЕРЕЙТИНГОВИЙ БІЙ"),
        tr("NO ACCOUNT PROGRESS", "БЕЗ ПРОГРЕСУ АКАУНТА")
      ]);
    for (const [label, val] of values) {
      const item = el('div');
      item.append(el('small', '', label), el('strong', '', String(val)));
      stats.append(item);
    }
    content.append(stats);
  }
  // Єдиний формат таблиць: номер, рівень і нік, K/D/A та XP матчу.
  // Будує таблицю підсумкової статистики учасників.
  function table() {
    const grid = el('div', 'resultTeamGrid');
    const columns = special ? 1 : Math.min(2, count);
    grid.dataset.columns = String(columns);
    grid.style.setProperty('--teamcols', String(columns));
    for (let i = 0; i < (special ? 1 : count); i++) {
      const card = el('section', 'resultTeam');
      card.style.setProperty('--result-team-color', teamUiColor(i, infected) || '#fda510');
      // Назва та кількість гравців; рахунок є в окремому підсумку.
      const head = el('header', 'resultTeamHead'),
        teamLabel = el('span', 'resultTableTeamLabel');
      teamLabel.append(el('strong', '', names[i]), el('small', '', String(group(i).length)));
      head.append(teamLabel);
      card.append(head);
      const tbl = el('table'),
        h = tbl.createTHead().insertRow();
      for (const label of ['№', tr("PLAYER", "ГРАВЕЦЬ"), 'K', 'D', 'A', 'XP']) {
        const cell = el('th', '', label);
        if (label === 'K') cell.title = tr("KILLS", "ВБИВСТВА");
        if (label === 'D') cell.title = tr("DEATHS", "СМЕРТІ");
        if (label === 'A') cell.title = tr("ASSISTS", "ДОПОМОГИ");
        if (label === 'XP') cell.title = tr("MATCH XP", "XP МАТЧУ");
        h.append(cell);
      }
      const tbody = tbl.createTBody();
      for (const [j, p] of group(i).entries()) {
        const row = tbody.insertRow();
        if (p.selfBattleResults) row.className = 'ownBattleResults';
        row.append(el('td', '', String(j + 1)));
        const name = el('td');
        name.append(identity(p));
        row.append(name);
        // Нулі мають такий самий спокійний контраст, як у живій таблиці.
        for (const value of matchScoreValues(p))
          row.append(el('td', value === 0 || value === '—' ? 'scoreZero' : '', String(value)));
      }
      card.append(tbl);
      grid.append(card);
    }
    content.append(grid);
  }
  const views = { summary, best, mine, table };
  // Перемикання вкладок без перезапуску лічильника наступного матчу.
  const show = (key) => {
    content.replaceChildren();
    for (const b of buttons) {
      const selected = b.dataset.tab === key;
      b.classList.toggle('resultTabSelected', selected);
      b.setAttribute('aria-selected', String(selected));
    }
    views[key]();
  };
  for (const [label, key] of tabNames) {
    const b = el('button', '', label);
    b.type = 'button';
    b.dataset.tab = key;
    b.setAttribute('role', 'tab');
    b.onclick = () => {
      if (b.getAttribute('aria-selected') === 'true') return;
      show(key);
      window.menuUiMotion?.enter(content);
    };
    buttons.push(b);
    tabs.append(b);
  }
  tabs.setAttribute('role', 'tablist');
  body.append(tabs, content);
  show('summary');
  // Показуємо наступну карту з чинної ротації; голосування не підміняємо фальшивим UI.
  const timer = el('div', 'battleLayout-countdown');
  // Назва карти й підпис мають окремі типографічні рівні.
  const next = el('div', 'resultNextBattle');
  next.append(
    el('span', '', tr("NEXT BATTLE:", "НАСТУПНИЙ БІЙ:")),
    el(
      'strong',
      '',
      getMapName(
        online
          ? netServer?.official
            ? (netServer.nextMap ?? mapIndex)
            : mapIndex
          : nextRotationMap(modeIndex, mapIndex)
      )
    )
  );
  timer.append(next, el('b', '', '00:45'));
  body.append(timer);
  // Матч продовжується автоматично; вихід доступний у будь-якій вкладці.
  const btn = $('modalButtons');
  btn.replaceChildren();
  const leave = el('button', 'resultLeaveButton', tr('MAIN MENU', 'В МЕНЮ'));
  leave.onclick = () => {
    modalEl.classList.remove('battleResultsScreen');
    leaveMatchToMenu();
  };
  btn.append(leave);
  const stay = el('button', 'primary', resultReadyLabel(false));
  resultReadyButton = stay;
  resultReadyPendingAt = null;
  resultReadySupported = false;
  stay.onclick = () => {
    if (stay.disabled || state !== 'end') return;
    stay.textContent = resultReadyLabel(true);
    stay.disabled = true;
    if (online && resultReadySupported && netActive && Number.isSafeInteger(serverRound)) {
      resultReadyPendingAt = performance.now();
      send({type:'roundReady796',round:serverRound});
    }
  };
  btn.append(stay);
  modalEl.hidden = false;
  gameModalLifecycle.resetScroll();
  gameModalLifecycle.activate();
  $('board').hidden = true;
  resultsCountdown(ROUND_REVIEW_SECONDS);
  // Локальний і онлайн матчі дають 45 секунд на перегляд підсумків.
  if (!online) {
    if (resultTimer !== null) clearInterval(resultTimer);
    resultDeadline = performance.now() + ROUND_REVIEW_SECONDS * 1000;
    resultTimer = setInterval(() => {
      if (state !== 'end' || netActive) {
        clearResult();
        return;
      }
      let left = Math.max(0, (resultDeadline - performance.now()) / 1000);
      resultsCountdown(left);
      if (left <= 0) restartResult();
    }, 100);
  }
}
const finishBattleResults = finish;
finish = function (win) {
  let was = state,
    r = finishBattleResults(win);
  if (was !== 'end' && state === 'end') showBattleResults(win, netActive);
  return r;
};
endServerDialog = function () {
  showBattleResults(null, true);
};
const modalBattleResults = modal;
modal = function (...args) {
  $('modal').classList.remove('battleResultsScreen');
  return modalBattleResults(...args);
};

