// Допоміжні функції меню.

'use strict';

const menuPlus = (() => {
  // Перелік карт у порядку каталогу; єдиний критерій — режим гри.
  function maps(modes, modeMaps, filter) {
    return modes.filter(m => filter === -1 || filter === m)
      .flatMap(m => (modeMaps[m] || []).map(map => ({ mode: m, map })));
  }
  function quickServer(servers, now = Date.now()) {
    return serverRules.quickServer(servers, now);
  }

  return Object.freeze({ maps, quickServer });
})();
