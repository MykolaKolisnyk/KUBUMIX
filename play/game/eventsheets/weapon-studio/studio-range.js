// Випробування зброї у студії.

'use strict';

var studioRangeSession = null;
const studioRangeName = () => (gameLanguage === 'uk' ? 'Полігон' : 'Training range');
const rangeGenMap = genMap,
  rangeName = getMapName,
  rangeDiggable = diggable,
  rangeEquipment = equip,
  rangeMenu = menu;
const rangeN = 64,
  rangeSpawn = { x: 32.5, y: TERRAIN_SURFACE_HEIGHT, z: 55.5 };
let studioRangeMapCache = null, studioRangeMapRequest = null;
async function loadStudioRangeMap() {
  if (studioRangeMapCache) return studioRangeMapCache;
  if (studioRangeMapRequest) return studioRangeMapRequest;
  studioRangeMapRequest = (async () => {
    const [meta, raw] = await readMapAssets('studio-range');
    const map = validateMapData(meta, raw, rangeN);
    if (meta.height < TERRAIN_SURFACE_HEIGHT + 4 || !Array.isArray(meta.targets) ||
        !meta.targets.every(i => Number.isInteger(i) && i >= 0 && i < map.data.length))
      throw Error('Invalid training range map');
    return studioRangeMapCache = map;
  })();
  try {
    return await studioRangeMapRequest;
  }
  finally {
    studioRangeMapRequest = null;
  }
}
function buildStudioRange() {
  if (!studioRangeMapCache) throw Error('Training range map not loaded');
  const { meta, data } = studioRangeMapCache;
  N = meta.n;
  H = WORLD_HEIGHT;
  blocks = new Uint8Array(N * N * H);
  blocks.set(data);
  voxelMutation++;
  bases.splice(0, bases.length, ...meta.bases.map((v) => v.slice()));
  points.splice(0, points.length, ...meta.points.map((v) => v.slice()));
  installSpawnMarkers([]);
  palette = blockPalette();
  voxelDamage.clear();
  studioRangeSession.targets = new Set(meta.targets);
  terrainBakeState.world = null;
  dirty = true;
}
genMap = function () {
  return studioRangeSession ? buildStudioRange() : rangeGenMap();
};
getMapName = function (i) {
  return studioRangeSession ? studioRangeName() : rangeName(i);
};
diggable = function (t) {
  return !studioRangeSession && rangeDiggable(t);
};
registerDamageLayer(
  'studio-range',
  (rangeHurt) =>
    function (e, d, a) {
      if (studioRangeSession && e === player) return;
      return rangeHurt(e, d, a);
    }
);
equip = function (n, ...args) {
  if (studioRangeSession && n !== (studioRangeSession.kind === 'side' ? 2 : 1)) return;
  return rangeEquipment(n, ...args);
};
function startStudioRange(kind, k, look, onReturn, onEnter) {
  if (
    studioRangeSession ||
    state !== 'menu' ||
    resourceLoadingInProgress ||
    !['primary', 'side'].includes(kind) ||
    !(kind === 'primary' ? classes[k] : sideCatalog[k])
  )
    return false;
  const c = $('class'),
    previous = {
      mapIndex,
      modeIndex,
      localTeam,
      equipped,
      inspected,
      equippedSkin,
      inspectedSkin,
      outfit,
      previewOutfit,
      opticChoice116: primaryOpticSelection,
      sideOpticChoice116: sideOpticSelection,
      finish133: primaryFinishSelection,
      sideFinish133: sideFinishSelection,
      ownedEquipmentState,
      classDef,
      slot,
      classValue: c.value
    };
  studioRangeSession = {
    kind,
    k,
    look: {
      finish: Math.max(0, Math.min(skins.length - 1, Number(look.finish) || 0)),
      optic: allowedOptic(kind === 'primary' ? classes[k].gun : 'PISTOL', look.optic)
    },
    previous,
    onReturn,
    onEnter,
    targets: new Set(),
    temporaryOption: null
  };
  try {
    leaveOnline();
    unlockAudio();
    onEnter?.();
    document.body.classList.add('studioRangeActive');
    modeIndex = TRAINING_MODE_ID;
    mapIndex = 0;
    localTeam = 0;
    ownedEquipmentState = {
      ...ownedEquipmentState,
      primary: [...ownedEquipmentState.primary],
      sidearms: [...ownedEquipmentState.sidearms],
      upgrades: { ...ownedEquipmentState.upgrades },
      grenades: 0,
      medkit: false
    };
    if (kind === 'primary') {
      equipped = inspected = k;
      primaryOpticSelection = studioRangeSession.look.optic;
      primaryFinishSelection = studioRangeSession.look.finish;
      equippedSkin = inspectedSkin = primaryFinishSelection;
      if (!ownedEquipmentState.primary.includes(k)) ownedEquipmentState.primary.push(k);
      if (![...c.options].some((o) => o.value === k)) {
        const o = new Option(primaryName(k), k);
        c.append(o);
        studioRangeSession.temporaryOption = o;
      }
      c.value = k;
    } else {
      ownedEquipmentState.side = k;
      if (!ownedEquipmentState.sidearms.includes(k)) ownedEquipmentState.sidearms.push(k);
      sideOpticSelection = studioRangeSession.look.optic;
      sideFinishSelection = studioRangeSession.look.finish;
    }
    studioRangeSession.characterOutfit = characterOutfit(roleKey(equipped));
    outfit = previewOutfit = studioRangeSession.characterOutfit;
    start();
    return true;
  } catch (e) {
    console.error('Training range:', e);
    menu();
    return false;
  }
}
function deployStudioRange() {
  const s = studioRangeSession;
  if (!s || !player) return;
  bots = [];
  Object.assign(player, rangeSpawn, {
    vy: 0,
    yaw: 0,
    pitch: 0,
    team: 0,
    cls: equipped,
    localClassRole: roleKey(equipped),
    localCharacterOutfit: s.characterOutfit,
    outfit: s.characterOutfit,
    dead: 0,
    maxHp: classDef.hp,
    hp: classDef.hp,
    armor: 0,
    safeUntil: 0,
    crouchAmount: 0,
    actorMotionState: null
  });
  initMode();
  slot = s.kind === 'side' ? 2 : 1;
  mag = slot === 1 ? [getLocalMagazineCapacity(0), 0] : [0, getLocalMagazineCapacity(1)];
  // Числовий резерв потрібен перевіркам початку перезарядки; на полігоні він не витрачається.
  reserve = slot === 1 ? [getLocalMagazineCapacity(0), 0] : [0, getLocalMagazineCapacity(1)];
  $('slots').classList.remove('visibleEquipmentStrip');
  aim = false;
  cool = reload = recoil = 0;
  keys = {};
  mouse = [false, false];
  ownedEquipmentState.grenades = 0;
  selectedSpecialAmmo = 0;
  resetCombat();
  clearHitMarker();
  paintHUD(true);
}
function studioRangeImpact(r, origin, d) {
  const s = studioRangeSession;
  if (!s || r.a === undefined || !get(r.a, r.b, r.c)) return;
  if (r.last) impactCombatFeedback(r, origin, d);
  if (s.targets.has(idx(r.a, r.b, r.c))) confirmHitMarker('hit');
}

window.addEventListener(
  'keydown',
  (e) => {
    if (
      studioRangeSession &&
      !window.isBattleSettingsOpen?.() &&
      ['play', 'chat'].includes(state) &&
      ['KeyG', 'KeyQ', 'KeyX', 'KeyT', 'KeyY', 'Tab'].includes(e.code)
    ) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },
  true
);
menu = function () {
  const s = studioRangeSession;
  if (!s) return rangeMenu();
  studioRangeSession = null;
  document.body.classList.remove('studioRangeActive');
  const p = s.previous;
  ({
    mapIndex,
    modeIndex,
    localTeam,
    equipped,
    inspected,
    equippedSkin,
    inspectedSkin,
    outfit,
    previewOutfit,
    opticChoice116: primaryOpticSelection,
    sideOpticChoice116: sideOpticSelection,
    finish133: primaryFinishSelection,
    sideFinish133: sideFinishSelection,
    ownedEquipmentState,
    classDef,
    slot
  } = p);
  s.temporaryOption?.remove();
  $('class').value = p.classValue;
  try {
    return rangeMenu();
  } finally {
    s.onReturn?.();
  }
};
