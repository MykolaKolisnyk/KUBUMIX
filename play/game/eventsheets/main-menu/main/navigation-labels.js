// Підписи основної навігації.
'use strict';

for (const b of $('mainNav').querySelectorAll('button[data-page]')) {
  let title = {
    servers: 'PLAY',
    lobby: 'PROFILE',
    stats: 'STATS',
    options: 'OPTIONS',

  }[b.dataset.page];
  if (title) {
    let s = b.querySelector('span');
    if (s) s.textContent = title;
    b.title = title;
  }
}
