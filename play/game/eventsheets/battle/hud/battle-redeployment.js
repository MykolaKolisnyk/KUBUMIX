// Повторне розгортання в бою.

'use strict';
const battleRedeployHint = document.createElement('div');
battleRedeployHint.id = 'battleRedeployHint';
battleRedeployHint.hidden = true;
const redeployKey = document.createElement('kbd');
redeployKey.textContent = 'E';
battleRedeployHint.append(
  redeployKey,
  window.createGameIcon('backpack288', deploymentText("CLASS & LOADOUT", "КЛАС ТА СПОРЯДЖЕННЯ"))
);
$('hud').append(battleRedeployHint);
function canSwitchTeam() {
  return !!(
    player &&
    !player.dead &&
    !player.awaitingDeployment &&
    !player.zombie &&
    [0, 1, 2].includes(modeIndex) &&
    modes[modeIndex].teams > 1 &&
    (!netActive || netServer?.redeploy280 === 1)
  );
}
function canOpenRedeploy() {
  return battleRedeploy?.kind === 'team' ? canSwitchTeam() : canRedeploy();
}
function teamSwitchFeed(name, from, to) {
  if (!Number.isInteger(from) || !Number.isInteger(to) || from === to || !teamNames[from] || !teamNames[to])
    return;
  const display = String(name || deploymentText("PLAYER", "ГРАВЕЦЬ")).slice(0, 40);
  addFeed(
    display +
      ' ' +
      deploymentText("CHANGED TEAM: ", "ЗМІНИВ КОМАНДУ: ") +
      deploymentText(...teamNames[from]) +
      ' → ' +
      deploymentText(...teamNames[to]),
    { teamChange288: true, name: display, from, to }
  );
}

// У локальному матчі бій починається після першого вибору; онлайн дозволяємо зміни лише до активної фази.
function loadoutLocked() {
  return [3, 5].includes(modeIndex) && !onlineWarmup();
}
// Блокування застосовується і до підказки, і до відкриття, і до підтвердження меню.
function canRedeploy() {
  return !!(
    player &&
    modeIndex !== TRAINING_MODE_ID &&
    !loadoutLocked() &&
    isInsideOwnBase(player, bases) &&
    (!netActive || netServer?.redeploy280 === 1)
  );
}
function switchWaiting() {
  return !!(player?.dead && (netActive ? player.redeployWait280 : pendingTeamSwitch?.owner === player));
}
function closeBattleRedeploy(capture = true) {
  battleRedeploy = null;
  teamUI.classList.remove('battleRedeploymentMode');
  teamWaiting = false;
  teamUI.hidden = true;
  if (state === 'teamselect') state = 'play';
  $('hud').hidden = state !== 'play';
  keys = {};
  mouse = [false, false];
  cancelAimOnEquip();
  if (capture && state === 'play' && !player.dead) {
    unlockAudio();
    lock();
  }
}
window.addEventListener(
  'keydown',
  (e) => {
    if (e.repeat || window.isControlCaptureActive || window.isBattleSettingsOpen?.()) return;
    if (
      battleRedeploy &&
      state === 'teamselect' &&
      (e.code === 'Escape' || resolveMappedKey(e.code) === (battleRedeploy.kind === 'team' ? 'KeyM' : 'KeyE'))
    ) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!teamWaiting) closeBattleRedeploy();
      return;
    }
    if (state !== 'play' || !$('modal').hidden || document.pointerLockElement !== canvas) return;
    // input168 уже перетворив фізичну клавішу на дію у play; повторно remap не викликаємо.
    const action = e.code,
      kind = action === 'KeyE' && canRedeploy() ? 'loadout' : action === 'KeyM' && canSwitchTeam() ? 'team' : null;
    if (!kind) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (netActive) sendIdle();
    battleRedeploy = {
      kind,
      owner: player,
      view: {
        eye: [player.x, player.y + eyeHeight(player), player.z],
        yaw: player.yaw,
        pitch: player.pitch,
        zoom: 1
      }
    };
    cancelAimOnEquip();
    openTeam();
  },
  true
);
const updateRedeployHud = updateHUD;
updateHUD = function () {
  let r = updateRedeployHud();
  setHudText(redeployKey, controlLabel('key', 'KeyE', gameLanguage === 'uk'));
  const hidden = state !== 'play' || !canRedeploy();
  if (battleRedeployHint.hidden !== hidden) battleRedeployHint.hidden = hidden;
  if (!battleRedeployHint.hidden && typeof abilityHud !== 'undefined' && !abilityHud.hidden) abilityHud.hidden = true;
  return r;
};
const baseCommit = commitDeployment;
// Вибір спорядження на базі: застосовуємо вибір і викликаємо звичайне відродження.
function applyLocalLoadout(d) {
  restoreLoot();
  const oldSelect = selectTeam;
  selectTeam = () => {};
  try {
    baseCommit(d, { disabled: false }, { textContent: '' });
  } finally {
    selectTeam = oldSelect;
  }
  player.localClassRole = roleKey(d.k);
  respawn();
}
commitDeployment = function (d, b, info) {
  if (!battleRedeploy) return baseCommit(d, b, info);
  const teamOnly = battleRedeploy.kind === 'team';
  if (
    teamWaiting ||
    !canOpenRedeploy() ||
    !Number.isInteger(d.team) ||
    d.team < 0 ||
    d.team >= modes[modeIndex].teams ||
    teamOnly === (d.team === player.team)
  )
    return;
  if (!teamOnly) {
    shopValidateLoadout(d);
    saveLoadoutBotBrain(d);
  } else if (isDeploymentTeamFull(d.team, deploymentCounts(modes[modeIndex].teams))) return;
  if (netActive) {
    let req = ++redeploySerial;
    battleRedeploy.req = req;
    battleRedeploy.selection = { ...d };
    teamWaiting = true;
    b.disabled = true;
    info.textContent = deploymentText("WAITING FOR HOST…", "ОЧІКУЄМО ПІДТВЕРДЖЕННЯ…");
    send(
      teamOnly
        ? { ...inputPacket(true), redeploy280: req, redeployTeam288: true, team111: d.team }
        : {
            ...inputPacket(true),
            redeploy280: req,
            team111: d.team,
            cls119: d.k,
            side119: d.side,
            outfit86: characterOutfit(roleKey(d.k)),
            optic116: d.optic116,
            sideOptic116: d.sideOptic116,
            knife123: d.knife,
            finish133: d.finish,
            sideFinish133: d.sideFinish,
            grenadeKind147: d.grenadeKind,
            specialKind147: d.specialKind,
            grenadeStock207: shopEconomy.quantity('grenade:' + d.grenadeKind),
            specialStock207: shopEconomy.quantity('special:' + d.specialKind),
            helmet98: !!d.helmet98,
            vest98: !!d.vest98,
            helmetType: d.helmetType,
            vestType: d.vestType
          }
    );
    setTimeout(() => {
      if (battleRedeploy?.req === req) {
        battleRedeploy.req = null;
        teamWaiting = false;
        b.disabled = false;
        info.textContent = deploymentText("NO RESPONSE. TRY AGAIN.", "НЕМАЄ ВІДПОВІДІ. СПРОБУЙТЕ ЩЕ РАЗ.");
      }
    }, 4000);
    return;
  }
  if (d.team === player.team) {
    applyLocalLoadout(d);
    closeBattleRedeploy();
    return;
  }
  const oldTeam = player.team;
  closeBattleRedeploy(false);
  player.safeUntil = 0;
  player.spawnShieldSeconds = 0;
  const oldHit = hitContext;
  hitContext = { gun: 'FALL', teamChange334: true };
  try {
    hurt(player, player.hp + player.armor + 1000, null);
  } finally {
    hitContext = oldHit;
  }
  if (!player.dead) {
    player.hp = 0;
    player.dead = 3;
    deaths++;
    recordCombatStatistics(0, 1);
  }
  updateBodies(0);
  forgetLocalAssistActor(player);
  player.team = d.team;
  localTeam = d.team;
  teamChoice = d.team;
  player.killerInfo = null;
  player.killer102 = null;
  lastKillerInfo = null;
  watch = null;
  deathAt = performance.now();
  deathOwner = player;
  deathReady = false;
  spawnRequested = false;
  const swap = bots.find((x) => x.team === d.team && !x.dead);
  if (swap) {
    forgetLocalAssistActor(swap);
    swap.team = oldTeam;
    resetSpawnPose(swap, localSpawnPosition(oldTeam, swap));
    Object.assign(swap, {
      target: null,
      goal: null,
      path: [],
      thinkAt: 0,
      navAt: 0
    });
    beginLocalSpawnDrop(swap);
  }
  teamSwitchFeed(player.name || $('nickname').value, oldTeam, d.team);
  pendingTeamSwitch = { owner: player, until: performance.now() + 30000 };
};
const watchPoolBeforeRedeployment = watchPool;
watchPool = function () {
  const pool = watchPoolBeforeRedeployment();
  return switchWaiting() ? pool.filter((x) => x.team === player.team) : pool;
};
const watchPaint = paintWatch;
paintWatch = function () {
  watchPaint();
  watchHint.dataset.teamSwitch = String(switchWaiting());
  if (!switchWaiting() || deadPanel.hidden) return;
  const seconds = Math.max(
    0,
    Math.ceil(netActive ? player.respawnWaitSeconds : (pendingTeamSwitch.until - performance.now()) / 1000)
  );
  watchHint.textContent = deploymentText(
    "YOU WILL RESPAWN IN " + seconds + "S",
    "ВИ ВІДРОДИТЕСЬ ЧЕРЕЗ " + seconds + "С"
  );
  respawnButton.hidden = true;
  respawnButton.disabled = true;
};
const spawnTry = trySpawn;
trySpawn = function (e) {
  if (switchWaiting()) {
    e.preventDefault();
    e.stopImmediatePropagation();
    return true;
  }
  return spawnTry(e);
};
// Локальний крок симуляції, доки меню висадки володіє введенням; мережевий крок окремий.
function stepBattleRedeploy(dt) {
  if (netActive || state !== 'teamselect' || !battleRedeploy) return;
  const opened = battleRedeploy;
  state = 'play';
  keys = {};
  mouse = [false, false];
  let remaining = Math.min(dt, 0.12);
  try {
    while (remaining > 0 && state === 'play' && battleRedeploy === opened) {
      const step = Math.min(0.0334, remaining);
      update(step);
      remaining -= step;
      if (state !== 'play' || !canOpenRedeploy()) break;
    }
  } finally {
    if (battleRedeploy === opened) {
      if (state === 'play' && canOpenRedeploy()) state = 'teamselect';
      else closeBattleRedeploy(false);
    }
  }
}
const updateRedeploy = update;
update = function (dt) {
  let r = updateRedeploy(dt);
  if (pendingTeamSwitch && (!player || pendingTeamSwitch.owner !== player || state === 'end')) pendingTeamSwitch = null;
  if (pendingTeamSwitch && state === 'play' && !netActive && performance.now() >= pendingTeamSwitch.until) {
    pendingTeamSwitch = null;
    respawn();
    lock();
  }
  return r;
};
const handleRedeploy = handleNet;
handleNet = function (m) {
  let oldTeam = player?.team,
    oldDead = player?.dead;
  let r = handleRedeploy(m);
  if (m.type === 'state' && netActive && player) {
    if (player.redeployWait280 && !oldDead) {
      const t = player.team;
      player.team = oldTeam;
      updateBodies(0);
      player.team = t;
      deathAt = performance.now();
      deathOwner = player;
      deathReady = false;
      spawnRequested = false;
      watch = null;
      lastKillerInfo = null;
    }
    if (battleRedeploy && state !== 'teamselect') closeBattleRedeploy(false);
    if (battleRedeploy && state === 'teamselect') {
      if (battleRedeploy.req && player.redeployAck280 === battleRedeploy.req) {
        const d = battleRedeploy.selection;
        if (player.redeployAccepted280) {
          if (battleRedeploy.kind !== 'team') {
            originalLoot = null;
            selectedRole = d.role;
          }
          teamChoice = d.team;
          closeBattleRedeploy(!player.dead);
        } else {
          battleRedeploy.req = null;
          teamWaiting = false;
          const b = teamUI.querySelector('.primaryDeploymentMenu');
          if (b) b.disabled = false;
          const info = $('teamStatus');
          if (info) info.textContent = deploymentText("CHANGE REJECTED.", "ЗМІНА НЕДОСТУПНА.");
        }
      } else if (!canOpenRedeploy()) closeBattleRedeploy(false);
    }
  }
  return r;
};
const menuRedeploy = menu;
menu = function () {
  pendingTeamSwitch = null;
  battleRedeploy = null;
  teamUI.classList.remove('battleRedeploymentMode');
  return menuRedeploy();
};

const casingNet = netEvent;
netEvent = function (e) {
  const predictedCasing = firearmEvent(e) && e.source === myId && predictedShotIndex(e) >= 0;
  const r = casingNet(e);
  if (e.type === 'teamChange288') teamSwitchFeed(e.name, e.from, e.to);
  if (netActive && player && firearmEvent(e)) {
    const a = e.source === myId ? player : findRemoteActor(e.source);
    if (a && !a.dead && !predictedCasing && e.spawn === a.spawn &&
        Math.hypot(player.x - a.x, player.z - a.z) < 15) emitCasing(a);
  }
  return r;
};

const casingSpatial = spatial;
spatial = function (type, e, ...args) {
  const r = casingSpatial(type, e, ...args);
  if (
    type === 'shot' &&
    !netActive &&
    player &&
    e &&
    e !== player &&
    Math.hypot(player.x - e.x, player.z - e.z) < 15
  )
    emitCasing(e);
  return r;
};
