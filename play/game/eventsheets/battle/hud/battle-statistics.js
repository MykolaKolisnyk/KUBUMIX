// Статистика бою.

'use strict';

let recordCombatStatistics = () => {},
  combatStatistics = () => ({ matches: 0, kills: 0, deaths: 0, wins: 0, online: 0 });

(() => {
  const el = (tag, cl, text) => {
    let e = document.createElement(tag);
    e.className = cl || 'battleStats' + tag[0].toUpperCase() + tag.slice(1);
    if (text !== undefined) e.textContent = text;
    return e;
  };
  const btn = (txt, fn, cls = '') => {
    let b = el('button', cls, txt);
    b.type = 'button';
    b.onclick = fn;
    return b;
  };
  const read = (k, f) => {
    try {
      return JSON.parse(accountStore.getItem(k) || 'null') ?? f;
    } catch {
      return f;
    }
  };
  const store = (k, v) => {
    try {
      accountStore.setItem(k, JSON.stringify(v));
    } catch {}
  };
  const totalsFromHistory = () =>
    history.reduce(
      (a, h) => {
        a.matches++;
        a.kills += Number(h.kills) || 0;
        a.deaths += Number(h.deaths) || 0;
        a.wins += +!!h.win;
        a.online += +(h.source === 'online');
        return a;
      },
      { matches: 0, kills: 0, deaths: 0, wins: 0, online: 0 }
    );
  const historical = totalsFromHistory(),
    savedLedger = read('statistics', {});
  let ledger = Object.fromEntries(
    Object.entries(historical).map(([k, v]) => [k, Math.max(v, Math.floor(Number(savedLedger?.[k]) || 0))])
  );
  combatStatistics = () => ({ ...ledger });
  window.refreshTrustedLedger158 = () => {
    const v = read('statistics', {});
    for (const k of Object.keys(ledger)) ledger[k] = Math.max(0, Math.floor(Number(v?.[k]) || 0));
  };
  recordCombatStatistics = (k, d) => {
    if (onlineWarmup() || !progressAllowed()) return;
    const addKills = Math.max(0, Math.floor(Number(k) || 0)),
      addDeaths = Math.max(0, Math.floor(Number(d) || 0));
    if (!addKills && !addDeaths) return;
    ledger.kills += addKills;
    ledger.deaths += addDeaths;
    store('statistics', ledger);
  };
  function accumulate(h) {
    recordBattleExperience(h);
    ledger.matches++;
    ledger.wins += +!!h.win;
    ledger.online += +(h.source === 'online');
    store('statistics', ledger);
  }
  let roundRecorded = false,
    onlineStartedElapsed = null;
  const onNet = handleNet;
  handleNet = function (m) {
    if (m?.type === 'joined') {
      roundRecorded = false;
      onlineStartedElapsed = null;
    }
    // Повертаємо Promise joined через обгортку статистики.
    const result = onNet(m);
    if (m?.type === 'state' && !m.ended) {
      roundRecorded = false;
      if (onlineStartedElapsed === null || matchElapsed < onlineStartedElapsed)
        onlineStartedElapsed = matchElapsed;
    }
    if (m?.type !== 'state' || !netActive || !m.ended || !player || player.awaitingDeployment || onlineWarmup())
      return result;
    if (!roundRecorded) {
      roundRecorded = true;
      let relevant = scores.slice(0, modes[modeIndex].teams),
        best = Math.max(...relevant),
        tie = relevant.filter((s) => s === best).length > 1,
        win = !tie && relevant[player.team] === best;
      let h = {
        source: 'online',
        mode: modes[modeIndex].name,
        map: mapDefs[mapIndex].name,
        win,
        result: tie ? 'draw' : win ? 'win' : 'loss',
        kills,
        deaths,
        builds,
        duration: Math.round(matchElapsed),
        activeDuration:
          onlineStartedElapsed === null ? 0 : Math.max(0, Math.round(matchElapsed - onlineStartedElapsed)),
        date: new Date().toLocaleDateString('en-US')
      };
      if (progressAllowed()) {
        history.unshift(h);
        history = history.slice(0, 100);
        accumulate(h);
        store('battle_history', history);
        refreshProfile();
      }
      if (typeof showBattleResults === 'function') showBattleResults(null, true);
    }
    if (typeof resultsCountdown === 'function') resultsCountdown(m.nextRound ?? ROUND_REVIEW_SECONDS);
    if (typeof syncResultReady === 'function') syncResultReady(m);
    return result;
  };

  const oldStats = renderStats;
  renderStats = function () {
    oldStats();
    $('history').parentElement.querySelector('.profileHistoryTitle').textContent = "LAST 100 MATCHES";
    let values = {
      'Matches': ledger.matches,
      'Wins': ledger.wins,
      'Kills': ledger.kills,
      'Deaths': ledger.deaths,
      'K/D': ledger.deaths ? (ledger.kills / ledger.deaths).toFixed(2) : ledger.kills
    };
    for (let d of $('statCards').children) {
      let k = d.firstElementChild?.textContent;
      if (Object.hasOwn(values, k)) d.lastElementChild.textContent = values[k];
    }
    let c = el('div', 'ui-battleStatistics-c-div');
    c.append(
      el('small', 'ui-battleStatistics-c-small', "ONLINE MATCHES"),
      el('strong', 'ui-battleStatistics-c-strong', ledger.online)
    );
    $('statCards').append(c);
    for (let [i, r] of [...$('history').children].entries()) {
      let h = history[i];
      if (h && r.children[1])
        r.children[1].textContent = (gameLanguage === 'uk' ? (h.source === 'online' ? 'ОНЛАЙН — ' : 'БОТИ — ') : (h.source === 'online' ? 'ONLINE — ' : 'BOTS — ')) + (typeof historyModeId === 'function' && historyModeId(h.mode) >= 0 ? getModeName(historyModeId(h.mode)) : h.mode) + ' — ' + (typeof historyMap === 'function' ? historyMap(h.map) : h.map);
    }
  };

  const actions = $('onlinePanel').querySelector('.serveractions');
  let quick = btn(
    "QUICK MATCH",
    () => {
      const net = window.networkSettings?.();
      if (!net?.connected || net.directory !== 'ready' || net.joining) return;
      const r = serverRules.quickServer(servers);
      if (!r) {
        status("NO AVAILABLE PUBLIC SERVERS.");
        return;
      }
      chosen = r.id;
      requestJoin(r.id);
    },
    'battleLayout-quick'
  );
  actions.prepend(quick);
  const selectRow = el('label', 'battleLayout-online-loadout'),
    classLabel = el('span', 'ui-battleStatistics-classLabel-span', "ONLINE CLASS"),
    classSelect = el('select', 'ui-battleStatistics-classSelect-select');
  for (let [id, c] of Object.entries(classes)) classSelect.append(new Option(primaryName(id), id));
  classSelect.value = $('class').value;
  classSelect.onchange = () => {
    $('class').value = classSelect.value;
    $('class').dispatchEvent(new Event('change'));
  };
  selectRow.append(classLabel, classSelect);
  $('onlinePanel').querySelector('.serverfilters').before(selectRow);
  const saveSwitch = syncFooter;
  syncFooter = function () {
    saveSwitch();
    if (classSelect.value !== $('class').value) classSelect.value = $('class').value;
    const net = window.networkSettings?.();
    quick.disabled =
      !net?.connected || net.directory !== 'ready' || net.joining || !serverRules.quickServer(servers);
  };

  let showFPS = indicatorEnabled(read('show_fps', false));
  const general = $('page-options').querySelector('.legacyLobbySettingsPane'),
    row = el('label', 'legacyLobbySettingRow'),
    check = el('input', 'ui-battleStatistics-check-input');
  function applyFPS(v, persist = true) {
    showFPS = !!v;
    if (typeof fpsCombatFeedback !== 'undefined' && fpsCombatFeedback) {
      fpsCombatFeedback.hidden = !showFPS;
    }
    if (persist) store('show_fps', showFPS);
  }
  check.type = 'checkbox';
  check.id = 'fpsToggle';
  check.checked = showFPS;
  check.onchange = () => applyFPS(check.checked);
  row.append(el('span', 'ui-battleStatistics-row-span', "SHOW FPS"), check);
  general.append(row);
  applyFPS(showFPS, false);

  const leaveMenu = menu;
  menu = function () {
    loadingRequestId++;
    if (resourceLoadingInProgress) {
      resourceLoadingInProgress = false;
      deployButton.hidden = true;
      baseHideLoadingScreen();
    }
    leaveMenu();
  };
  go('servers');
})();
