// Спільні елементи інтерфейсу спорядження та лічильник балансу.
'use strict';

const nodeEquipmentCatalog = (tag, txt, cls) => {
  let n = document.createElement(tag);
  if (txt !== undefined) n.textContent = txt;
  n.className = cls || 'equipmentCatalog' + tag[0].toUpperCase() + tag.slice(1);
  return n;
};
function buttonEquipmentCatalog(txt, fn, disabled = false) {
  let b = nodeEquipmentCatalog('button', txt, 'eco-buttonEquipmentCatalog');
  b.type = 'button';
  b.onclick = fn;
  b.disabled = disabled;
  return b;
}
const walletBadge = nodeEquipmentCatalog('button', '', 'player-wallet-badge');
walletBadge.id = 'player-wallet-badge';
walletBadge.onclick = () => go('shop');
document.querySelector('#menu .topbar').append(walletBadge);
