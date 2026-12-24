// Розбиття списків на сторінки.

'use strict';

(() => {
  const make = (tag, cls, txt) => {
    let n = document.createElement(tag);
    n.className = cls || 'menuPagination' + tag[0].toUpperCase() + tag.slice(1);
    if (txt) n.textContent = txt;
    return n;
  };

  for (const id of ['maps', 'servers', 'weaponList', 'skinList', 'premiumSkins', 'history']) {
    const list = $(id);
    if (!list) continue;
    list.classList.add('scrollList');
    list.tabIndex = 0;
    list.setAttribute(
      'aria-label',
      {
        maps: 'Maps',
        servers: 'Available servers',
        weaponList: 'Weapons',
        skinList: 'Finishes',
        premiumSkins: 'Finishes',
        history: 'Match history'
      }[id]
    );
  }

  document.querySelector('.release-note')?.remove();
  const nav = $('mainNav');
  for (let b of nav.children) {
    b.title = b.textContent.trim();
  }
  go('servers');
})();
