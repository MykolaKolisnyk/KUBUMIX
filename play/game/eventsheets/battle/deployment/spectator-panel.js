// Панель спостереження, суперники, екіпірування та відродження.
'use strict';

const watchTitle = nodeEquipmentCatalog('span', undefined, 'watchTitle'),
  watchName = nodeEquipmentCatalog('strong', undefined, 'watchName combatCardPlayerName'),
  watchMeta = nodeEquipmentCatalog('div', undefined, 'watchMeta'),
  watchStats = nodeEquipmentCatalog('div', undefined, 'watchStats'),
  watchGun = nodeEquipmentCatalog('div', undefined, 'watchGun'),
  watchHint = nodeEquipmentCatalog('small', undefined, 'watchHint');
const watchHeader = nodeEquipmentCatalog('div', undefined, 'watchHeader');
const watchRivalry = nodeEquipmentCatalog('div', undefined, 'watchRivalry');
const rivalUs = nodeEquipmentCatalog('strong', undefined, 'ui-combatModels-rivalUs-strong'),
  rivalThem = nodeEquipmentCatalog('strong', undefined, 'ui-combatModels-rivalThem-strong'),
  rivalUsLabel = nodeEquipmentCatalog('small', undefined, 'ui-combatModels-rivalUsLabel-small'),
  rivalThemLabel = nodeEquipmentCatalog('small', undefined, 'ui-combatModels-rivalThemLabel-small'),
  rivalA = nodeEquipmentCatalog('div', undefined, 'ui-combatModels-rivalA-div'),
  rivalB = nodeEquipmentCatalog('div', undefined, 'ui-combatModels-rivalB-div');
rivalA.append(rivalUsLabel, rivalUs);
rivalB.append(rivalThem, rivalThemLabel);
watchRivalry.append(rivalA, nodeEquipmentCatalog('span', 'VS', 'watchVersus'), rivalB);
watchRivalry.hidden = true;
const watchBanner = nodeEquipmentCatalog('div', undefined, 'watchBanner');
watchBanner.append(watchTitle);
const watchPortrait = nodeEquipmentCatalog('div', undefined, 'watchPortrait'),
  watchPortraitCanvas = document.createElement('canvas');
watchPortraitCanvas.className = 'watchPortraitCanvas';
watchPortraitCanvas.setAttribute('aria-hidden', 'true');
watchPortrait.append(watchPortraitCanvas);
const watchIdentity = nodeEquipmentCatalog('div', undefined, 'watchIdentity combatCardPlayerIdentity');
const watchClan = nodeEquipmentCatalog('span', '', 'watchClan');
watchClan.dataset.noTranslate = '';
watchClan.hidden = true;
watchIdentity.append(watchName, watchClan, watchMeta);
watchPortrait.append(watchIdentity);
const watchDamage = nodeEquipmentCatalog('div', undefined, 'watchDamage');
watchDamage.hidden = true;
watchHeader.append(watchBanner, watchPortrait);
const watchBody = nodeEquipmentCatalog('div', undefined, 'watchBody');
watchBody.append(watchStats, watchGun, watchRivalry, watchDamage);
const respawnButton = nodeEquipmentCatalog('button', undefined, 'watchRespawn');
respawnButton.type = 'button';
respawnButton.addEventListener('click', (e) => {
  if (state === 'spectate') leaveDeploymentSpectating();
  else trySpawn(e);
});
deadPanel.replaceChildren(watchHeader, watchBody, watchHint, respawnButton);
let watchKey = '';
// Стандартне покриття без підпису; показуємо лише екіпірований нестандартний камуфляж.
function watchFinishLabel(finish, uk) {
  return Number.isInteger(finish) && finish > 0 ? (uk ? weaponFinishNamesUk[finish] : finishesWeaponFinishes[finish]?.[0]) || '' : '';
}
function watchLoadout(k, uk) {
  if (k.zombie) return [];
  const supplies = null,
    primary = k.primaryWeaponClass || k.role || k.cls,
    side = k.side110 || (!netActive ? 'px05' : null),
    finish = k.finish110,
    sideFinish = k.sideFinish110,
    grenade = k.grenadeKind147 || (!netActive ? 'gx01' : null),
    special = k.specialKind147 || (!netActive ? 'qx01' : null),
    rows = [],
    tr = (en, ua) => (uk ? ua : localize(en)),
    known = (v) => (Number.isFinite(v) ? String(Math.max(0, Math.floor(v))) : '');
  const item = (slot, label, name, extra = '', enabled = true) => {
    if (!enabled) return;
    rows.push({ slot, label, name: name || '—', extra });
  };
  const ammo = (i) => {
    const m = k.snapshotMagazineAmmo?.[i] ?? (!netActive ? (i === 0 ? k.ammo : k.sideAmmo186) : undefined),
      r = k.snapshotReserveAmmo?.[i] ?? (!netActive ? (i === 0 ? k.spare : k.sideReserve186) : undefined);
    return [m, r].some(Number.isFinite) ? (known(m) || '—') + '/' + (known(r) || '—') : '';
  };
  item(
    1,
    tr("PRIMARY WEAPON", "ОСНОВНА ЗБРОЯ"),
    primary ? primaryName(primary) : '—',
    [watchFinishLabel(finish, uk), ammo(0)].filter(Boolean).join(', '),
    !!primary
  );
  item(
    2,
    tr("SECONDARY WEAPON", "ДОПОМІЖНА ЗБРОЯ"),
    sideCatalog[side]?.name,
    [watchFinishLabel(sideFinish, uk), ammo(1)].filter(Boolean).join(', '),
    !!side
  );
  if (k.knife123 === 'bx06') item(7, tr("MELEE WEAPONS", "ХОЛОДНА ЗБРОЯ"), tr("SHOVEL", "ЛОПАТА"));
  else
    item(
      4,
      tr("MELEE WEAPONS", "ХОЛОДНА ЗБРОЯ"),
      (uk
        ? {
            field: 'Польовий ніж',
            bx02: 'Танто',
            bx03: 'Багнет',
            bx04: 'Керамбіт',
            bx05: 'Боуї',
            bx07: 'Тесак',
            bx08: 'Стилет',
            hook: 'Гакоподібний ніж'
          }[k.knife123]
        : knifeLabel(k.knife123, uk)) || tr("KNIFE", "НІЖ")
    );
  item(3, tr("CONSTRUCTION", "БУДІВНИЦТВО"), tr("BLOCKS", "БЛОКИ"), known(k.snapshotBlockCount ?? k.buildLeft));
  item(
    6,
    tr("GRENADES", "ГРАНАТИ"),
    grenade ? grenadeTypes[grenadeKey(grenade)][uk ? 'uk' : 'name'] : '—',
    known(k.snapshotGrenadeCount ?? supplies?.grenades),
    !!grenade
  );
  item(
    8,
    tr("SPECIAL", "СПЕЦСПОРЯДЖЕННЯ"),
    special ? specialLabel(special, uk) : '—',
    known(k.snapshotSpecialAmmo ?? supplies?.special),
    !!special
  );
  const order = [1, 4, 7, 2, 8, 6, 3, 5];
  return rows.sort((a, b) => order.indexOf(a.slot) - order.indexOf(b.slot));
}
function paintWatch() {
  const voluntary = state === 'spectate',
    limited = [3, 5].includes(modeIndex) && !onlineWarmup(),
    k = spectatorCombatModels || (!voluntary && !limited && (player?.killerInfo || lastKillerInfo)),
    uk = gameLanguage === 'uk',
    ready = performance.now() - deathAt >= DEATH_PRESENTATION_MS,
    tr = (en, ua) => (uk ? ua : localize(en));
  deadPanel.hidden = !voluntary && (!player?.dead || !deathReady);
  if (deadPanel.hidden) {
    watchKey = '';
    if (typeof clearWatchPortrait === 'function') clearWatchPortrait();
    return;
  }
  const killerId = player?.killer102 || lastKillerInfo?.id,
    isKiller =
      !voluntary &&
      !!k &&
      !limited &&
      (k === lastKillerInfo ||
        k === player?.killerInfo ||
        (!!killerId && k.id === killerId) ||
        (killerId == null && !!lastKillerInfo?.name && k.name === lastKillerInfo.name));
  watchTitle.textContent = k
    ? isKiller
      ? tr("ELIMINATED", "ВАС ВБИЛИ")
      : tr("SPECTATING", "СПОСТЕРЕЖЕННЯ")
    : voluntary
      ? tr("WAITING FOR PLAYERS", "ОЧІКУВАННЯ ГРАВЦІВ")
      : tr("YOU WERE KILLED", "ВИ ЗАГИНУЛИ");
  const rosterName = netActive && k?.id ? (k.id === myId ? player?.name : findRemoteActor(k.id)?.name) : null;

  if (typeof paintWatchIdentity === 'function') paintWatchIdentity(k, isKiller, tr);
  watchRivalry.hidden = !isKiller || !rivalKey(k);
  if (!watchRivalry.hidden) {
    const tally = rivalry(k);
    const rivalNick = $('nickname').value || player?.name;
    rivalUsLabel.toggleAttribute('data-preserve-case', !!rivalNick);
    rivalUsLabel.textContent = rivalNick || tr("PLAYER", "ГРАВЕЦЬ");
    rivalThemLabel.textContent = tr("OPPONENT", "СУПРОТИВНИК");
    rivalUs.textContent = String(tally.ours);
    rivalThem.textContent = String(tally.theirs);
  }
  const bot = k && (!netActive || k.botControlled || k.bot === true || /\[BOT\]/i.test(k.name || '')),
    lv = k?.level142 ?? k?.level ?? k?.lvl ?? (Number.isFinite(k?.xp) ? progression.info(k.xp).level : null),
    role = k ? roleKey(k.cls || k.role) : null,
    roles = {
      assault: tr("ASSAULT", "ШТУРМОВИК"),
      recon: tr("RECON", "СНАЙПЕР"),
      medic: tr("MEDIC", "МЕДИК"),
      engineer: tr("ENGINEER", "ІНЖЕНЕР"),
      support: tr("SUPPORT", "ПІДТРИМКА")
    };
  watchName.textContent = k ? combatCardPlayerIdentity(rosterName || k.name, lv) : '';
  const clanActor = k && !bot ? findRemoteActor(k.id) || k : null;
  window.paintCombatCardClan?.(watchClan, clanActor, !!clanActor && k.id === myId);
  watchMeta.textContent = k
    ? [
        bot ? tr("BOT", "БОТ") : null,
        k.zombie ? tr("INFECTED", "ЗАРАЖЕНИЙ") : roles[role]
      ]
        .filter(Boolean)
        .join(', ')
    : '';
  const stats = k
    ? [
        [tr("HEALTH", "ЗДОРОВ’Я"), Number.isFinite(k.hp) ? Math.max(0, Math.ceil(k.hp)) : '—'],
        [tr("ARMOR", "БРОНЯ"), Number.isFinite(k.armor) ? Math.max(0, Math.ceil(k.armor)) : '—'],
        [tr("KILLS", "ВБИВСТВА"), k.kills ?? '—'],
        [tr("DEATHS", "СМЕРТІ"), k.deaths ?? '—']
      ]
    : [];
  const protection = watchProtection(k, tr),
    statsKey = JSON.stringify([stats, protection]);
  if (watchStats.dataset.key !== statsKey) {
    watchStats.dataset.key = statsKey;
    const cells = stats.map(([label, value]) => {
      const cell = nodeEquipmentCatalog('div', undefined, 'watchStat');
      cell.append(
        nodeEquipmentCatalog('small', label, 'ui-combatModels-cell-small'),
        nodeEquipmentCatalog('strong', String(value), 'ui-combatModels-cell-strong')
      );
      return cell;
    });
    if (protection.length) {
      const gear = nodeEquipmentCatalog('div', undefined, 'watchProtection');
      for (const [icon, label] of protection) {
        gear.append(window.createGameIcon(icon, label));
      }
      cells.push(gear);
    }
    watchStats.replaceChildren(...cells);
  }
  watchBody.hidden = !k;
  watchGun.hidden = !k || !!k.zombie;
  if (k && !k.zombie) {
    const fatal =
      isKiller && typeof watchFatalEquipment === 'function' ? watchFatalEquipment(k, tr) : null;
    const rows = fatal ? [fatal] : watchLoadout(k, uk),
      key = JSON.stringify([
        isKiller,
        k.id,
        k.name,
        k.spawn,
        k.team,
        k.slot,
        k.primaryWeaponClass,
        k.role,
        k.cls,
        k.finish110,
        k.sideFinish110,
        k.optic116,
        k.sideOptic116,
        k.knife123,
        k.grenadeKind147,
        k.specialKind147,
        rows
      ]);
    if (key !== watchKey) {
      watchKey = key;
      const spectatorGearFragment = document.createDocumentFragment();
      for (const q of rows) {
        const cell = nodeEquipmentCatalog('div', undefined, 'watchItem');
        cell.classList.toggle('activeBattleInterface', k.slot === q.slot);
        const copy = nodeEquipmentCatalog('div', undefined, 'watchItemText'),
          im = uiElement('img', 'watchItemArt');
        im.alt = '';
        const none =
          q.slot === 8 &&
          !isMine(fatal ? q.special : k.specialKind147) &&
          !isLauncher(fatal ? q.special : k.specialKind147);
        if (!none && q.slot != null)
          try {
            const mesh = fatal ? watchFatalMesh(q) : equipmentEquipmentRuntime(k, q.slot).mesh,
              src = hudIcon(
                mesh,
                'watch145:' +
                  JSON.stringify([
                    q.slot,
                    k.team,
                    k.primaryWeaponClass,
                    k.role,
                    k.cls,
                    k.finish110,
                    k.sideFinish110,
                    k.optic116,
                    k.sideOptic116,
                    k.knife123,
                    k.side110,
                    k.grenadeKind147,
                    k.specialKind147,
                    fatal ? q : null
                  ])
              );
            if (src) {
              paintIcon(im, src).then(url => { if (!url) { im.remove(); cell.classList.remove('hasArt'); } });
              cell.classList.add('hasArt');
              cell.append(im);
              im.addEventListener(
                'error',
                () => {
                  im.remove();
                  cell.classList.remove('hasArt');
                },
                { once: true }
              );
            }
          } catch {}
        copy.append(
          nodeEquipmentCatalog('small', q.label, 'watchItemLabel'),
          nodeEquipmentCatalog('strong', q.name, 'watchItemName')
        );
        if (q.extra && !none) copy.append(nodeEquipmentCatalog('span', q.extra, 'watchItemDetail'));
        cell.append(copy);
        spectatorGearFragment.append(cell);
      }
      watchGun.replaceChildren(spectatorGearFragment);
    }
  }
  if (voluntary) {
    respawnButton.hidden = false;
    respawnButton.disabled = false;
    respawnButton.textContent = tr('BACK TO LOADOUT', 'ДО СПОРЯДЖЕННЯ');
    watchHint.textContent =
      controlLabel('fixed', 'Space', gameLanguage === 'uk') + '/' +
      ['spectatorPrev', 'spectatorNext'].map(k => controlLabel('spectator', k, gameLanguage === 'uk')).join('/') +
      tr(" — SWITCH PLAYER, ESC — RETURN", " — ЗМІНИТИ ГРАВЦЯ, ESC — ПОВЕРНУТИСЯ");
    return;
  }
  const automatic = netActive && onlineWarmup() && !supportsManualRespawn;
  respawnButton.hidden = limited || automatic;
  respawnButton.disabled = !ready || spawnRequested;
  respawnButton.textContent = spawnRequested
    ? tr("RESPAWNING", "ВІДРОДЖЕННЯ")
    : ready
      ? tr('RESPAWN', 'ВІДРОДИТИСЯ')
      : tr("RESPAWN IN ", "ВІДРОДЖЕННЯ ЧЕРЕЗ ") +
        Math.max(1, Math.ceil((DEATH_PRESENTATION_MS - (performance.now() - deathAt)) / 1000)) +
        tr("S", "С");
  watchHint.dataset.ready = 'false';
  watchHint.textContent = automatic
    ? tr(
        "THIS SERVER USES AUTOMATIC WARM-UP RESPAWN",
        "НА ЦЬОМУ СЕРВЕРІ АВТОМАТИЧНЕ ВІДРОДЖЕННЯ ПІД ЧАС РОЗМИНКИ"
      )
    : limited
      ? ['deathPrev', 'deathNext'].map(k => controlLabel('spectator', k, gameLanguage === 'uk')).join('/') +
        tr(" — SWITCH PLAYER", " — ЗМІНИТИ ГРАВЦЯ")
      : (window.translateUiText?.(tr("SPACE / ENTER OR CLICK THE BUTTON", "ПРОБІЛ / ENTER АБО НАТИСНІТЬ КНОПКУ")) ?? tr("SPACE / ENTER OR CLICK THE BUTTON", "ПРОБІЛ / ENTER АБО НАТИСНІТЬ КНОПКУ")).replace(/\s*\/\s*/g, '/');
}
const hudCombatModels = updateHUD;
let hudAt = 0;
updateHUD = function () {
  let t = performance.now();
  if (t - hudAt < 80) return;
  hudAt = t;
  let r = hudCombatModels();
  $('hud').classList.toggle('spectating', !!player?.dead || state === 'spectate');
  paintWatch();
  return r;
};
$('brandHUD')?.remove();
$('respawnCountdownNotice')?.remove();
