// Правила режиму «Битва»: центральна зона, її власник і командні очки за контроль.
'use strict';

// Розміри центральної зони залежать від карти n: половина сторони обмежена 6–16 блоками.
function battleBounds(n) {
  const half = Math.max(6, Math.min(16, Math.floor(n * 0.115)));
  return [Math.floor(n / 2) - half, Math.floor(n / 2) + half];
}
// Повертає номер команди, яка одноосібно контролює зону; -1 — порожньо, -2 — суперечка команд. Мертві, ще не розгорнуті та підземні учасники не враховуються.
function battleOwner(actors, n) {
  const [lo, hi] = battleBounds(n);
  let owner = -1;
  for (const a of actors) {
    if (
      !a ||
      a.dead ||
      a.awaitingDeployment ||
      a.team < 0 ||
      a.team > 3 ||
      !Number.isInteger(a.team) ||
      a.y < TERRAIN_SURFACE_HEIGHT - 0.1 ||
      a.x < lo ||
      a.x >= hi ||
      a.z < lo ||
      a.z >= hi
    )
      continue;
    if (owner >= 0 && owner !== a.team) return -2;
    owner = a.team;
  }
  return owner;
}
// Накопичує час безперервного контролю; за кожну повну секунду додає очко (до ліміту матчу). Зміна власника обнуляє лічильник часу.
function tickBattle(dt, actors, n, totals, clock, limit) {
  const owner = battleOwner(actors, n);
  if (clock.owner !== owner) {
    clock.owner = owner;
    clock.elapsed = 0;
  }
  if (owner < 0) return owner;
  clock.elapsed += Math.max(0, dt);
  while (clock.elapsed >= 1 - 1e-8) {
    clock.elapsed = Math.max(0, clock.elapsed - 1);
    totals[owner] = Math.min(limit, totals[owner] + 1);
  }
  return owner;
}


;

function tickBattleMode(dt) {
    if (battleLocal !== scores) {
      battleLocal = scores;
      battleClock = { owner: -1, elapsed: 0 };
    }
    tickBattle(dt, [player, ...bots], N, scores, battleClock, modes[modeIndex].limit);
  }

function finishBattleMode() {
  if (Math.max(...scores) >= modes[1].limit) finish(scores[player.team] >= modes[1].limit);
}
