// Контра: умова перемоги за кількістю вбивств.
'use strict';
function finishCounterMode() {
  if (Math.max(...scores) >= modes[0].limit) finish(scores[player.team] >= modes[0].limit);
}
