// Індикатор влучання.

'use strict';

const hitMarkerElement = $('hitMarker'),
  hitMarkerPaths = hitMarkerElement.querySelectorAll('path');
const hitMarkerRanks = { hit: 1, head: 2, kill: 3 },
  hitMarkerTimes = { hit: 240, head: 280, kill: 330 };
const hitMarkerState = {
  kind: null,
  at: 0,
  until: 0,
  owner: null,
  life: null,
  round: null,
  lastFatal: null,
  lastFatalAt: -Infinity,
  lastAudioAt: -Infinity,
  geometry: ''
};
function hitMarkerCanShow() {
  return (
    !!player &&
    !player.dead &&
    !player.awaitingDeployment &&
    (!netActive || !netEnded) &&
    !document.hidden &&
    ['play', 'chat'].includes(state) &&
    !$('hud').hidden
  );
}
function clearHitMarker(reset = true) {
  if (!hitMarkerElement.hasAttribute('hidden')) {
    hitMarkerElement.setAttribute('hidden', '');
    hitMarkerElement.style.opacity = '0';
  }
  hitMarkerState.kind = null;
  hitMarkerState.until = 0;
  if (reset) {
    hitMarkerState.lastFatal = null;
    hitMarkerState.lastFatalAt = -Infinity;
    hitMarkerState.lastAudioAt = -Infinity;
  }
}
function syncHitMarkerLife() {
  const round = netActive ? serverRound : null,
    life = player?.spawn;
  if (hitMarkerState.owner !== player || hitMarkerState.life !== life || hitMarkerState.round !== round) {
    clearHitMarker();
    hitMarkerState.owner = player;
    hitMarkerState.life = life;
    hitMarkerState.round = round;
  }
}
function hitMarkerRadius(shape, gap, optical = false) {
  if (optical) return 10;

  if (shape === 'x') return Math.max(8, (Math.min(36, Math.max(2, Number(gap) || 3)) + 6) / Math.SQRT2 + 4);
  if (shape === 'circle' || shape === 'ringdot' || shape === 'ringcross' || shape === 'diamond') return 9;
  return 8;
}
function hitMarkerPath(r, length) {
  const v = (n) => Number(n.toFixed(2)),
    a = v(r),
    b = v(r + length);
  return `M${-b} ${-b}L${-a} ${-a} M${b} ${-b}L${a} ${-a} M${-b} ${b}L${-a} ${a} M${b} ${b}L${a} ${a}`;
}
function hitMarkerKind(e) {
  if (!e || e.source !== myId || e.target == null || e.target === myId) return null;
  if (e.type === 'kill') {
    if (Number.isFinite(e.killerTeam) && e.killerTeam === e.victimTeam && modeIndex !== 5) return null;
    return 'kill';
  }
  if (e.type !== 'hit') return null;
  return e.fatal135 === true || e.fatal135 === 1
    ? 'kill'
    : e.zone === 'head' || e.head === true
      ? 'head'
      : 'hit';
}
function confirmHitMarker(kind, target = null, now = performance.now(), quiet = false) {
  syncHitMarkerLife();
  if (!hitMarkerCanShow() || !hitMarkerRanks[kind]) return false;
  if (kind === 'kill' && target != null) {
    if (hitMarkerState.lastFatal === target && now - hitMarkerState.lastFatalAt < 100) return false;
    hitMarkerState.lastFatal = target;
    hitMarkerState.lastFatalAt = now;
  }

  if (now < hitMarkerState.until && hitMarkerRanks[kind] < hitMarkerRanks[hitMarkerState.kind]) return false;
  hitMarkerState.kind = kind;
  hitMarkerState.at = now;
  hitMarkerState.until = now + hitMarkerTimes[kind];
  hitMarkerElement.dataset.kind = kind;

  if (!quiet && (now - hitMarkerState.lastAudioAt >= 55 || kind === 'kill')) {
    sound('hitMarker', kind === 'kill' ? 0.18 : 0.12, kind);
    hitMarkerState.lastAudioAt = now;
  }
  tickHitMarker(now);
  return true;
}
function tickHitMarker(now) {
  syncHitMarkerLife();
  if (!hitMarkerCanShow()) {
    if (hitMarkerState.kind || !hitMarkerElement.hasAttribute('hidden')) clearHitMarker();
    return;
  }
  if (!hitMarkerState.kind || now >= hitMarkerState.until) {
    if (hitMarkerState.kind || !hitMarkerElement.hasAttribute('hidden')) clearHitMarker(false);
    return;
  }
  const optical = scopeVisible() || (slot <= 2 && firstPersonMotionState.ads > .72),
    shape = crossAiming.dataset.shape;
  if (cfg.showHUD === false) {
    hitMarkerElement.setAttribute('hidden', '');
    return;
  }
  const elapsed = Math.max(0, now - hitMarkerState.at),
    duration = hitMarkerTimes[hitMarkerState.kind];
  const progress = Math.min(1, elapsed / duration),
    fade = progress < 0.45 ? 1 : Math.pow(1 - (progress - 0.45) / 0.55, 1.15);
  const r = hitMarkerRadius(shape, crossGap, optical),
    length = hitMarkerState.kind === 'kill' ? 9 : 8;
  const path = hitMarkerPath(r, length);
  if (path !== hitMarkerState.geometry) {
    for (const p of hitMarkerPaths) p.setAttribute('d', path);
    hitMarkerState.geometry = path;
  }
  hitMarkerElement.style.opacity = String(Math.max(0, fade));
  hitMarkerElement.removeAttribute('hidden');
}
registerDamageLayer(
  'hit-marker',
  (hurtBeforeHitMarker) =>
    function (e, d, a) {
      const valid = !netActive && player && a === player && e && e !== player && !e.dead && d > 0;
      const hp = e?.hp,
        armor = e?.armor,
        helmet = e?.helmet,
        charges = e?.helmetCharges,
        head = hitContext?.zone === 'head' || hitContext?.head === true;
      const result = hurtBeforeHitMarker(e, d, a);
      if (
        valid &&
        (e.dead || e.hp < hp || e.armor < armor || (helmet && !e.helmet) || e.helmetCharges < charges)
      ) {
        confirmHitMarker(
          e.dead ? 'kill' : head ? 'head' : 'hit',
          e.id ?? e,
          performance.now(),
          !!helmet && head
        );
      }
      return result;
    }
);
const eventBeforeHitMarker = netEvent;
netEvent = function (e) {
  const result = eventBeforeHitMarker(e),
    kind = netActive ? hitMarkerKind(e) : null;
  if (kind) confirmHitMarker(kind, e.target, performance.now(), !!e.helmetHit);
  return result;
};
const frameBeforeHitMarker = frame;
frame = function (now) {
  const r = frameBeforeHitMarker(now);
  tickHitMarker(performance.now());
  return r;
};
