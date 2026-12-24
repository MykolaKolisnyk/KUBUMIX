// Базове меню та початкове налаштування інтерфейсу.

'use strict';

function help() {
  modal(
    'CONTROLS',
    "<p class=\"ui-game-help-p\">WASD — MOVE, SHIFT — SPRINT, SPACE — JUMP<br>MOUSE — LOOK, LMB — FIRE / ACTION<br>RMB — AIM<br>1–4 / Q — EQUIPMENT, R — RELOAD<br>1 — TEAM BLOCKS (LMB PLACES ONLY)<br>2 — SELECTED KNIFE / SHOVEL, 3 — PRIMARY, 4 — PISTOL, E — CLASS ABILITY, G — SELECTED GRENADE<br>Q — SPECIAL EQUIPMENT, CTRL — CROUCH, TAB — SCOREBOARD<br>ESC — PAUSE, F9 — FULLSCREEN</p><p class=\"ui-game-help-p\">TIP: BREAK WALLS TO OPEN A PASSAGE OR BUILD COVER. THE BOTTOM LAYER IS PROTECTED.</p>",
    [["UNDERSTOOD", closeModal, true]]
  );
}
function renderChoices() {
  // Карта і режим матчу надходять від офіційного сервера; полігон має власний режим.
  if (modeIndex !== TRAINING_MODE_ID && !PUBLIC_MODE_IDS.includes(modeIndex)) modeIndex = PUBLIC_MODE_IDS[0];
  if (modeIndex !== TRAINING_MODE_ID && !mapsByGameMode[modeIndex].includes(mapIndex)) mapIndex = mapsByGameMode[modeIndex][0];
}
$('start').onclick = () => requestJoin(chosen);

$('help').onclick = help;
renderChoices();
palette = blockPalette();
menu();
