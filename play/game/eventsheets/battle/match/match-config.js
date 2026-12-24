// Команди, їх оформлення та правила режимів матчу.

'use strict';

// Команди, кольори, символи та доступність.

const teams = [
  { name: 'BLUE', col: [0.12, 0.4, 0.96], hex: '#6bb6ff' },
  { name: 'RED', col: [0.94, 0.15, 0.12], hex: '#ff7869' },
  { name: 'GREEN', col: [0.25, 0.65, 0.34], hex: '#7ade8e' },
  { name: 'YELLOW', col: [0.83, 0.65, 0.19], hex: '#f5cd63' }
];
const originalTeams = teams.map((t) => ({ col: t.col.slice(), hex: t.hex })),
  accessibleTeamPalette = ['#40a9ef', '#ee931b', '#bc72df', '#f5f2ce'],
  teamAccessibilitySymbols = ['●', '▲', '■', '◆'];
// Палітра UI навмисно незалежна від кольорів 3D-матеріалів.
function teamUiColor(index, infected = false) {
  return teams[infected && index === 1 && cfg.colorblindTeams !== true ? 2 : index]?.hex;
}
function infectedUiMode(mode = modeIndex) {
  return mode === 3 || mode === 5;
}
function actorUiTeam(actor, mode = modeIndex) {
  return infectedUiMode(mode) && typeof actor?.zombie === 'boolean'
    ? Number(actor.zombie)
    : actor?.team;
}
function actorUiColor(actor, mode = modeIndex) {
  return teamUiColor(actorUiTeam(actor, mode), infectedUiMode(mode));
}
function teamAccessibilitySymbol(team) {
  return teamAccessibilitySymbols[team] || '○';
}
const colorblindPalettes = {
  general: accessibleTeamPalette,
  protan: ['#56b4e9', '#e69f00', '#cc79a7', '#f0e442'],
  deutan: ['#0072b2', '#e69f00', '#cc79a7', '#f0e442'],
  tritan: ['#008c95', '#e05c48', '#a887d8', '#f8dbad']
};
function activeTeamPalette() {
  return colorblindPalettes[cfg.colorblindPalette] || accessibleTeamPalette;
}
function setTeamPalette(enabled) {
  for (let i = 0; i < teams.length; i++) {
    const hex = activeTeamPalette()[i],
      col = [1, 3, 5].map((j) => parseInt(hex.slice(j, j + 2), 16) / 255);
    teams[i].hex = enabled ? hex : originalTeams[i].hex;
    teams[i].col = enabled ? col : originalTeams[i].col.slice();
  }
}
function applyAccessibility() {
  setTeamPalette(cfg.colorblindTeams === true);
  document.documentElement.dataset.teamSymbols = cfg.colorblindTeams === true ? 'on' : 'off';
  document.documentElement.dataset.contrastMarkers = cfg.highContrastMarkers === true ? 'on' : 'off';
  const root = document.documentElement;
  for (const [key, val] of [
    ['--hud-scale', cfg.hudScale ?? 1],
    ['--minimap-opacity', cfg.minimapOpacity ?? 0.91],
    ['--minimap-size', cfg.minimapSize ?? 1]
  ])
    root.style?.setProperty(key, String(val));
  root.dataset.largeText = cfg.largeText ? 'on' : 'off';
  // Масштаб HUD/мінімапи може змінити її розташування без зміни розміру в CSS-пікселях.
  if (typeof scheduleBattleHudLayout === 'function') scheduleBattleHudLayout();
  if (!cfg.visualSounds) document.getElementById?.('visualSoundCuePanel')?.remove();
}
function updateAccessibility() {
  const changed = teams.some(
    (t, i) => t.hex !== (cfg.colorblindTeams === true ? activeTeamPalette()[i] : originalTeams[i].hex)
  );
  applyAccessibility();
  if (!changed) return;
  palette = blockPalette();
  dirty = true;
  terrainBakeState.map = -1;
  radarInvalidate();
  radarKey = '';
  for (const b of bodies) {
    deadMesh.delete(b);
    if (b.localActorAppearance && !b.zombie) {
      const old = b.localActorAppearance,
        raw = rigPalette(b.outfit || 0, b.team, false);
      b.localActorAppearance = {
        ...old,
        ...classPalette(raw, b.localClassRole),
        helmetOn: old.helmetOn,
        vestOn: old.vestOn,
        helmetType: old.helmetType,
        vestType: old.vestType
      };
    }
  }
  if (player && ['play', 'chat', 'pause', 'spectate'].includes(state)) updateHUD();
}

// Режими гри та початкові дані цілей.

const bases = [
    [7, 7],
    [49, 49],
    [49, 7],
    [7, 49]
  ],
  points = [[28, 28]];
