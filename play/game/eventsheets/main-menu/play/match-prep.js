// Підготовка матчу.

'use strict';

let prepBusy = false;
function visibleServers(items) {
  const m = $('serverModeFilter').value;
  return items.filter(r => r.official === true && (!m || String(r.mode) === m));
}
for (let [i, m] of modes.entries()) {
  if (i > 1) continue;
  let o = document.createElement('option');
  o.value = i;
  o.textContent = m.name;
  $('serverModeFilter').append(o);
}
const renderBeforeFilters = renderServers;
renderServers = function () {
  let shown = visibleServers(servers);
  if (!shown.some((r) => r.id === chosen))
    chosen = shown.find((r) => serverRules.joinable(r))?.id || null;
  renderBeforeFilters();
  if (servers.length && !shown.length) {
    let e = document.createElement('div');
    e.className = 'emptyservers';
    e.textContent = "NO SERVERS FOR THIS MODE.";
    $('servers').append(e);
  }
};

function prepareMatch(room) {
  if (prepBusy || resourceLoadingInProgress || !room || !serverRules.joinable(room)) return;
  return requestJoin(room.id);
}

$('start').onclick = () => {
  unlockAudio();
  if (page !== 'servers') {
    go('servers');
    return;
  }
  if (onlineSelected) {
    let r = servers.find((r) => r.id === chosen);
    if (r && socket?.readyState === 1 && serverRules.joinable(r)) prepareMatch(r);
  }
};
renderServers();
