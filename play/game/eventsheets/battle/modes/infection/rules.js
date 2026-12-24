// Режими бою, правила зараження, відродження і завершення раунду.

'use strict';

// Режими гри та їх конфігурація.

let arenaGameModes = null,
  infectionRoundStarted = false,
  infectionEnd = null;
function labelGameModes(en, uk) {
  return gameLanguage === 'uk' ? uk : localize(en);
}
function infectedGameModes(e) {
  forgetLocalAssistActor(e);
  e.team = 1;
  e.zombie = true;
  e.infectedKind = 'walker';
  equipProtection(e, 'none', 'none', 0);
  e.hp = 3000;
  e.maxHp = 3000;
  e.dead = 0;
  e.shot = 0.5;
  e.path = [];
  e.target = null;
  if (e === player) {
    slot = 4;
    reload = 0;
    cancelAimOnEquip();
  }
}
function initMode() {
  arenaGameModes = player;
  infectionRoundStarted = false;
  infectionEnd = null;
  if (modeIndex === 5) {
    for (const e of [player, ...bots]) {
      e.team = 0;
      e.zombie = false;
      delete e.infectedAppearance;
      delete e.infectedTeam;
      delete e.infectedKind;
    }
    time = Math.min(time, 300);
  }
}
const deployGameModes = selectTeam;
selectTeam = function (t) {
  if (!netActive && [3, 5].includes(modeIndex)) t = 0;
  const r = deployGameModes(t);
  if (!netActive && player && arenaGameModes !== player) {
    initMode();
  }
  return r;
};
registerDamageLayer(
  'game-modes',
  (damageGameModes) =>
    function (e, d, a) {
      if (
        !netActive &&
        modeIndex === 5 &&
        infectionRoundStarted &&
        e &&
        !e.dead &&
        shieldLeft(e) <= 0 &&
        a?.zombie &&
        !a.dead &&
        !e.zombie
      ) {
        infectedGameModes(e, a);
        a.maxHp = Math.max(3000, Number(a.maxHp) || 3000) + 500;
        a.hp = Math.min(a.maxHp, (Number(a.hp) || 0) + 500);
        return;
      }
      const r = damageGameModes(e, d, a);
      if (!netActive && modeIndex === 5 && e?.dead) e.dead = 999999;
      return r;
    }
);
function resultGameModes(infectedWin) {
  const team = infectedWin ? 1 : 0;
  scores[team] = Math.max(...scores) + 1;
  finish(player.team === team);
}
window.addEventListener(
  'keydown',
  (e) => {
    if (
      state === 'play' &&
      modeIndex === 5 &&
      player?.zombie &&
      ['KeyG', 'KeyR', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'].includes(e.code)
    ) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },
  true
);
const equipGameModes = equip;
equip = function (n, ...args) {
  if (modeIndex === 5 && player?.zombie) return;
  return equipGameModes(n, ...args);
};
const upd = update;
update = function (dt) {
  if (netActive || !player) return upd(dt);
  if (arenaGameModes !== player) initMode();
  if (modeIndex === 5 && player.zombie) {
    slot = 4;
    aim = false;
    reload = 0;
  }
  upd(dt);
  if (state !== 'play' && state !== 'chat' && state !== 'spectate') return;
  if (modeIndex === 5) {
    if (!infectionRoundStarted && matchElapsed >= MODE_START_DELAY_SECONDS) {
      const b = [player, ...bots].filter((b) => !b.dead && !b.awaitingDeployment && b.hp > 0);
      if (b.length) {
        infectionRoundStarted = true;
        infectedGameModes(b[Math.floor(Math.random() * b.length)]);
      }
    }
    if (infectionRoundStarted) {
      const live = [player, ...bots].filter((e) => !e.dead && !e.awaitingDeployment && e.hp > 0),
        humans = live.some((e) => !e.zombie),
        zombies = live.some((e) => e.zombie),
        winner = !humans ? 1 : !zombies || matchElapsed >= 300 ? 0 : null;
      if (winner === null) {
        infectionEnd = null;
        return;
      }
      if (infectionEnd?.winner !== winner) infectionEnd = { winner, at: matchElapsed };
      if (matchElapsed - infectionEnd.at >= 2.6) resultGameModes(winner === 1);
    }
  }
};
const menuGameModes = menu;
menu = function () {
  infectionRoundStarted = false;
  arenaGameModes = null;
  return menuGameModes();
};

if (typeof renderChoices === 'function') renderChoices();

const localModes = document.createElement('p');
localModes.className = 'localModes';
$('onlinePanel').append(localModes);
function networkModeNotice() {
  localModes.textContent = labelGameModes(
    "FIVE COMPETITIVE MODES ARE AVAILABLE ONLINE",
    "П’ЯТЬ БОЙОВИХ РЕЖИМІВ ДОСТУПНІ ОНЛАЙН"
  );
}
networkModeNotice();
document.addEventListener('change', (e) => {
  if (e.target.id === 'languageSelect') networkModeNotice();
});

// Правила режиму зараження.

function firstHit(targets, o, d, max, team) {
  return findFirstActorHit(targets, o, d, max);
}
const respawnInfectionRules = respawn;
respawn = function () {
  const infected = !netActive && modeIndex === 5 && player?.zombie;
  let r = respawnInfectionRules();
  if (infected) {
    player.hp = player.maxHp = Math.max(3000, player.maxHp || 3000);
    equipProtection(player, 'none', 'none', 0);
    slot = 4;
  }
  return r;
};
const grenadeInfectionRules = throwGrenade;
throwGrenade = function (...args) {
  if (modeIndex === 5 && player?.zombie) return;
  return grenadeInfectionRules(...args);
};
