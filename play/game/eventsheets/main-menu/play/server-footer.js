// Підказка обраного сервера та синхронізація кнопки приєднання.
'use strict';

const launchInfo = document.createElement('span');
launchInfo.className = 'launch-infoEquipmentRuntime';
document.querySelector('#menu .footright').prepend(launchInfo);
const syncEquipmentRuntime = syncFooter;
syncFooter = function () {
  syncEquipmentRuntime();
  const r = servers.find((x) => x.id === chosen),
    onPlay = page === 'servers';
  launchInfo.hidden = !onPlay;
  if (onPlay) {
    launchInfo.textContent = r
      ? getServerMapName(r) + ', ' +
        (r.players == null ? "UNCONFIRMED" : r.players + '/' + r.capacity + " PLAYERS")
      : "SELECT A SERVER";
    // Порожній офіційний сервер не є локальним хостом гравця.
    $('start').textContent = 'JOIN SERVER';
    $('start').setAttribute('aria-label', $('start').textContent);
  } else launchInfo.textContent = '';
};
const navigateBeforeServerFooter = go;
go = function (p) {
  let out = navigateBeforeServerFooter(p);
  syncFooter();
  return out;
};
syncFooter();
