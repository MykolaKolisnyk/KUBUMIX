// Приймання мережевих пакетів і розподіл бойових подій.

'use strict';

// Приймання мережевих пакетів та бойових подій.

let lastNetworkKillEvent = 0;
function dispatchOnlineEvent(e) {
  // Відсікаємо повтор до всіх обгорток анімації, звуку і бойових ефектів.
  if (firearmEvent(e) && !newShot(e, performance.now())) return;
  if (e.type === 'kill') {
    if (e.killEvent180 !== undefined) {
      if (!Number.isSafeInteger(e.killEvent180) || e.killEvent180 <= lastNetworkKillEvent) return;
      lastNetworkKillEvent = e.killEvent180;
    } else if (!e.warmup && e.source && e.source !== e.target &&
        e.killerTeam !== e.victimTeam && Number.isSafeInteger(e.xpKill197) && e.xpKill197 > 0 &&
        matchOnlineStats.get(e.source)?.kills.has(onlineKillKey(e))) {
      return;
    }
  }
  netEvent(e);
}
function handleNet(m) {
  if (m.type === 'grenadeAck349') {
    const e = m.event;
    if (netActive && player && e?.target === myId && e.round === serverRound &&
        e.spawn === player.spawn && Number.isSafeInteger(e.throwId) && e.ok === false) {
      // Видаляємо лише локальне передбачення, ніколи авторитетний снаряд.
      grenadesVisual = grenadesVisual.filter(g => g.localThrowId258 !== e.throwId);
      grenadeFailureNotice(e.reason === 'inactive' ? 'inactive' : 'server');
    }
    return;
  }
  if (m.type === 'collectionAck405') {
    handleCollectionAcknowledgment(m);
    return;
  }
  if (m.type === 'rooms') {
    servers = m.rooms;
    netPing = Number.isFinite(m.nonce) ? Math.max(0, Math.round(performance.now() - m.nonce)) : netPing;
    if (!servers.some((r) => r.id === chosen))
      chosen = servers.find((r) => serverRules.joinable(r))?.id || null;
    status('Connected, ' + servers.reduce((a, r) => a + r.players, 0) + ' players');
    renderServers();
  } else if (m.type === 'error') {
    status(m.message);
    if ($('serverFormError') && !$('modal').hidden) $('serverFormError').textContent = m.message;
    renderServers();
  } else if (m.type === 'joined') {
    remotePacketAt = 0;
    remoteInterval = 33;
    return startOnline(m);
  } else if (m.type === 'state' && netActive) {
    if (netServer?.official && mapsByGameMode[netServer.mode]?.includes(m.nextMap)) netServer.nextMap = m.nextMap;
    syncOnlinePhase(m);
    let packetReceivedAt = performance.now();
    if (remotePacketAt) {
      let gap = packetReceivedAt - remotePacketAt;
      if (gap > 4 && gap < 300) remoteInterval = remoteInterval * 0.85 + gap * 0.15;
    }
    remotePacketAt = packetReceivedAt;
    let self = m.players.find((p) => p.id === myId);
    if (!self) return;
    bots = syncRemoteRoster(bots, m.players, myId);
    let infectedNow = !!self.zombie && !player.zombie;
    let resp = self.spawn !== netSpawn;
    if (resp || infectedNow) zAttack = -1e6;
    let yaw = player.yaw,
      pitch = player.pitch;
    syncHeld(self);
    syncLoot(m);
    Object.assign(player, self);
    if (!resp) {
      player.yaw = yaw;
      player.pitch = pitch;
    } else {
      netSpawn = self.spawn;
      resetPlayerMovement(player);
      player.actorSpreadState = player.actorRecoilState = player.actorMotionState = null;
      player.jumpHeld107 = false;
      cool = 0;
      recoil = 0;
      slot = 1;
      cancelAimOnEquip();
      clearBattleNotices();
      sound('equip');
    }
    if (infectedNow || self.zombie) {
      if (slot !== 4 || infectedNow) cancelAimOnEquip();
      slot = 4;
      aim = false;
      reload = 0;
    }
    if (modeIndex === 5) {
      infectionRoundStarted = !!m.infection42;
      syncOnlineInfectionFeed(m);
    }
    if (modeIndex === 3) {
      wave = m.wave42 || 0;
      waveWait = m.waveWait42 ?? survivalIntermission(wave);
    }
    receiveSurvivalSupplies(m);
    trackOnlineStatistics(m, self);
    kills = self.kills;
    deaths = self.deaths;
    builds = self.builds;
    applyOwn(m.own);
    scores = m.scores;
    matchElapsed = m.elapsed;
    time = Math.max(0, gameDuration() - m.elapsed);
    for (const e of m.events) dispatchOnlineEvent(e);
    const legacyHud = $('netHud');
    if (!legacyHud.hidden) {
      const text =
        (gameLanguage === 'uk' ? 'ОНЛАЙН, ' : 'ONLINE, ') +
        m.players.reduce((n, p) => n + Number(!p.botControlled), 0) +
        '/' +
        netServer.capacity +
        ', ' +
        getServerDisplayName(netServer);
      if (legacyHud.textContent !== text) legacyHud.textContent = text;
    }
    if (m.ended && !netEnded) {
      netEnded = true;
      state = 'end';
      release();
      sound(scores[player.team] === Math.max(...scores) ? 'win' : 'lose');
      modal(
        'MATCH COMPLETE',
        "<p class=\"ui-online-handleNet-p\">KILLS: " + kills + ", DEATHS: " + deaths + '</p>',
        [["SERVER LIST", menu, true]]
      );
    }
    if (state !== 'play') updateHUD();
  }
}
function netEvent(e) {
  if (e.type === 'collectionLook405') return; // Ігноруємо вилучені косметичні події старих вузлів.
  if (e.type === 'collectionSpray405') {
    receiveCollectionSpray(e.decal);
    return;
  }
  if (e.type === 'zombieSpawn152') {
    queueZombie(e, performance.now(), e.round);
    return;
  }
  if (e.type === 'fall104') {
    if (e.target === myId) {
      receivedHit(e.damage, 0);
      if (e.fatal) {
        clearBattleNotices();
      }
    }
    if (e.fatal) {
      if (e.target === myId && player) player.deathCause328 = { weapon: 'FALL' };
      ownDeathFeed(
        e.name,
        'FALL',
        null,
        e.team ?? findRemoteActor(e.target)?.team ?? (e.target === myId ? player?.team : null)
      );
    }
    return;
  }
  if (e.type === 'block') {
    let [x, y, z] = e.v;
    const removed = get(x, y, z) || e.removedType || 0;
    set(x, y, z, e.value);
    dirty = true;
    if (!e.value && removed) {
      if (e.blast134) blastDebris(x, y, z, removed, e.blastOrigin);
      else terrainBreakFx(x, y, z, removed);
    }
    if (e.source === myId && e.action122 === 'place') blockAt = performance.now();
    else if (e.action122 === 'place') {
      const actor = findRemoteActor(e.source);
      if (actor) actor.blockSwing30 = performance.now();
    }
    if (e.action122 !== 'water' && !e.blast134 && (e.value || e.action122 === 'break' || e.source != null)) {
      const kind = e.value ? 'place122' : 'break122';
      const surface = impactMaterial(e.value || removed, y);
      if (e.source === myId) sound(kind, 0.85, surface);
      else spatial(kind, { x: x + 0.5, y: y - 0.35, z: z + 0.5 }, 0.8, surface);
    }
  } else if (firearmEvent(e)) {
    const d0 = Math.hypot(e.end[0] - e.start[0], e.end[1] - e.start[1], e.end[2] - e.start[2]);
    const shooter = e.source === myId ? player : findRemoteActor(e.source);
    presentNetworkShot(e, shooter, d0);
    if (e.blockType && e.source === myId) {
      const t = shotTerrainType(e);
      playTerrainBulletImpactAudio(e.start, e.end, t);
      burst(...e.end, terrainFxColor(t, e.end[1]), 4, terrainChipSurface(t, e.end[1]));
    }
    // Просторовий звук віддалених пострілів уже відтворюється в presentNetworkShot.
    if (e.source === myId && !e.suppressLocalShot326) sound('shot', 1, e.gun);
    if (e.source === myId && !e.suppressLocalShot326 && player && eventSlot(e) === slot && (e.spawn == null || e.spawn === player.spawn)) {
      recoil = Math.min(0.22, recoil + 0.1);
    }
  } else if (e.type === 'hit') {
    if (e.target === myId) damageFlash = 0.32;
    const target =
        e.target === myId ? player : findRemoteActor(e.target) || { x: e.x149, y: e.y149, z: e.z149 },
      source = e.source === myId ? player : findRemoteActor(e.source);
    if ((e.zone || e.helmetHit) && !e.blast136 && e.gun !== 'blast')
      playCharacterImpact(
        target,
        source,
        e.zone || 'head',
        !!e.helmetHit,
        !!e.helmetBroken,
        !!e.armorHit135,
        !!e.melee1167 || e.gun === 'KNIFE' || e.gun === 'SHOVEL'
      );
  } else if (e.type === 'kill') {
    const fresh = matchRecordNetworkKill(e);
    const helper = matchNetworkAssistant(e);
    if (e.target === myId && player)
      player.deathCause328 = e.source === myId ? { weapon: e.weapon, special: e.special } : null;
    addFeed(e.text, { ...e, assist178: helper ? [helper] : [] });
    if (e.source === myId && e.target !== myId && e.killerTeam !== e.victimTeam) {
      sound('kill');
      const serial = Number.isSafeInteger(e.xpKill197) ? e.xpKill197 : lastRewardedKill + 1;
      const newProtocol = Number.isSafeInteger(e.killEvent180) && e.killEvent180 > 0;
      if (!e.warmup && !onlineWarmup() && serial <= kills &&
          (newProtocol ? fresh : serial > lastRewardedKill)) {
        lastRewardedKill = Math.max(lastRewardedKill, serial);
        awardKillExperience(
          e.head === true || e.zone === 'head',
          e.targetBot197 === true || !!findRemoteActor(e.target)?.botControlled
        );
        showAssistNotice(helper ? true : null);
      }
    } else if (fresh && !onlineWarmup() && e.target !== myId &&
      helper?.id === myId) {
      awardAssistExperience(e.targetBot197 === true || !!findRemoteActor(e.target)?.botControlled);
      showAssistNotice(false);
    }
    if (e.target === myId) {
      clearBattleNotices();
    }
  } else if (e.type === 'sound' && e.source === myId) sound(e.kind);
}
