// Відображення віддалених гравців.

'use strict';

const applyOwnBeforeRemoteActors = applyOwn;
applyOwn = function (o) {
  applyOwnBeforeRemoteActors(o);
  if (o && Number.isInteger(o.specialAmmo147) && (!o.specialKind332 || o.specialKind332 === selectedSpecialKind)) {
    if (
      slot === 8 &&
      !selectedSpecialAmmo &&
      !specialAction &&
      !isMinePlacementActive() &&
      !(
        heavyEnd &&
        heavyEnd.actor === player &&
        heavyEnd.life === player?.spawn &&
        heavyEnd.kind === selectedSpecialKind &&
        performance.now() < heavyEnd.until
      )
    ) {
      slot = 1;
      reload = 0;
      cancelAimOnEquip();
    }
  }
};
const handleNetBeforeRemoteActors = handleNet;
handleNet = function (m) {
  if (m.type === 'joined') {
    resetSectors();
    combatAudioState.remote.clear();
    combatAudioState.pending = [];
    combatAudioState.heartAt = 0;
  }
  if (
    m.type === 'state' &&
    netActive &&
    modeIndex === 2 &&
    Array.isArray(m.sectors165) &&
    m.sectors165.length === 9
  ) {
    for (let i = 0; i < 9; i++) Object.assign(captureSectorStates[i], m.sectors165[i]);
  }
  return handleNetBeforeRemoteActors(m);
};
const netEventBeforeRemoteActors = netEvent;
netEvent = function (e) {
  const a = e.source === myId ? player : findRemoteActor(e.source);
  if (isMeleeEvent(e)) {
    confirmMelee(e, a);
    return;
  }
  if (e.type === 'throwPrep149' && a && a !== player && !a.dead && (e.spawn == null || e.spawn === a.spawn)) {
    if (e.age258 === 220) {
      a.throwSfx138 = { at: performance.now(), spawn: a.spawn };
      spatial('grenadeThrow124', a, 0.65);
    } else spatial('grenadePin124', a, 0.6);
  }
  if (e.type === 'reload165') {
    if (a && !a.dead && (e.spawn == null || e.spawn === a.spawn)) {
      if (a === player) spatial('reload', a, 0.8, String(e.gun || 'KX12'), 0, e.duration);
      else
        a.reloadAudio140 = {
          gun: String(e.gun || 'KX12'),
          duration: e.duration,
          spawn: a.spawn,
          at: performance.now()
        };
    }
    return;
  }
  if (e.type === 'reloadDone165') {
    return;
  }
  if (e.type === 'equip165') {
    return;
  }
  if (e.type === 'minePrep149') {
    if (a && a !== player && !a.dead && isMine(e.kind) && (e.spawn == null || e.spawn === a.spawn))
      a.minePlace149 = { at: performance.now(), life: a.spawn, kind: e.kind, prep: true };
    return;
  }
  if (e.type === 'special165') {
    if (a && a !== player && !a.dead && isMine(e.kind) && (e.spawn == null || a.spawn === e.spawn)) {
      const prior = a.minePlace149;
      if (
        prior?.prep &&
        !prior.confirmed &&
        prior.life === a.spawn &&
        prior.kind === e.kind &&
        performance.now() - prior.at < 15000
      )
        prior.confirmed = true;
      else a.minePlace149 = { at: performance.now(), life: a.spawn, kind: e.kind };
    }
    if (a && !a.dead && isLauncher(e.kind) && (e.spawn == null || a.spawn === e.spawn) && a !== player)
      a.heavyShot71 = { at: performance.now(), life: a.spawn, kind: e.kind };
    a === player
      ? isLauncher(e.kind) &&
        a?.heavyShot71?.actionId &&
        a.heavyShot71.kind === e.kind &&
        (e.actionId266 == null
          ? performance.now() - a.heavyShot71.at < 2200
          : e.actionId266 === a.heavyShot71.actionId)
        ? null
        : sound(isMine(e.kind) ? 'mine156' : 'rocket1101', 0.96, e.kind)
      : spatial(isMine(e.kind) ? 'mine156' : 'rocket1101', { x: e.x, y: e.y - 0.85, z: e.z }, 0.93, e.kind);
    return;
  }
  if (
    e.type === 'grenade102' &&
    a &&
    a !== player &&
    !a.dead &&
    (e.spawn == null || e.spawn === a.spawn) &&
    !isMine(e.g?.kind) &&
    !isLauncher(e.g?.kind)
  ) {
    const q = a.throwSfx138;
    if (!q || q.spawn !== a.spawn || performance.now() - q.at > 600) spatial('grenadeThrow124', a, 0.65);
    a.throwSfx138 = null;
  }
  return netEventBeforeRemoteActors(e);
};
