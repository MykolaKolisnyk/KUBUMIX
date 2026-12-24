// Режим спостерігача, інтеграція з HUD і відображення картки бійця.

'use strict';

// Інтеграція екрана розгортання з меню і HUD; вхід, вихід та завершення режиму спостерігача.

const hudClean = updateHUD;
updateHUD = function () {
  const r = hudClean();
  $('hud').classList.toggle('scoreOnly', [0, 1, 2].includes(modeIndex));
  return r;
};

const menuChoices = renderChoices;
renderChoices = function () {
  let r = menuChoices();
  for (const [sel, en, uk] of [
    ['.legacyLobbyModes h3', "MODE", "РЕЖИМ"],
    ['.legacyLobbyMaps h3', "MAP", "КАРТА"],
    ['.legacyLobbyMatchPane h3', "MATCH", "БІЙ"]
  ]) {
    let e = document.querySelector(sel);
    if (e) e.textContent = deploymentText(en, uk);
  }
  return r;
};
$('menu').classList.add('plain');
renderChoices();

// Добровільний спостерігач лишається без команди й не створює бійця.
function beginDeploymentSpectating() {
  if (state !== 'teamselect' || teamWaiting || !player) return;
  if (netActive && !player.awaitingDeployment) return;
  unlockAudio();
  player.awaitingDeployment = true;
  state = 'spectate';
  teamUI.hidden = true;
  $('hud').hidden = false;
  $('board').hidden = true;
  keys = {};
  mouse = [false, false];
  release();
  aim = false;
  watch = null;
  spectatorCombatModels = null;
  watchKey = '';
  last = performance.now();
  $('hud').classList.add('spectating');
  // Не переносимо підказки керування з бойового HUD у режим спостереження.
  clearBattleNotices();
  paintWatch();
}
function leaveDeploymentSpectating() {
  if (state !== 'spectate') return false;
  if (!netActive) delete player.awaitingDeployment;
  watch = null;
  spectatorCombatModels = null;
  deadPanel.hidden = true;
  $('hud').classList.remove('spectating');
  openTeam();
  return true;
}
function deploymentSpectatorView(now) {
  const target = cycleWatch();
  spectatorCombatModels = target;
  paintWatch();
  if (target) return chaseCombatModels(target);
  return deploymentOverviewPose(now, N, terrainBakeState.world === blocks ? terrainBakeState.top : TERRAIN_SURFACE_HEIGHT + 10, false);
}
document.addEventListener(
  'keydown',
  (e) => {
    if (state !== 'spectate') return;
    if (
      e.code === 'Space' ||
      e.code === cfg.spectatorNext ||
      e.code === cfg.spectatorPrev ||
      e.code === 'Escape' ||
      e.code === 'Enter'
    ) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat) return;
      if (e.code === 'Escape' || e.code === 'Enter') leaveDeploymentSpectating();
      else {
        cycleWatch(e.code === cfg.spectatorPrev ? -1 : 1);
        spectatorCombatModels = watch;
        paintWatch();
      }
    }
  },
  true
);
const finishSpectator = finish;
finish = function (win) {
  if (state === 'spectate' && !netActive) {
    state = 'end';
    deadPanel.hidden = true;
    release();
    showBattleResults(win, false);
    return;
  }
  return finishSpectator(win);
};

// Показує картку спостереження за гравцем, зокрема відомості про бійця й спорядження.

// Портрет використовує ту саму модель і матеріали, що і боєць у світі.
let watchPortraitKey = '';
// Показуємо лише фактично надіті предмети, без порожніх клітинок.
function watchProtection(actor, tr) {
  const items = [];
  if (actor?.helmet) items.push(['helmet', tr("HELMET", "КАСКА")]);
  if (actor?.vest) items.push(['vest', tr("VEST", "ЖИЛЕТ")]);
  return items;
}
function clearWatchPortrait() {
  if (!watchPortraitKey) return;
  watchPortraitKey = '';
  watchPortraitCanvas.previewRenderRevision = (watchPortraitCanvas.previewRenderRevision || 0) + 1;
  watchPortraitCanvas.dataset.rendered = '0';
}
function watchPortraitSpec(actor, isKiller = false) {
  const v = visualLoadout(actor),
    k = v.primaryWeaponClass,
    s = actor.slot ?? 1;
  return {
    team: teams[actor.team] ? actor.team : 0,
    k,
    role: roleKey(actor.cls || k),
    side: v.side110,
    finish: v.finish110 || 0,
    sideFinish: v.sideFinish110 || 0,
    optic116: v.optic116,
    sideOptic116: v.sideOptic116,
    knife: s === 7 ? 'bx06' : v.knife123,
    grenadeKind: v.grenadeKind147 || 'gx01',
    specialKind: v.specialKind147 || 'qx01',
    helmet98: !!actor.helmet,
    vest98: !!actor.vest,
    helmetType: actor.helmetType,
    vestType: actor.vestType,
    outfit: rigOutfit(actor),
    zombie: !!actor.zombie,
    infectedAppearance: actor.infectedAppearance,
    infectedTeam: actor.infectedTeam,
    category: isKiller
      ? 'primary'
      : {
          1: 'primary',
          2: 'side',
          3: 'blocks',
          4: 'knife',
          6: 'grenade',
          7: 'knife',
          8: 'special'
        }[s] || 'primary'
  };
}
// Зарезервована область killfeed включає і ще не заповнені рядки.
function sizeKillerCard(panel, feed) {
  if (panel.dataset.watchMode !== 'killer') {
    panel.style.removeProperty('--killer-panel-height');
    return;
  }
  const box = panel.getBoundingClientRect(), feedBox = feed.getBoundingClientRect();
  if (!(box.width > 0 && panel.offsetWidth > 0)) return;
  const zoom = box.width / panel.offsetWidth;
  const available = Math.max(0, Math.floor((box.bottom - feedBox.bottom - 14) / zoom));
  const height = available + 'px';
  if (panel.style.getPropertyValue('--killer-panel-height') !== height)
    panel.style.setProperty('--killer-panel-height', height);
}
function paintWatchIdentity(actor, isKiller, tr) {
  const infectedMode = infectedUiMode(),
    teamIndex = actorUiTeam(actor),
    color = actorUiColor(actor) || '#7894a6';
  deadPanel.dataset.watchMode = isKiller ? 'killer' : 'spectator';
  sizeKillerCard(deadPanel, $('feed'));
  if (deadPanel.style.getPropertyValue('--watch-team') !== color)
    deadPanel.style.setProperty('--watch-team', color);
  const card = actor ? battleCardByIndex(actor.battleCard520) : battleCardDefault;
  const bg = battleCardBackground(card.cardIndex, teamIndex, infectedMode);
  if (watchPortrait.style.backgroundImage !== bg) watchPortrait.style.backgroundImage = bg;
  watchPortrait.hidden = !actor;
  watchDamage.hidden = !actor || !isKiller;
  if (!actor) {
    clearWatchPortrait();
    return;
  }
  const cv = watchPortraitCanvas,
    d = watchPortraitSpec(actor, isKiller);
  // Перемальовуємо лише при зміні персонажа, спорядження або розміру.
  const key = JSON.stringify([
    actor.id ?? actor.name,
    d,
    color,
    previewAtlasKey(),
    cv.clientWidth,
    cv.clientHeight
  ]);
  if (key !== watchPortraitKey && cv.clientWidth >= 4 && cv.clientHeight >= 4) {
    clearWatchPortrait();
    watchPortraitKey = key;
    cv.dataset.rendered = '0';
    mountCombatCard(cv, d.team, d, d.category, 'watch');
  }
  if (isKiller) {
    const tally = watchDuelDamage.get(String(actor.id ?? actor.name));
    const rows = [
      [tr("HP DEALT", "ЗАВДАНО ШКОДИ"), tally ? Math.round(tally.dealt) : '—'],
      [tr("HP RECEIVED", "ОТРИМАНО ШКОДИ"), tally ? Math.round(tally.taken) : '—']
    ];
    const sig = JSON.stringify(rows);
    if (watchDamage.dataset.key !== sig) {
      watchDamage.dataset.key = sig;
      watchDamage.replaceChildren(
        ...rows.map(([label, value]) => {
          const cell = nodeEquipmentCatalog('div', undefined, 'watchDamageCell');
          cell.append(nodeEquipmentCatalog('small', label), nodeEquipmentCatalog('strong', String(value)));
          return cell;
        })
      );
    }
  }
}
// Зброя береться з події загибелі, а не з поточного слота супротивника.
function watchFatalEquipment(actor, tr) {
  const info =
    lastKillerInfo && ((lastKillerInfo.id != null && lastKillerInfo.id === actor.id) || lastKillerInfo.name === actor.name)
      ? lastKillerInfo
      : player?.killerInfo || actor;
  let raw = String(info.deathWeapon || '').toUpperCase();
  const special = info.deathSpecial,
    knife = info.deathKnife || info.knife123;
  if (raw === 'PISTOL' || raw === 'SIDEARM') raw = String(info.side110 || '').toUpperCase();
  const primary = Object.keys(classes).find((k) => classes[k].gun === raw),
    side = raw.toLowerCase();
  const slot =
    isMine(special) || isLauncher(special)
      ? 8
      : primary
        ? 1
        : Object.hasOwn(sideCatalog, side)
          ? 2
          : raw === 'KNIFE'
            ? 4
            : raw === 'SHOVEL'
              ? 7
              : raw === 'GRENADE' || raw === 'BLAST'
                ? 6
                : null;
  const distance = info.deathDistance382;
  return {
    slot,
    primary,
    side,
    knife,
    special,
    finish: info.finish110 || 0,
    sideFinish: info.sideFinish110 || 0,
    optic: info.optic116,
    sideOptic: info.sideOptic116,
    label: tr("FATAL WEAPON", "ЗБРОЯ ВБИВЦІ"),
    name: slot !== null || raw === 'MELEE' ? weaponDisplay(raw, knife, special) : tr("UNKNOWN", "НЕВІДОМО"),
    extra:
      Number.isFinite(distance) && distance >= 0
        ? tr("DISTANCE: ", "ВІДСТАНЬ: ") + formatBlockDistance(distance, 0)
        : ''
  };
}
function watchFatalMesh(q) {
  switch (q.slot) {
    case 1:
      return combatFirearm(classes[q.primary].gun, 'px05', q.finish, q.optic).mesh;
    case 2:
      return combatFirearm('PISTOL', q.side, q.sideFinish, q.sideOptic).mesh;
    case 4:
      return knifeMesh(q.knife);
    case 7:
      return gearModel(7);
    case 6:
      return grenadeModel(q.special || 'gx01');
    case 8:
      return specialMesh(q.special);
    default:
      return [];
  }
}
