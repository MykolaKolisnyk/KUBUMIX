// Вибір і застосування бойового спорядження.

'use strict';
let battleRedeploy = null,
  pendingTeamSwitch = null,
  redeploySerial = 0;

let teamChoice = -1,
  selectedRole = 'assault',
  knifeChoice = 'bx06';
const knifeNames = {
  'bx01': 'BX-01 LYNX',
  'bx02': 'BX-02 EDGE',
  'bx03': 'BX-03 THORN',
  'bx04': 'BX-04 CLAW',
  'bx05': 'BX-05 FANG',
  'bx06': 'BX-06 TERRA',
  'bx07': 'BX-07 CHOPPER',
  'bx08': 'BX-08 STING',
  'bx09': 'BX-09 HOOK'
};
const bladeNamesUA = {
  'bx01': 'BX-01 РИСЬ',
  'bx02': 'BX-02 ГРАНЬ',
  'bx03': 'BX-03 ШИП',
  'bx04': 'BX-04 КІГОТЬ',
  'bx05': 'BX-05 ІКЛО',
  'bx06': 'BX-06 ЗЕМЛЕРИЙ',
  'bx07': 'BX-07 СІКАЧ',
  'bx08': 'BX-08 ЖАЛО',
  'bx09': 'BX-09 ГАК'
};
function knifeLabel(k, uk = false) {
  const labels = uk ? bladeNamesUA : knifeNames;
  return labels[k] || labels.bx01;
}
function equipCombatLoadout(k, side) {
  equipped = k;
  inspected = k;
  equippedSkin = inspectedSkin = 0;
  outfit = previewOutfit = typeof characterOutfit === 'function' ? characterOutfit(roleKey(k)) : 0;
  const h = ownedEquipmentState.helmetType,
    v = ownedEquipmentState.vestType;
  Object.assign(ownedEquipmentState, createDefaultRoleGear(k, side));
  ownedEquipmentState.helmetType = typeof shopProtection === 'function' && shopProtection('helmet', h) ? h : 'none';
  ownedEquipmentState.vestType = typeof shopProtection === 'function' && shopProtection('vest', v) ? v : 'none';
  ownedEquipmentState.helmet = ownedEquipmentState.helmetType !== 'none';
  ownedEquipmentState.vest = ownedEquipmentState.vestType !== 'none';
  ownedEquipmentState.primary = typeof shopPrimary === 'function' ? shopPrimary(roleKey(k)) : [k];
  ownedEquipmentState.sidearms = typeof shopSide === 'function' ? shopSide() : ['px05'];
  ownedEquipmentState.selected = {};
  ownedEquipmentState.upgrades = {};
  ownedEquipmentState.finishes = {};
  ownedEquipmentState.coins = 0;
  syncSelectors();
  refreshProfile();
}
const joinCombatLoadout = requestJoin,
  prepCombatLoadout = prepareMatch;

requestJoin = function (id, create = false, accessCode = null) {
  return joinCombatLoadout(id, create, accessCode);
};
prepareMatch = function (room = null) {
  if (room) return requestJoin(room.id);
  return false;
};
let deploymentTeamScoreboard = null;
const loadoutKey = 'weapon_loadouts';
const roleLoadoutFields = [
  'k',
  'side',
  'optic116',
  'sideOptic116',
  'knife',
  'blockKind',
  'finish',
  'sideFinish',
  'grenadeKind',
  'specialKind',
  'helmet98',
  'vest98',
  'helmetType',
  'vestType'
];
function roleSnapshot(d) {
  return Object.fromEntries(roleLoadoutFields.map((k) => [k, d[k]]));
}
function switchRole(d, id) {
  saveLoadoutBotBrain(d);
  const prior = d.roleLoadouts126?.[id];
  d.role = id;
  if (prior) Object.assign(d, prior);
  else {
    d.k = shopPrimary(id).includes(d.byRoleBotBrain?.[id]) ? d.byRoleBotBrain[id] : shopPrimary(id)[0];
    d.knife = d.meleeByRole104?.[id] || d.knife;
    const look = d.catalogMatchmakingMenu?.['primary:' + d.k];
    d.optic116 = look?.optic || 'iron';
    d.finish = look?.finish || 0;
  }
  shopValidateLoadout(d);
}

function saveLoadoutBotBrain(d) {
  if (!d || !combatClasses[d.role]?.weapons.includes(d.k)) return;
  const memo = d.catalogMatchmakingMenu || (d.catalogMatchmakingMenu = Object.create(null));
  memo['primary:' + d.k] = { optic: d.optic116, finish: d.finish };
  memo['side:' + d.side] = { optic: d.sideOptic116, finish: d.sideFinish };
  const byRole = d.byRoleBotBrain || (d.byRoleBotBrain = {});
  byRole[d.role] = d.k;
  const meleeByRole = d.meleeByRole104 || (d.meleeByRole104 = {});
  meleeByRole[d.role] = d.knife;
  const profiles = d.roleLoadouts126 || (d.roleLoadouts126 = {});
  profiles[d.role] = roleSnapshot(d);
  try {
    const raw = JSON.stringify({
      role: d.role,
      k: d.k,
      side: d.side,
      optic116: d.optic116,
      sideOptic116: d.sideOptic116,
      knife: d.knife,
      blockKind: d.blockKind,
      finish: d.finish,
      sideFinish: d.sideFinish,
      grenadeKind: d.grenadeKind,
      specialKind: d.specialKind,
      helmet98: !!d.helmet98,
      vest98: !!d.vest98,
      helmetType: d.helmetType,
      vestType: d.vestType,
      catalogMatchmakingMenu: memo,
      byRoleBotBrain: byRole,
      meleeByRole104: meleeByRole,
      roleLoadouts126: profiles
    });
    if (accountStore.getItem(loadoutKey) !== raw) accountStore.setItem(loadoutKey, raw);
  } catch {}
}
function restoreLoadout(d) {
  let a;
  try {
    a = JSON.parse(accountStore.getItem(loadoutKey) || 'null');
  } catch {}
  if (!a || typeof a !== 'object') return d;
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k),
    finish = (v) => Math.max(0, Math.min(finishesWeaponFinishes.length - 1, Number(v) | 0));
  if (has(combatClasses, a.role)) d.role = a.role;
  if (typeof a.k === 'string')
    d.k = combatClasses[d.role].weapons.includes(a.k) ? a.k : combatClasses[d.role].weapons[0];
  if (has(sideCatalog, a.side)) d.side = a.side;
  else if (a.side) d.side = 'px05';
  if (has(knifeNames, a.knife)) d.knife = a.knife;
  d.blockKind = a.blockKind || 'team';
  if (a.grenadeKind === 'none' || grenadeItems().some(([k]) => k === a.grenadeKind))
    d.grenadeKind = a.grenadeKind;
  if (a.specialKind === 'none' || specialItems().some(([k]) => k === a.specialKind))
    d.specialKind = a.specialKind;
  d.optic116 = allowedOptic(classes[d.k].gun, a.optic116);
  d.sideOptic116 = allowedOptic('PISTOL', a.sideOptic116);
  d.finish = finish(a.finish);
  d.sideFinish = has(sideCatalog, a.side) ? finish(a.sideFinish) : 0;
  if (!has(sideCatalog, a.side)) d.sideOptic116 = 'iron';
  d.helmet98 = a.helmet98 === true;
  d.vest98 = a.vest98 === true;
  d.helmetType = protectionId('helmet', a.helmetType, d.helmet98);
  d.vestType = protectionId('vest', a.vestType, d.vest98);
  d.catalogMatchmakingMenu = Object.create(null);
  for (const [key, v] of Object.entries(a.catalogMatchmakingMenu || {})) {
    const [kind, id] = key.split(':');
    if (!v || typeof v !== 'object') continue;
    const type =
      kind === 'primary' && has(classes, id)
        ? classes[id].gun
        : kind === 'side' && has(sideCatalog, id)
          ? 'PISTOL'
          : null;
    if (type)
      d.catalogMatchmakingMenu[key] = { optic: allowedOptic(type, v.optic), finish: finish(v.finish) };
  }
  const pl = d.catalogMatchmakingMenu['primary:' + d.k],
    sl = d.catalogMatchmakingMenu['side:' + d.side];
  if (pl) {
    d.optic116 = pl.optic;
    d.finish = pl.finish;
  }
  if (sl) {
    d.sideOptic116 = sl.optic;
    d.sideFinish = sl.finish;
  }
  d.byRoleBotBrain = {};
  for (const [r, k] of Object.entries(a.byRoleBotBrain || {}))
    if (has(combatClasses, r) && combatClasses[r].weapons.includes(k)) d.byRoleBotBrain[r] = k;
  d.meleeByRole104 = {};
  for (const [r, k] of Object.entries(a.meleeByRole104 || {}))
    if (has(combatClasses, r) && has(knifeNames, k)) d.meleeByRole104[r] = k;
  if (has(knifeNames, a.knife) && !has(d.meleeByRole104, d.role)) d.meleeByRole104[d.role] = a.knife;
  if (has(d.meleeByRole104, d.role)) d.knife = d.meleeByRole104[d.role];
  d.roleLoadouts126 = {};
  for (const [r, profile] of Object.entries(a.roleLoadouts126 || {})) {
    if (!has(combatClasses, r) || !profile || typeof profile !== 'object') continue;
    d.roleLoadouts126[r] = Object.fromEntries(
      roleLoadoutFields.filter((k) => has(profile, k)).map((k) => [k, profile[k]])
    );
    const stored = d.roleLoadouts126[r];
    if (stored.side && !has(sideCatalog, stored.side)) {
      stored.side = 'px05';
      stored.sideOptic116 = 'iron';
      stored.sideFinish = 0;
    }
  }
  if (d.roleLoadouts126[d.role]) Object.assign(d, d.roleLoadouts126[d.role]);
  return d;
}

openTeam = function () {
  state = 'teamselect';
  teamUI.classList.toggle('battleRedeploymentMode', !!battleRedeploy);
  release();
  keys = {};
  mouse = [false, false];
  $('hud').hidden = true;
  $('modal').hidden = true;
  teamUI.hidden = false;
  teamWaiting = false;
  categoryDeploymentMenu = 'primary';
  deploymentTeamScoreboard = restoreLoadout({
    step: 2,
    team: modes[modeIndex].teams === 1 ? 0 : -1,
    role: selectedRole,
    k: combatClasses[selectedRole].weapons.includes(equipped)
      ? equipped
      : combatClasses[selectedRole].weapons[0],
    side: ownedEquipmentState.side || 'px05',
    optic116: primaryOpticSelection,
    sideOptic116: sideOpticSelection,
    knife: knifeChoice,
    finish: primaryFinishSelection,
    sideFinish: sideFinishSelection,
    grenadeKind: selectedGrenadeKind,
    specialKind: selectedSpecialKind,
    helmet98: false,
    vest98: false,
    helmetType: 'none',
    vestType: 'none'
  });
  if (netActive && !supportsProtectionVariants) {
    for (const k of ['helmet', 'vest']) {
      deploymentTeamScoreboard[k + 'Type'] = deploymentTeamScoreboard[k + '98'] ? 'standard' : 'none';
    }
  }
  if (battleRedeploy) deploymentTeamScoreboard.team = player.team;
  renderDeploy();
};
function commitDeployment(d, b, info) {
  if (teamWaiting) return;
  shopValidateLoadout(d);
  saveLoadoutBotBrain(d);
  teamChoice = d.team;
  selectedRole = d.role;
  primaryOpticSelection = allowedOptic(classes[d.k].gun, d.optic116);
  sideOpticSelection = allowedOptic('PISTOL', d.sideOptic116);
  try {
    accountStore.setItem(
      'weapon_optics',
      JSON.stringify({ primary: primaryOpticSelection, side: sideOpticSelection })
    );
  } catch {}
  knifeChoice = d.knife;
  selectedGrenadeKind = d.grenadeKind;
  selectedSpecialKind = d.specialKind;
  equipCombatLoadout(d.k, d.side);
  resetCombatSupplies();
  ownedEquipmentState.helmet = !!d.helmet98;
  ownedEquipmentState.vest = !!d.vest98;
  ownedEquipmentState.helmetType = d.helmetType;
  ownedEquipmentState.vestType = d.vestType;
  setFinish(d.finish, d.sideFinish);
  classDef = combatStats(d.k, classes);
  if (netActive) {
    networkExpectedLoadout = { primary: d.k, side: d.side };
    teamWaiting = true;
    b.disabled = true;
    info.textContent = deploymentText("WAITING FOR HOST…", "ОЧІКУЄМО ПІДТВЕРДЖЕННЯ…");
    send({
      ...inputPacket(true),
      team111: d.team,
      cls119: d.k,
      side119: d.side,
      outfit86: characterOutfit(roleKey(d.k)),
      optic116: primaryOpticSelection,
      sideOptic116: sideOpticSelection,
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
    });
    setTimeout(() => {
      if (state === 'teamselect' && teamWaiting) {
        teamWaiting = false;
        b.disabled = false;
        info.textContent = deploymentText("NO RESPONSE. TRY AGAIN.", "НЕМАЄ ВІДПОВІДІ. СПРОБУЙТЕ ЩЕ РАЗ.");
      }
    }, 4000);
  } else {
    Object.assign(player, {
      cls: d.k,
      hp: classDef.hp,
      maxHp: classDef.hp,
      armor: ownedEquipmentState.vest ? classDef.armor : 0,
      helmet: !!ownedEquipmentState.helmet,
      vest: !!ownedEquipmentState.vest,
      helmetIssued: !!ownedEquipmentState.helmet
    });
    equipProtection(player, d.helmetType, d.vestType, classDef.armor);
    mag = [getLocalMagazineCapacity(0), getLocalMagazineCapacity(1)];
    reserve = [getLocalMagazineCapacity(0) * 4, sideAmmo(ownedEquipmentState.side).reserve];
    blocksLeft = getClassEquipmentKit(d.k).blocks;
    slot = 1;
    selectTeam(d.team);
  }
}

const prevStart = start;
start = function () {
  if (state === 'end' && !netActive) {
    equipCombatLoadout(equipped, ownedEquipmentState.side);
  }
  return prevStart();
};

const navCombatLoadout = go;
go = function (p) {
  return navCombatLoadout(['shop', 'arsenal', 'weaponwork'].includes(p) ? 'servers' : p);
};
paintShop = function () {};
refreshShop = paintShop;
paintWeaponWork = function () {};
purchase = function () {
  return false;
};
const previousProfile = refreshProfile;
refreshProfile = function () {
  previousProfile();
  $('lobbyClass').textContent = getCombatRoleDefinition(equipped).name;
  $('lobbyGun').textContent = primaryName(equipped);
};
const guideCombatLoadout = () =>
  modal(
    'HOW TO PLAY',
    "<p class=\"ui-combatLoadout-guideCombatLoadout-p\">SELECT AN OFFICIAL SERVER, CHOOSE YOUR TEAM, CLASS AND EQUIPMENT, THEN DEPLOY.</p><p class=\"ui-combatLoadout-guideCombatLoadout-p\">WASD MOVE, SHIFT SPRINT, CTRL CROUCH, SPACE JUMP, LMB FIRE/BUILD, RMB AIM, R RELOAD, 1 BLOCKS, 2 MELEE TOOL, 3 PRIMARY, 4 SIDEARM, E CLASS ABILITY, Q SPECIAL, G GRENADE, TAB SCOREBOARD, ENTER GLOBAL CHAT, T TEAM CHAT, ESC PAUSE.</p>",
    [["CLOSE", closeModal, true]]
  );
$('help').onclick = guideCombatLoadout;
document.querySelector('.release-guide').onclick = guideCombatLoadout;
equipCombatLoadout('kx07', 'px05');
go('servers');

let locallyPlacedBlocks = new Set(),
  placedWorld = null;
const setTeamScoreboard = set;
set = function (x, y, z, t) {
  const active = !netActive && ['play', 'chat'].includes(state) && inside(x, y, z);
  if (!active) return setTeamScoreboard(x, y, z, t);
  if (placedWorld !== blocks) {
    placedWorld = blocks;
    locallyPlacedBlocks.clear();
  }
  const old = get(x, y, z),
    k = idx(x, y, z),
    result = setTeamScoreboard(x, y, z, t);
  if (!old && t >= 8 && t <= 11 && y > 0) locallyPlacedBlocks.add(k);
  if (old && !get(x, y, z)) locallyPlacedBlocks.delete(k);
  return result;
};
