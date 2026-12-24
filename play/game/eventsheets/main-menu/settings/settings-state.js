// Налаштування, валідація, збереження та FOV.

'use strict';

// Сенсорний профіль не змінює параметри миші й клавіш.
const touchControlDefaults = Object.freeze({
  touchSensitivity: 1,
  touchAimSensitivity: 1,
  touchInvertX: false,
  touchInvertY: false,
  touchAimToggle: false,
  touchCrouchToggle: false,
  touchButtonScale: 1,
  touchOpacity: 0.8
});
const defaultGameSettings = {
  ...touchControlDefaults,
  musicVolume: 0.35,
  menuUiVolume: 0.8,
  menuMusic: true,
  menuUiSounds: true,
  audio_combat: 1,
  audio_world: 1,
  audio_feedback: 1,
  aimToggle: false,
  crouchToggle: false,
  autoReload: true,
  mouseSmoothing: 0,
  fpsLimit: 0,
  showOnlineIndicator: false,
  ssaa: 1.25,
  shadowQuality: 1024,
  hudScale: 1,
  minimapOpacity: 0.91,
  minimapSize: 1,
  allyHealthBars: true,
  visualSounds: false,
  largeText: false,
  colorblindPalette: 'standard',
  autoPickup: false,
  leftHand: false,
  colorblindTeams: false,
  highContrastMarkers: false,
  fov: 70,
  aimSensitivity: 1,
  invertY: false,
  invertX: false,
  brightness: 1,
  minimap: true,
  minimapRotate: false,
  minimapZoom: 1,
  damageNumbers: true,
  allyMarkers: true,
  enemyMarkers: true,
  markerNameDistance: 120,
  allyMarkerOpacity: 1,
  enemyMarkerOpacity: 1,
  reticleLength: 6,
  reticleThickness: 2,
  reticleGap: 3,
  reticleOutline: true,
  reticleDynamic: true,
  bloodEffects: true,
  spectatorPrev: 'KeyQ',
  spectatorNext: 'KeyE',
  deathPrev: 'KeyA',
  deathNext: 'KeyD'
};
let cfg = {
  ...defaultGameSettings,
  showHUD: true,
  crosshairStyle: 'cross',
  sensitivity: 1,
  volume: 0.45,
  quality: 1,
  fog: true,
  textures: true,
  effects: true,
  snow: true,
  snowDensity: 1,
  muzzleSmoke: true,
  viewDistance: 68,
  renderScale: 1
};
// Єдина валідація графічних параметрів незалежно від форми налаштувань.
function graphicsNumber(value, fallback) {
  return (typeof value === 'number' || (typeof value === 'string' && value.trim() !== '')) &&
    Number.isFinite(Number(value)) ? Number(value) : fallback;
}
function graphicsQuality(value) {
  const n = graphicsNumber(value, 1);
  return [0, 1, 2, 3].includes(n) ? n : 1;
}
function normalizeGraphics(settings) {
  // Вилучені параметри старих профілів не повинні впливати на клієнт.
  delete settings.reduceFlashes;
  delete settings.reduceShake;
  delete settings.viewmodelFov;
  settings.quality = graphicsQuality(settings.quality);
  // Старе shadowQuality=0 означало автоматичний режим; старий незалежний перемикач розрізняє цей формат.
  if (Object.hasOwn(settings, 'shadows')) {
    if (settings.shadows === false) settings.shadowQuality = 0;
    else if (graphicsNumber(settings.shadowQuality, 0) === 0)
      settings.shadowQuality = [512, 1024, 2048, 4096][settings.quality];
    delete settings.shadows;
  }
  settings.showOnlineIndicator = indicatorEnabled(settings.showOnlineIndicator);
  for (const [key, choices, fallback] of [
    ['ssaa', [1, 1.1, 1.25, 1.4, 1.5], defaultGameSettings.ssaa],
    ['shadowQuality', [0, 512, 1024, 2048, 4096], defaultGameSettings.shadowQuality],
    ['fpsLimit', [0, 30, 60, 120, 144], 0]
  ]) {
    const value = graphicsNumber(settings[key], fallback);
    settings[key] = choices.includes(value) ? value : fallback;
  }
  settings.renderScale = Math.max(0.5, Math.min(1, graphicsNumber(settings.renderScale, 1)));
  settings.viewDistance = Math.max(24, Math.min(120, graphicsNumber(settings.viewDistance, 68)));
}
// Діагностику показують лише явно ввімкнені налаштування.
function indicatorEnabled(value) {
  return value === true || value === 1 || value === 'true' || value === '1';
}
// Налаштування могли бути збережені старим або іншим пристроєм.
function normalizeTouchControls(settings) {
  for (const [key, min, max] of [
    ['touchSensitivity', 0.25, 3],
    ['touchAimSensitivity', 0.25, 3],
    ['touchButtonScale', 0.75, 1.4],
    ['touchOpacity', 0.35, 1]
  ]) settings[key] = Math.max(min, Math.min(max, graphicsNumber(settings[key], touchControlDefaults[key])));
  for (const key of ['touchInvertX', 'touchInvertY', 'touchAimToggle', 'touchCrouchToggle'])
    settings[key] = indicatorEnabled(settings[key]);
}
function setAntialiasing(value) {
  cfg.ssaa = graphicsNumber(value, defaultGameSettings.ssaa);
  normalizeGraphics(cfg);
  resetAdaptiveResolution();
  resize();
}
function setShadowQuality(value) {
  cfg.shadowQuality = graphicsNumber(value, defaultGameSettings.shadowQuality);
  normalizeGraphics(cfg);
  resetShadow();
  dirty = true;
}
function setGraphicsQuality(value) {
  cfg.quality = graphicsQuality(value);
  // Новий пресет оновлює матеріали й стан тіней у всіх формах налаштувань.
  resetAdaptiveResolution();
  resetShadow();
  dirty = true;
  resize();
}
let xp = 0;
try {
  const previous = JSON.parse(accountStore.getItem('settings') || '{}') || {};
  cfg = { ...cfg, ...previous };
  // Старі профілі більше не містять вибору ракурсу.
  delete cfg.cameraView;
  cfg.invertX = indicatorEnabled(cfg.invertX);
  cfg.invertY = indicatorEnabled(cfg.invertY);
  if (Object.hasOwn(previous, 'shadows') && !Object.hasOwn(previous, 'shadowQuality')) cfg.shadowQuality = 0;
  // Відсутні параметри лишаються вимкненими; явно збережений вибір зберігається.
  cfg.showOnlineIndicator = indicatorEnabled(previous.showOnlineIndicator);
  if (!Object.hasOwn(previous, 'colorblindPalette'))
    cfg.colorblindPalette = cfg.colorblindTeams ? 'general' : 'standard';
  if (!['standard', 'general', 'protan', 'deutan', 'tritan'].includes(cfg.colorblindPalette))
    cfg.colorblindPalette = 'standard';
  cfg.colorblindTeams = cfg.colorblindPalette !== 'standard';
  for (const [key, fallback] of [
    ['volume', 0.45],
    ['musicVolume', 0.35],
    ['menuUiVolume', 0.8],
    ['audio_combat', 1],
    ['audio_world', 1],
    ['audio_feedback', 1]
  ]) {
    const v = cfg[key];
    cfg[key] =
      v === null || v === undefined || v === '' || typeof v === 'boolean' || !Number.isFinite(Number(v))
        ? fallback
        : Math.max(0, Math.min(1, Number(v)));
  }
  if (!Object.hasOwn(previous, 'snow')) cfg.snow = cfg.effects !== false;
  for (const [k, min, max] of [
    ['mouseSmoothing', 0, 0.8],
    ['hudScale', 0.75, 1.5],
    ['minimapOpacity', 0.2, 1],
    ['minimapSize', 0.65, 1.5],
    ['fov', 55, 95],
    ['aimSensitivity', 0.25, 2],
    ['brightness', 0.6, 1.4],
    ['minimapZoom', 1, 3],
    ['markerNameDistance', 5, 120],
    ['allyMarkerOpacity', 0.2, 1],
    ['enemyMarkerOpacity', 0.2, 1],
    ['reticleLength', 2, 14],
    ['reticleThickness', 1, 5],
    ['reticleGap', 0, 12]
  ])
    cfg[k] = Number.isFinite(Number(cfg[k])) ? Math.max(min, Math.min(max, Number(cfg[k]))) : defaultGameSettings[k];
  for (const k of ['spectatorPrev', 'spectatorNext', 'deathPrev', 'deathNext'])
    if (!isValidBindingKey(cfg[k]) || ['Space', 'Enter'].includes(cfg[k])) cfg[k] = defaultGameSettings[k];
  if (cfg.spectatorPrev === cfg.spectatorNext) {
    cfg.spectatorPrev = defaultGameSettings.spectatorPrev;
    cfg.spectatorNext = defaultGameSettings.spectatorNext;
  }
  if (cfg.deathPrev === cfg.deathNext) {
    cfg.deathPrev = defaultGameSettings.deathPrev;
    cfg.deathNext = defaultGameSettings.deathNext;
  }
  cfg.snowDensity = Number.isFinite(Number(cfg.snowDensity))
    ? Math.max(0.25, Math.min(1, Number(cfg.snowDensity)))
    : 1;
  xp = progression.normalize(accountStore.getItem('xp'));
} catch {}
normalizeGraphics(cfg);
normalizeTouchControls(cfg);
// Відзначаємо стандартні/нормалізовані поля як початковий вигляд, без запису на сервер.
accountStore.seedAccountSettingsView?.(JSON.stringify(cfg));
// Синхронізуємо ефект диму для всіх заставок після читання профілю.
function syncWallpaperEffects() {
  document.documentElement.toggleAttribute('data-wallpaper-effects-off', cfg.effects === false);
}
syncWallpaperEffects();
applyAccessibility();
function syncBrightness() {
  canvas.style.setProperty('--scene-brightness', String(cfg.brightness ?? 1));
}
syncBrightness();
function save() {
  syncWallpaperEffects();
  try {
    accountStore.setItem('xp', xp);
    accountStore.setItem('settings', JSON.stringify(cfg));
  } catch {}
}
