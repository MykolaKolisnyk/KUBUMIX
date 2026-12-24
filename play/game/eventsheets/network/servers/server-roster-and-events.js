// Перелік учасників, перехід між раундами, мережеві події чату та підсумків.

'use strict';

// Список учасників поточного офіційного матчу лише для читання.
function serverManagement() {
  if (!netActive) return;
  modal("SERVER PLAYERS",
    '<div id="serverInfo" class="serverinfo"></div><div id="serverRosterView" class="server-player-roster"></div>',
    [["BACK", () => state === 'end' ? endServerDialog() : onlinePauseDialog(), false]],
    'KUBUMIX');
  renderServerRoster();
}
function renderServerRoster() {
  if (!$('serverRosterView') || $('modal').hidden) return;
  let info = $('serverInfo');
  info.textContent =
    getServerDisplayName(netServer) + ' — ' + serverRoster.length + '/' + netServer.capacity + ' — ' + (gameLanguage === 'uk' ? "РАУНД " : "ROUND ") + serverRound;
  let root = $('serverRosterView');
  let sig = JSON.stringify([
    modeIndex, cfg.colorblindTeams, cfg.colorblindPalette,
    serverRoster.map((p) => [
      p.id,
      p.name,
      p.team,
      p.zombie,
      p.kills,
      p.deaths
    ])
  ]);
  if (root.dataset.sig === sig) return;
  root.dataset.sig = sig;
  root.replaceChildren();
  for (let p of serverRoster) {
    let row = document.createElement('div');
    row.className = 'server-player-row';
    let name = uiElement('b', 'serverRosterPlayerName');
    const nick = document.createElement('span');
    nick.dataset.preserveCase = '';
    nick.textContent = p.name;
    name.append(nick);
    if (p.id === myId) name.append(' (you)');
    name.style.color = actorUiColor(p) || '#fff';
    let stats = uiElement('span', 'serverRosterPlayerStats');
    stats.textContent = p.kills + '/' + p.deaths;
    row.append(name, stats);
    root.append(row);
  }
}
function onlinePauseDialog() {
  modal('PAUSE', "<p class=\"ui-serverTools-onlinePauseDialog-p\">RETURN TO PLAY OR VIEW PLAYERS.</p>", [
    ["RESUME", resume, true],
    ["PLAYERS", serverManagement],
    ["SETTINGS", () => settings(true)],
    ["MAIN MENU", menu]
  ]);
}
function endServerDialog() {
  modal(
    'MATCH COMPLETE',
    "<p class=\"ui-serverTools-endServerDialog-p\">KILLS: " + kills + ", DEATHS: " + deaths + '</p>',
    [
      ["PLAYERS", serverManagement],
      ["SERVER LIST", menu, true]
    ]
  );
}
const originalPause = pause;
pause = function () {
  originalPause();
  if (netActive && state === 'pause') onlinePauseDialog();
};
const originalStartOnline = startOnline;
startOnline = function (m) {
  serverRound = m.round || 1;
  serverRoster = [m.player];
  resetMatchChat();
  $('chatInput').value = '';
  $('chatForm').hidden = true;
  $('matchChat').classList.remove('editing');
  $('matchChat').hidden = false;
  const result = originalStartOnline(m);
  chatLine('', 'Enter — global chat, T — team chat');
  return result;
};
const originalEvent = netEvent;
netEvent = function (e) {
  if (e.type === 'system') {
    chatLine('', e.text);
    return;
  }
  if (e.type === 'round') {
    const nextWorld = takeRoundWorld(e, blocks.length, blockCatalog.length);
    resetBattleVisuals(true);
    resetBattleExperience();
    blocks.set(nextWorld);
    installContraProtection(contraOriginal ? modeIndex : -1);
    remoteFalls.clear();
    if (typeof radarInvalidate === 'function') radarInvalidate();
    voxelMutation++;
    terrainBakeState.world = null;
    voxelDamage.clear();
    dirty = true;
    particles = [];
    tracers = [];
    feed = [];
    netEnded = false;
    serverRound = e.round;
    if (!(player?.awaitingDeployment && ['spectate', 'teamselect'].includes(state))) state = 'play';
    closeModal();
    $('chatForm').hidden = true;
    $('matchChat').classList.remove('editing');
    keys = {};
    mouse = [false, false];
    if (state === 'play' && !player?.awaitingDeployment && !player?.dead) {
      notice(gameText('NEW ROUND', 'НОВИЙ РАУНД'), 4);
    }
    chatLine('', 'New round started ' + serverRound);
    return;
  }
  originalEvent(e);
};
const originalHandle = handleNet;
handleNet = function (m) {
  if (m.type === 'chatLimit107' && netActive) {
    if (chatEnabled) chatLimitNotice(Number(m.waitMs) || 2000);
    return;
  }
  if (m.type === 'chatFiltered205' && netActive) {
    if (chatEnabled) chatFilterNotice(m);
    return;
  }
  if (m.type === 'chat' && netActive) {
    if (!chatEnabled || window.isBattleChatMuted?.(m.actor) || chatActorIsBot(m.actor) || !acceptIncomingChat(m)) return;
    chatLine(m.name, m.text, m.channel, m.team, {
      name: m.name,
      actor: m.actor,
      proof: m.proof,

      level142: m.level142,
      premiumUntil: m.premiumUntil
    });
    return;
  }
  let wasEnded = netEnded;
  if (m.type === 'state' && netActive) {
    if (Number.isSafeInteger(m.round)) serverRound = m.round;
    serverRoster = m.players;
  }
  // Зберігаємо Promise завантаження joined для запуску мережевого таймера.
  const result = originalHandle(m);
  if (m.type === 'state' && netActive) {
    if (m.ended && !wasEnded) {
      $('chatForm').hidden = true;
      $('matchChat').classList.remove('editing');
      endServerDialog();
    }
    if ($('serverRosterView') && !$('modal').hidden) {
      renderServerRoster();
    }
  }
  return result;
};
const originalHelp = help;
help = function () {
  originalHelp();
  let p = uiElement('p', 'ui-serverTools-p');
  p.textContent =
    "ONLINE: ENTER — GLOBAL CHAT, T — TEAM CHAT.";
  $('modalBody').append(p);
};
