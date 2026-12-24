// Вступний екран режиму гри.

'use strict';

const modeIntro = (() => {
  const duration = 5000;
  const panel = document.createElement('div');
  panel.id = 'modeIntro';
  panel.hidden = true;
  panel.setAttribute('role', 'status');
  const symbol = document.createElement('div');
  symbol.className = 'modeIntroIcon';
  const content = document.createElement('div');
  content.className = 'modeIntroContent';
  const title = document.createElement('strong');
  const description = document.createElement('span');
  title.className = 'modeIntroTitle';
  description.className = 'modeIntroDescription';
  content.append(title, description);
  const timer = document.createElement('div');
  timer.className = 'modeIntroTimer';
  timer.setAttribute('aria-hidden', 'true');
  const fill = document.createElement('i');
  timer.append(fill);
  panel.append(symbol, content, timer);
  $('hud').append(panel);
  let lastRound = null,
    shown = false,
    until = 0;
  function hide() {
    if (!panel.hidden) {
      panel.hidden = true;
      panel.classList.remove('modeIntroActive');
    }
    until = 0;
  }
  function reset() {
    hide();
    shown = false;
    lastRound = null;
  }
  function tick(now, s) {
    if (s.state === 'menu' || !s.online || s.range) {
      reset();
      return;
    }
    if (Number.isSafeInteger(s.round) && lastRound !== s.round) {
      lastRound = s.round;
      shown = false;
      hide();
    }
    const ready =
      ['play', 'chat'].includes(s.state) &&
      s.player &&
      !s.player.dead &&
      !s.player.awaitingDeployment &&
      !s.loading &&
      !s.warmup &&
      !s.ended &&
      !s.range &&
      !s.hudHidden;
    if (!ready) {
      hide();
      return;
    }
    if (shown) {
      if (until && now >= until) hide();
      return;
    }
    const item = gameModeDefinitions[s.mode]?.intro;
    if (!item) return;
    shown = true;
    until = now + duration;
    const uk = s.language === 'uk';
    title.textContent = item[uk ? 0 : 2];
    description.textContent = item[uk ? 1 : 3];
    symbol.replaceChildren(window.createGameIcon(item[4]));
    const infected = s.mode === 5;
    const teamColor = teamUiColor(infected ? Number(!!s.player.zombie) : s.player.team, infected);
    panel.style.setProperty('--mode-intro-team', teamColor || 'rgba(0,0,0,.4)');
    panel.style.setProperty('--mode-intro-duration', duration + 'ms');
    panel.dataset.mode = String(s.mode);
    panel.hidden = false;
    // Commit the inactive state before replaying the shared CSS animation.
    void panel.offsetWidth;
    panel.classList.add('modeIntroActive');
  }
  return { tick, reset };
})();
const modeIntroJoin = startOnline;
startOnline = function (m) {
  modeIntro.reset();
  return modeIntroJoin(m);
};
const modeIntroMenu = menu;
menu = function () {
  modeIntro.reset();
  return modeIntroMenu();
};
const modeIntroFrame = frame;
frame = function (now) {
  modeIntroFrame(now);
  modeIntro.tick(now, {
    state,
    player,
    online: netActive,
    round: serverRound,
    mode: modeIndex,
    language: gameLanguage,
    loading: resourceLoadingInProgress,
    warmup: onlineWarmup(),
    ended: netActive && netEnded,
    range: !!window.studioRangeSession,
    hudHidden: $('hud').hidden
  });
};
