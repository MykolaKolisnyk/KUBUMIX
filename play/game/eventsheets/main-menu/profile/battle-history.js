// Статистика профілю та історія боїв.

'use strict';

const histPane = $('history').parentElement;
let historyMode = 'all',
  historyResult = 'all';
const historyModes = modeLabels;
function historyModeId(value) {
  let v = String(value || '').toLowerCase();
  if (v === 'zombies' || v === 'зомбі') v = 'infection';
  if (v === 'захват') v = 'захоплення';
  return historyModes.findIndex((a) => a?.some((t) => t.toLowerCase() === v));
}
function historyDate(value) {
  const v = String(value || '');
  if (gameLanguage !== 'uk') return v;
  let m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  return m ? m[2].padStart(2, '0') + '.' + m[1].padStart(2, '0') + '.' + m[3] : v;
}
function historyMap(value) {
  let v = String(value || ''),
    i = mapDefs.findIndex(
      // Порожні ID вилучених карт не повинні відповідати порожній назві.
      (m, i) => !!m && (
        m.name.toLowerCase() === v.toLowerCase() ||
        String(mapNamesUk[i] || '').toLowerCase() === v.toLowerCase()
      )
    );
  return i < 0 ? v : getMapName(i);
}
renderStats = function () {
  const tr = (en, uk) => gameText(en, uk),
    total = history.length,
    totals = combatStatistics(),
    wins = totals.wins,
    kills = totals.kills,
    deaths = totals.deaths;
  const make = (tag, cls, txt) => {
    const e = document.createElement(tag);
    e.className = cls || 'battleHistory' + tag[0].toUpperCase() + tag.slice(1);
    if (txt !== undefined) e.textContent = String(txt);
    return e;
  };
  $('statCards').replaceChildren();
  for (let [name, val, sub] of [
    [
      tr("LEVEL", "РІВЕНЬ"),
      progression.info(xp).level,
      formatXpProgress(progression.info(xp).earned, progression.info(xp).need)
    ],
    [tr("EXPERIENCE", "ДОСВІД"), xp.toLocaleString(), tr("TOTAL", "УСЬОГО")],
    [tr("BATTLES", "БОЇ"), totals.matches, tr("COMPLETED", "ЗАВЕРШЕНО")],
    [tr("VICTORIES", "ПЕРЕМОГИ"), wins, tr("TOTAL", "УСЬОГО")],
    [tr("KILLS", "ВБИВСТВА"), kills, tr("TOTAL", "УСЬОГО")],
    [tr("DEATHS", "СМЕРТІ"), deaths, tr("TOTAL", "УСЬОГО")],
    ['K/D', (kills / Math.max(1, deaths)).toFixed(2), tr("RATIO", "СПІВВІДНОШЕННЯ")]
  ]) {
    const c = make('div', 'menuStat'),
      label = make('small', 'menuStatlabel'),
      v = make('strong', 'ui-battleHistory-v-strong', val),
      foot = make('span', 'ui-battleHistory-foot-span', sub);
    label.textContent = name;
    c.append(label, v, foot);
    $('statCards').append(c);
  }
  let header = histPane.querySelector('.menuHistoryhead');
  if (!header) {
    header = make('div', 'menuHistoryhead');
    const h = histPane.querySelector('h3');
    h.before(header);
    header.append(h);
  }
  header.querySelector('h3').textContent = tr("BATTLE HISTORY", "ІСТОРІЯ БОЇВ");
  let controls = header.querySelector('.menuHistorycontrols');
  if (!controls) {
    controls = make('div', 'menuHistorycontrols');
    header.append(controls);
  }
  controls.replaceChildren();
  let sel = make('select', 'menuHistoryfilter');
  sel.setAttribute('aria-label', tr("FILTER BATTLE MODES", "ФІЛЬТР РЕЖИМІВ БОЇВ"));
  sel.add(new Option(tr("ALL MODES", "УСІ РЕЖИМИ"), 'all'));
  historyModes.forEach(([en, uk], i) => {
    sel.add(new Option(tr(en, uk), String(i)));
  });
  sel.value = historyMode;
  if (!sel.value) {
    historyMode = 'all';
    sel.value = 'all';
  }
  sel.onchange = () => {
    historyMode = sel.value;
    renderStats();
    histPane
      .querySelector('.menuHistoryfilter')
      ?.parentElement.querySelector('.gameDropdownButton')
      ?.focus({ preventScroll: true });
  };
  const resultSel = make('select', 'mainMenuResultfilter');
  resultSel.setAttribute('aria-label', tr("FILTER BATTLE RESULTS", "ФІЛЬТР РЕЗУЛЬТАТІВ БОЇВ"));
  for (const [key, en, uk] of [
    ['all', "ALL RESULTS", "УСІ РЕЗУЛЬТАТИ"],
    ['win', "VICTORIES", "ПЕРЕМОГИ"],
    ['loss', "DEFEATS", "ПОРАЗКИ"],
    ['draw', "DRAWS", "НІЧИЇ"]
  ])
    resultSel.add(new Option(tr(en, uk), key));
  resultSel.value = historyResult;
  resultSel.onchange = () => {
    historyResult = resultSel.value;
    renderStats();
    histPane
      .querySelector('.mainMenuResultfilter')
      ?.parentElement.querySelector('.gameDropdownButton')
      ?.focus({ preventScroll: true });
  };
  const filtered = history
    .filter(
      (h) =>
        (historyMode === 'all' || String(historyModeId(h.mode)) === historyMode) &&
        (historyResult === 'all' || (h.result === 'draw' ? 'draw' : h.win ? 'win' : 'loss') === historyResult)
    )
    .slice(0, 100);
  controls.append(
    make('small', 'historyFilterCount', filtered.length + '/' + total),
    window.menuStyledSelect(sel),
    window.menuStyledSelect(resultSel)
  );
  let list = $('history');
  list.replaceChildren();
  controls.hidden = total === 0;
  histPane.classList.toggle('historyIsEmpty', total === 0);
  if (!filtered.length) {
    const empty = window.uiState(
      total ? 'search' : 'empty',
      total
        ? tr("NO MATCHING BATTLES", "НЕМАЄ БОЇВ ЗА ВИБРАНИМИ ФІЛЬТРАМИ")
        : tr("NO COMPLETED BATTLES YET", "ПОКИ НЕМАЄ ЗАВЕРШЕНИХ БОЇВ"),
      total
        ? tr("CHANGE THE FILTERS TO VIEW OTHER BATTLES", "ЗМІНІТЬ ФІЛЬТРИ, ЩОБ ПЕРЕГЛЯНУТИ ІНШІ БОЇ")
        : tr(
            "RESULTS OF COMPLETED BATTLES WILL APPEAR HERE",
            "ТУТ З’ЯВЛЯТИМУТЬСЯ РЕЗУЛЬТАТИ ЗАВЕРШЕНИХ БОЇВ"
          ),
      { icon: total ? 'search' : 'navPlayShovels' }
    );
    empty.classList.add('historyEmptyState');
    list.append(empty);
    return;
  }
  const head = make('div', 'historyrow historyHead');
  for (const t of [
    tr("DATE", "ДАТА"),
    tr("MODE / MAP", "РЕЖИМ / КАРТА"),
    tr("RESULT", "РЕЗУЛЬТАТ"),
    'K/D',
    'XP'
  ])
    head.append(make('span', 'ui-battleHistory-head-span', t));
  list.append(head);
  for (const h of filtered) {
    const r = make('div', 'historyrow historyDetailed'),
      id = historyModeId(h.mode),
      draw = h.result === 'draw',
      mode = id < 0 ? h.mode : tr(id === 5 ? "INFECTION" : historyModes[id][0], historyModes[id][1]),
      result = draw ? 'draw' : h.win ? 'win' : 'loss';
    const date = make('span', 'historyDate', historyDate(h.date));
    const game = make('div', 'historyGame'),
      names = make('div', 'historyNames');
    names.append(make('strong', 'historyModeName', mode), make('small', 'historyMapName', historyMap(h.map)));
    game.append(names);
    const resultCell = make('span', 'historyResult ' + result);
    resultCell.append(
      make(
        'span',
        'historyResultLabel',
        draw ? tr("DRAW", "НІЧИЯ") : h.win ? tr("VICTORY", "ПЕРЕМОГА") : tr("DEFEAT", "ПОРАЗКА")
      )
    );
    const k = Math.max(0, Number(h.kills) || 0),
      d = Math.max(0, Number(h.deaths) || 0),
      kd = make('div', 'historyKD'),
      pair = make('strong', 'ui-battleHistory-pair-strong');
    pair.append(
      make('span', 'historyKills', k),
      make('span', 'historySlash', '/'),
      make('span', 'historyDeaths', d)
    );
    kd.append(pair, make('small', 'ui-battleHistory-kd-small', 'K/D ' + (k / Math.max(1, d)).toFixed(2)));
    const xpCell = make('span', 'historyXP', Number.isFinite(h.xpEarned) ? formatXpGain(h.xpEarned) : '—');
    r.append(date, game, resultCell, kd, xpCell);
    list.append(r);
  }
};
