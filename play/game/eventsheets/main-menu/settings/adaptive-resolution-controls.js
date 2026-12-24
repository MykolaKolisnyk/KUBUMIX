// Налаштування адаптивної роздільної здатності старої оболонки.

'use strict';
(() => {
  const create = (tag, cls, text) => {
    let e = document.createElement(tag);
    e.className = cls || 'adaptiveResolution' + tag[0].toUpperCase() + tag.slice(1);
    if (text) e.textContent = text;
    return e;
  };
  const general = document.querySelector('#page-options .legacyLobbySettingsPane'),
    row = create('label', 'legacyLobbySettingRow'),
    check = create('input');
  check.type = 'checkbox';
  check.checked = perf.auto;
  row.append(create('span', '', 'Adaptive resolution'), check);
  general.prepend(row);
  check.onchange = () => setAdaptiveResolution(check.checked);
  const hint = create('p', 'legacyLobbyNote', 'For slower GPUs: use low graphics + adaptive resolution.');
  general.append(hint);
  renderChoices();
})();
