// Додатковий елемент налаштування адаптивної роздільності у бойовій формі.
'use strict';

const settingsPerf = settings;
settings = function (paused = false) {
  settingsPerf(paused);
  let row = document.createElement('div');
  row.className = 'setting';
  let lab = uiElement('label', 'ui-combatFeedback-lab-label');
  lab.textContent = gameLanguage === 'uk' ? "АДАПТИВНА РОЗДІЛЬНІСТЬ" : "ADAPTIVE RESOLUTION";
  let c = uiElement('input', 'ui-combatFeedback-c-input');
  c.type = 'checkbox';
  c.checked = perf.auto;
  c.onchange = () => setAdaptiveResolution(c.checked);
  row.append(lab, c);
  $('modalBody').append(row);
};

