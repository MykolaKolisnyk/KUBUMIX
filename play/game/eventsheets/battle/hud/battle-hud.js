// Таймер, рахунок команд, очікування та початок онлайн-матчу.

'use strict';

const matchBattleHud = document.createElement('div');
matchBattleHud.id = 'matchBattleHud';
$('hud').append(matchBattleHud);
function onlinePreparationLabel(mode, phase) {
  const def = gameModeDefinitions[mode];
  return gameText(...((phase === 'countdown' ? def?.countdown : def?.waiting) || ['WAITING FOR PLAYERS','ОЧІКУВАННЯ ГРАВЦІВ']));
}
let hudKeyBattleHud = '';

// Єдине джерело часу для HUD: актуальний стан поточного режиму.
function battleHudClock() {
  return modeIndex === 5 ? infectionTimer()
    : serverRules.clock(modeIndex === 3 || modeIndex === TRAINING_MODE_ID ? matchElapsed : time);
}
const hudBattleHud = updateHUD;
updateHUD = function () {
  hudBattleHud();
  if (!player) return;
  const warmup = onlineWarmup(), start = (modeIndex === 5 && !infectionRoundStarted) || (modeIndex === 3 && wave === 0),
    scored = [0, 1, 2].includes(modeIndex);
  setHudText($('timer'), netActive || start ? '' : scored ? '/ ' + gameScoreLimit() : battleHudClock());
  if (warmup) {
    const count = netActive ? onlineReadyPlayers + '/' + onlineMinPlayers : '',
      phase = onlineRoundPhase,
      heading = onlinePreparationLabel(modeIndex, phase),
      clock = phase === 'countdown' ? serverRules.clock(onlineStartCountdown) : count,
      key = [heading, count, clock, gameLanguage].join('|');
    if (hudKeyBattleHud !== key) {
      hudKeyBattleHud = key;
      matchBattleHud.classList.remove('limitMode', 'infectionMode');
      matchBattleHud.classList.add('warmupMode');
      const label = document.createElement('span'),
        value = document.createElement('span');
      label.className = 'goalBattleHud';
      label.textContent = heading;
      value.className = 'clockBattleHud';
      value.textContent = clock;
      matchBattleHud.replaceChildren(label, value);
      if (netActive && phase === 'countdown') {
        const ready = document.createElement('span');
        ready.className = 'warmupPlayers';
        ready.textContent = count;
        matchBattleHud.append(ready);
      }
    }
    return;
  }
  // Підготовка зараження відображається у верхньому HUD матчу, а не в нижньому банері режиму.
  if (start) {
    const heading = modeIndex === 5
        ? labelGameModes('INFECTION IN', 'ЗАРАЖЕННЯ ЧЕРЕЗ')
        : labelGameModes('FIRST WAVE IN', 'ПЕРША ХВИЛЯ ЧЕРЕЗ'),
      clock = serverRules.clock(modeIndex === 5 ? MODE_START_DELAY_SECONDS - matchElapsed : waveWait),
      key = ['mode-start', heading, clock, gameLanguage].join('|');
    if (hudKeyBattleHud !== key) {
      hudKeyBattleHud = key;
      matchBattleHud.classList.remove('limitMode', 'infectionMode');
      matchBattleHud.classList.add('warmupMode');
      const label = document.createElement('span'), value = document.createElement('span');
      label.className = 'goalBattleHud';
      label.textContent = heading;
      value.className = 'clockBattleHud';
      value.textContent = clock;
      matchBattleHud.replaceChildren(label, value);
    }
    return;
  }
  matchBattleHud.classList.remove('warmupMode');
  let goal = window.studioRangeSession
    ? ''
    : modeIndex === 3
      ? (gameLanguage === 'uk' ? 'ХВИЛЯ ' : 'WAVE ') + wave
      : modeIndex === TRAINING_MODE_ID
        ? 'BLOCKS ' + builds
        : '';
  let tick = [0, 1, 2].includes(modeIndex)
      ? String(gameScoreLimit())
      : netActive
        ? ''
        : battleHudClock(),
    count = modeIndex === 3 || modeIndex === TRAINING_MODE_ID ? 0 : modes[modeIndex].teams;
  let values =
    modeIndex === 5
      ? liveInfectionCounts()
      : scores;
  if (modeIndex === 5 && infectionRoundStarted) tick = infectionTimer();
  let key = [
    modeIndex,
    goal,
    tick,
    player.team,
    !!player.zombie,
    ...values,
    count,
    gameLanguage,
    cfg.colorblindTeams,
    cfg.colorblindPalette
  ].join('|');
  if (key !== hudKeyBattleHud) {
    hudKeyBattleHud = key;
    let team = (i) => {
      let e = document.createElement('span');
      e.className =
        'teamBattleHud' +
        ((modeIndex === 5 ? Number(!!player.zombie) : player.team) === i ? ' selfBattleHud' : '');
      e.style.setProperty(
        '--t',
        teamUiColor(i, modeIndex === 5)
      );
      let sq = uiElement('i', 'ui-battleHud-team-sq-i');
      if (cfg.colorblindTeams === true) {
        sq.classList.add('teamAccessibilitySymbol');
        sq.textContent = teamAccessibilitySymbol(i);
      }
      e.append(sq, document.createTextNode(String(values[i] || 0)));
      return e;
    };
    let parts = count === 2 ? [team(0), team(1)] : Array.from({ length: count }, (_, i) => team(i));
    if (goal) {
      let g = document.createElement('span');
      g.className = 'goalBattleHud';
      g.textContent = goal;
      parts.splice(Math.min(1, parts.length), 0, g);
    }
    if (tick) {
      let c = document.createElement('span');
      c.className = 'clockBattleHud';
      c.textContent = tick;
      if ([0, 1, 2].includes(modeIndex)) {
        c.classList.add('limitBattleHud');
        parts.splice(Math.floor(count / 2), 0, c);
      } else if (modeIndex === 5) {
        parts.splice(Math.floor(count / 2), 0, c);
      } else parts.push(c);
    }
    matchBattleHud.classList.toggle('limitMode', [0, 1, 2].includes(modeIndex));
    matchBattleHud.classList.toggle('infectionMode', modeIndex === 5);
    matchBattleHud.style.setProperty('--teamCount', String(count / 2));
    matchBattleHud.replaceChildren(...parts);
  }
};

