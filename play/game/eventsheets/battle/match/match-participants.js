// Вхід у матч, спорядження та синхронізація учасників.

'use strict';

// Початок онлайн-матчу.

function startOnline(m) {
  lastNetworkKillEvent = Number.isSafeInteger(m.killBaseline180) && m.killBaseline180 >= 0 ? m.killBaseline180 : 0;
  resetBattleVisuals();
  heldLoadoutKey = '';
  networkExpectedLoadout = null;
  networkLoadoutWarning = '';
  networkCatalogWorld = m.catalogWorld === 1;
  syncOnlinePhase(m);
  infectionRoundStarted = !!m.infection42;
  wave = m.wave42 || 0;
  waveWait = m.waveWait42 ?? MODE_START_DELAY_SECONDS;
  onlineCombatStatistics = {
    round: Number(m.round) || 0,
    kills: Math.max(0, Number(m.player.kills) || 0),
    deaths: Math.max(0, Number(m.player.deaths) || 0)
  };
  resetBattleExperience();
  $('modal').classList.remove('battleResultsScreen');
  $('modalBody').replaceChildren();
  netActive = true;
  netEnded = false;
  myId = m.id;
  netServer = m.room;
  shopEconomy.setReservedBattleStock(m.own?.supplyStock350 ?? null, m.own?.collectionLease351 === true);
  modeIndex = m.room.mode;
  mapIndex = m.room.map;
  classDef = getPrimaryWeaponStats(m.player.cls);
  installOnlineWorld(m);
  installCollectionOnline(m);
  rebuild();
  player = { ...m.player, vy: Number.isFinite(m.player.vy) ? m.player.vy : 0 };
  bodies = [];
  ownBody = null;
  netSpawn = player.spawn;
  bots = [];
  scores = [0, 0, 0, 0];
  matchElapsed = Math.max(0, Number(m.elapsed) || 0);
  time = Math.max(0, gameDuration() - matchElapsed);
  kills = deaths = builds = 0;
  particles = [];
  tracers = [];
  feed = [];
  cool = reload = recoil = damageFlash = medCooldown = 0;
  reloadRequested = false;
  slot = 1;
  keys = {};
  mouse = [false, false];
  aim = false;
  syncHeld(m.player, true);
  syncLoot(m);
  applyOwn(m.own);
  receiveSurvivalSupplies(m);
  resetOnlineInfectionFeed(m);
  zAttack = -1e6;
  state = 'play';
  $('menu').hidden = true;
  $('modal').hidden = true;
  $('hud').hidden = false;
  $('netHud').hidden = !onlineIndicatorEnabled;
  // Підключення до сервера не означає, що гравець уже вступив у бій.
  clearBattleNotices();
  if (!player.awaitingDeployment && !player.dead && m.warmupRestart && onlineRoundPhase === 'active') {
    notice(gameText('BATTLE STARTED', 'БІЙ РОЗПОЧАТО'), 3);
  }
  updateHUD();
  lock();
}

// Синхронізація спорядження, луту і стану власного гравця.

const lootLookup = new Map();
function syncLoot(m) {
  if (!Array.isArray(m.loot30) || (!m.loot30.length && !heldEquipmentVisualState.drops.length)) return;
  const existing = lootLookup;
  existing.clear();
  for (const w of heldEquipmentVisualState.drops) existing.set(w.id, w);
  const next = [], seen = new Set();
  for (const w of m.loot30) {
    const l = w?.loot29;
    if (!l || !Number.isSafeInteger(w.id) || seen.has(w.id) ||
        !['primary', 'side'].includes(w.kind) ||
        !Array.isArray(w.p) || w.p.length !== 3 || !w.p.every(Number.isFinite) ||
        !Array.isArray(w.v) || w.v.length !== 3 || !w.v.every(Number.isFinite) ||
        ![w.yaw, w.pitch, w.life, w.spin].every(Number.isFinite) || w.life <= 0 ||
        typeof l.key !== 'string' ||
        !(w.kind === 'primary' ? Object.hasOwn(classes, l.key) : Object.hasOwn(sideCatalog, l.key))) continue;
    seen.add(w.id);
    const prior = existing.get(w.id),
      old = prior?.loot29;
    // Повторно використовуємо модель лише за наявності попереднього спорядження.
    let info =
      prior &&
      old &&
      prior.kind === w.kind &&
      old.key === l.key &&
      old.finish === l.finish &&
      old.optic === l.optic
        ? prior.info
        : null;
    if (!info) {
      const type = w.kind === 'primary' ? classes[l.key]?.gun : 'PISTOL';
      if (!type) continue;
      info = combatFirearm(type, w.kind === 'side' ? l.key : 'px05', l.finish, l.optic);
    }
    next.push({ ...w, info });
    if (next.length >= 32) break;
  }
  existing.clear();
  heldEquipmentVisualState.drops = next;
}
let heldLoadoutKey = '',
  networkExpectedLoadout = null,
  networkLoadoutWarning = '';
function syncHeld(self, initial = false) {
  if (!self || self.awaitingDeployment) return;
  const primary = [self.primaryWeaponClass, self.cls, equipped].find((k) => Object.hasOwn(classes, k)) || 'kx12',
    role = Object.hasOwn(classes, self.cls) ? self.cls : primary;
  const side = Object.hasOwn(sideCatalog, self.side110)
    ? self.side110
    : Object.hasOwn(sideCatalog, ownedEquipmentState.side)
      ? ownedEquipmentState.side
      : 'px05';
  const optic = allowedOptic(
      classes[primary].gun,
      self.optic116 ?? (primary === equipped ? primaryOpticSelection : undefined)
    ),
    sideOptic = allowedOptic(
      'PISTOL',
      self.sideOptic116 ?? (side === ownedEquipmentState.side ? sideOpticSelection : undefined)
    );
  const finish = (self.finish110 ?? (primary === equipped ? primaryFinishSelection : 0)) | 0,
    sideFinish = (self.sideFinish110 ?? (side === ownedEquipmentState.side ? sideFinishSelection : 0)) | 0;
  if (networkExpectedLoadout) {
    const expected = networkExpectedLoadout;
    networkExpectedLoadout = null;
    networkLoadoutWarning =
      expected.primary !== primary || expected.side !== side
        ? gameLanguage === 'uk'
          ? 'Хост замінив вибрану зброю; перевірте версію сервера.'
          : 'Host replaced selected weapon; check server version.'
        : '';
    if (networkLoadoutWarning) {
      console.warn(networkLoadoutWarning, expected, { primary, side });
      notice(networkLoadoutWarning, 3);
    }
  }
  const localSkin = typeof characterOutfit === 'function' ? characterOutfit(roleKey(role)) : undefined;
  // Якщо виданий квиток не підтверджено сервером, не підміняємо його
  // стандартний результат локально. Пояснюємо причину один раз за життя.
  if (player && typeof state !== 'undefined' && state === 'play' && !self.dead &&
      localSkin === 21 && Number.isInteger(self.outfit) && self.outfit !== 21 &&
      player.commanderSkinWarningSpawn !== self.spawn) {
    player.commanderSkinWarningSpawn = self.spawn;
    notice(gameLanguage === 'uk'
      ? 'Сервер не підтвердив скін Командира. Спробуйте повторно екіпірувати його.'
      : 'The server did not confirm the Commander skin. Try equipping it again.', 4);
  }
  const key = [
    role,
    primary,
    side,
    optic,
    sideOptic,
    finish,
    sideFinish,
    self.weaponPickupSerial,
    self.spawn,
    self.knife123,
    self.grenadeKind147,
    self.specialKind147,
    self.helmetIssued,
    self.vest,
    self.outfit,
    localSkin
  ].join('|');
  if (!initial && heldLoadoutKey === key) return;
  heldLoadoutKey = key;
  const old = player?.weaponPickupSerial,
    serial = self.weaponPickupSerial || 0;
  if (!originalLoot && !initial && serial !== (old || 0))
    originalLoot = {
      equipped,
      classDef,
      opticChoice116: primaryOpticSelection,
      sideOpticChoice116: sideOpticSelection,
      finish133: primaryFinishSelection,
      sideFinish133: sideFinishSelection,
      side: ownedEquipmentState.side,
      role: player.localClassRole
    };
  const c = getPrimaryWeaponStats(role),
    w = getPrimaryWeaponStats(primary);
  equipped = primary;
  classDef = { ...w, hp: c.hp, armor: c.armor };
  ownedEquipmentState.side = side;
  primaryOpticSelection = optic;
  sideOpticSelection = sideOptic;
  primaryFinishSelection = clamp(finish, 0, skins.length - 1);
  sideFinishSelection = clamp(sideFinish, 0, skins.length - 1);
  // Підтверджений хостом скін однаковий для власного силуету та інших гравців.
  player.localCharacterOutfit = Number.isInteger(self.outfit)
    ? clamp(self.outfit, 0, outfits.length - 1)
    : Number.isInteger(localSkin) ? clamp(localSkin, 0, outfits.length - 1) : 0;
  outfit = player.localCharacterOutfit;
  if (self.knife123) knifeChoice = Object.hasOwn(knifeNames, self.knife123) ? self.knife123 : 'bx06';
  if (self.grenadeKind147) selectedGrenadeKind = self.grenadeKind147;
  if (self.specialKind147) selectedSpecialKind = self.specialKind147;
  player.localClassRole = roleKey(role);
  if (!initial && serial !== (old || 0)) {
    slot = self.slot === 5 ? 1 : self.slot;
    if (typeof clearFirearmVisualMotion === 'function') clearFirearmVisualMotion();
    cancelAimOnEquip();
    reload = 0;
    pickupAt = performance.now();
    raiseAt = pickupAt;
    weaponSwap = 1;

    sound('draw157', 0.77, slot === 1 ? primary : slot === 2 ? side : equipmentKind(player, slot));
    notice(gameLanguage === 'uk' ? 'Зброю підібрано' : 'Weapon picked up', 1.2);
  }
}
function applyOwn(o) {
  if (!o) return;
  if (netServer?.official && o.supplyStock350) shopEconomy.setReservedBattleStock(o.supplyStock350, o.collectionLease351 === true);
  if (player && Number.isFinite(o.stamina104)) {
    player.stamina = Math.max(0, Math.min(1, o.stamina104));
    player.staminaRecoveryRemaining = Math.max(0, Math.min(0.8, Number(o.staminaRest104) || 0));
    player.sprintLocked = !!o.sprintLocked104;
    player.sprint104 = !!o.sprint104;
  }
  mag = o.mag;
  reserve = o.reserve;
  reload = o.reloadSlot === undefined || o.reloadSlot === slot - 1 ? Math.max(0, Number(o.reload) || 0) : 0;
  netReloadDuration = Number(o.reloadDurationSeconds) || 0;
  medCooldown = o.med;
  blocksLeft = o.blocks;
}

// Мережеві гравці та індекс акторів.

let remotePacketAt = 0,
  remoteInterval = 33;

const remoteRosterLookup = new Map();
// Збереження видимої позиції між серверними знімками; мережеві
// поля оновлюються навіть якщо склад кімнати залишився незмінним.
function updateRemoteRosterActor(b, p) {
  const { x, y, z, yaw, phase, pitch } = b;
  Object.assign(b, p);
  b.supplyVisual501 = p.supplyVisual501;
  b.battleCard520 = p.battleCard520 || 0;
  b.x = x;
  b.y = y;
  b.z = z;
  b.yaw = yaw;
  b.phase = phase;
  b.pitch = pitch;
  b.tx = p.x;
  b.ty = p.y;
  b.tz = p.z;
  b.tyaw = p.yaw;
  b.tpitch = p.pitch;
}
function syncRemoteRoster(previous, players, ownId) {
  // Найчастіший випадок: ті самі актори в тому самому порядку.
  // Не перебудовуємо обидва індекси і не створюємо новий масив.
  let count = 0, same = true;
  for (const p of players) {
    if (p.id === ownId || p.awaitingDeployment) continue;
    const b = previous[count++];
    if (!b || b.id !== p.id || b.spawn !== p.spawn) { same = false; break; }
  }
  if (same && count === previous.length) {
    let i = 0;
    for (const p of players) {
      if (p.id === ownId || p.awaitingDeployment) continue;
      updateRemoteRosterActor(previous[i++], p);
    }
    return previous;
  }
  // Вхід/вихід, респавн або перестановка: звичайне зіставлення за ID.
  const old = remoteRosterLookup;
  old.clear();
  for (const b of previous) old.set(b.id, b);
  const next = [];
  for (const p of players) {
    if (p.id === ownId || p.awaitingDeployment) continue;
    let b = old.get(p.id);
    if (b && b.spawn === p.spawn) updateRemoteRosterActor(b, p);
    else b = { ...p, tx: p.x, ty: p.y, tz: p.z, tyaw: p.yaw, tpitch: p.pitch, phase: 0 };
    next.push(b);
  }
  old.clear();
  return next;
}

const remoteActorIndex = new Map();
let remoteActorRoster = null,
  remoteActorCount = 0;
function findRemoteActor(id) {
  if (!netActive || typeof id !== 'string') return bots.find((b) => b.id === id);
  if (remoteActorRoster !== bots || remoteActorCount !== bots.length) {
    remoteActorRoster = bots;
    remoteActorCount = bots.length;
    remoteActorIndex.clear();
    for (const b of bots) remoteActorIndex.set(b.id, b);
  }
  return remoteActorIndex.get(id);
}

// Упорядковані знімки перевірено до цього етапу. Фільтруємо один раз перед стрічкою, звуками, серіями, панелями смерті та іншими споживачами подій.
