// Стан з’єднання, кімнати, мережеві матчі.

'use strict';

const onlineSelected = true;
let netActive = false,
  socket = null,
  servers = [],
  chosen = null,
  myId = null,
  netServer = null,
  netPing = null,
  reloadRequested = false,
  netSpawn = 0,
  netEnded = false;
try {
  $('nickname').value = accountStore.getItem('nickname') || '—';
} catch {}
let send, listServers, closeSocket, connectList, joinOnline, requestJoin, leaveOnline;
function status(s) {
  $('netStatus').textContent = s;
}
const SERVER_DIRECTORY_REFRESH_MS = 30000;
function serverDirectoryVisible() {
  return onlineSelected && !netActive && !document.hidden && state === 'menu' && page === 'servers';
}
function renderServers() {
  let root = $('servers');
  root.replaceChildren();
  if (!servers.length) {
    let e = document.createElement('div');
    e.className = 'emptyservers';
    e.textContent = "SERVER BROWSER IS EMPTY. REFRESH THE LIST.";
    root.append(e);
  }
  for (let r of typeof visibleServers === 'function' ? visibleServers(servers) : servers) {
    let b = document.createElement('button');
    b.className = 'server-row' + (chosen === r.id ? ' active' : '');
    b.disabled = !serverRules.joinable(r);
    let name = uiElement('strong', 'ui-online-renderServers-name-strong');
    name.textContent = getServerDisplayName(r);
    name.title = "OFFICIAL SERVER";
    let count = uiElement('b', 'ui-online-renderServers-count-b');
    count.textContent = r.players + '/' + r.capacity;
    let meta = uiElement('small', 'ui-online-renderServers-meta-small');
    meta.textContent =
      getModeName(r.mode) +
      ', ' +
      getServerMapName(r) +
      ', ' +
      "OFFICIAL" +
      ', ' +
      (r.status === 'waiting' ? "WAITING" : r.status === 'finished' ? "COMPLETED" : "MATCH IN PROGRESS");
    let photo = document.createElement('img');
    photo.className = 'legacyServerMapPhoto';
    photo.src = mapPreviewAsset(r.map, r.mode);
    photo.alt = '';
    let ping = uiElement('small', 'ui-online-renderServers-ping-small');
    ping.textContent = netPing === null ? '—' : netPing + " MS";
    let bar = document.createElement('div');
    bar.className = 'occupancy';
    let fill = uiElement('i', 'ui-online-renderServers-fill-i');
    fill.style.width = (100 * r.players) / r.capacity + '%';
    bar.append(fill);
    b.append(photo, name, count, meta, ping, bar);
    b.onclick = () => {
      chosen = r.id;
      renderServers();
      sound('equip');
    };
    root.append(b);
  }
  let r = servers.find((r) => r.id === chosen);
  $('start').disabled =
    onlineSelected && (!serverRules.joinable(r) || !socket || socket.readyState !== 1);
  $('start').innerHTML = 'JOIN SERVER <span class="ui-online-renderServers-span">↗</span>';
}
// Єдиний тип бою — офіційні мережеві сервери.
function switchMode() {
  $('onlinePanel').hidden = false;
  renderServers();
  if (window.resumeServerDirectory223) window.resumeServerDirectory223();
  else if (typeof connectList === 'function') connectList();
}
