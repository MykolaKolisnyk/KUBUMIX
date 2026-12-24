// Реєстр публічних режимів; ID 4 зарезервовано і не надаємо його гравцям.
'use strict';
const PUBLIC_MODE_IDS = Object.freeze([0,1,2,3,5]);
const TRAINING_MODE_ID = -1;
const gameModeDefinitions = Object.create(null);
const modes = [], modeLabels = [], mapsByGameMode = [];
function registerGameMode(id, mode) {
  if (!PUBLIC_MODE_IDS.includes(id) || gameModeDefinitions[id]) throw Error('Invalid mode: '+id);
  gameModeDefinitions[id] = mode;
  modes[id] = mode.config;
  modeLabels[id] = mode.labels;
  mapsByGameMode[id] = mode.maps;
}
// Полігон редактора — не ігровий режим і не доступний у мережевих кімнатах.
modes[TRAINING_MODE_ID] = {name:'Training range',desc:"WEAPON TESTING",limit:0,teams:1};
modeLabels[TRAINING_MODE_ID] = ["TRAINING RANGE","ПОЛІГОН"];
