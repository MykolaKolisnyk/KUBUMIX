// Зведення про стан сервера.

'use strict';
(() => {
  const pane = $('onlinePanel').firstElementChild,
    legend = pane.querySelector('.legacyServerBrowserLegend');
  legend.textContent = '';
  const summary = document.createElement('div');
  summary.className = 'serverSummaryLayout-summary';
  summary.setAttribute('aria-live', 'polite');
  pane.insertBefore(summary, pane.querySelector('.serverhead'));
  const syncServerSummary = syncFooter;
  syncFooter = function () {
    syncServerSummary();
    if (!onlineSelected) return;
    let pub = servers.filter((r) => r.official && r.players >= 0 && Date.now() - (r.seen || 0) < 90000),
      active = pub.filter((r) => r.players > 0).length,
      n = pub.reduce((a, r) => a + (r.players || 0), 0);
    let s = n + ' players confirmed, ' + active + ' active battles';
    if (summary.textContent !== s) summary.textContent = s;
  };
})();
