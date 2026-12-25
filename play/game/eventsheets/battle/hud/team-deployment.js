// Вибір команди і розгортання.

'use strict';

const layoutTeamDeployment = [
  [3, '1', 'Blocks'],
  [4, '2', 'Knife'],
  [7, '2', 'Shovel'],
  [1, '3', 'Primary'],
  [2, '4', 'Sidearm'],
  [8, 'Q', 'Special'],
  [6, 'G', 'Grenade']
];
let heldTeamDeployment = false;
const fireTeamDeployment = fire;
fire = function () {
  if (slot !== 6) return fireTeamDeployment();
  if (!player || player.dead || heldTeamDeployment || cool > 0) return;
  heldTeamDeployment = true;
  let count = ownedEquipmentState.grenades;
  throwGrenade();
  if (ownedEquipmentState.grenades < count) {
    cool = 0.3;
    if (!ownedEquipmentState.grenades) equip(1);
  }
};
document.addEventListener(
  'mouseup',
  (e) => {
    if (e.button === 0) heldTeamDeployment = false;
  },
  true
);
const equipBeforeTeamDeployment = equip;
equip = function (n, ...args) {
  let before = slot;
  equipBeforeTeamDeployment(n, ...args);
  if (before !== slot) {
    heldTeamDeployment = false;
    if (netActive && player && !player.dead) send(inputPacket(false));
    paintHUD(true);
  }
};

const ownTeamDeployment = applyOwn;
applyOwn = function (o) {
  ownTeamDeployment(o);
  if (o && slot === 6 && o.grenades === 0) {
    slot = 1;
    reload = 0;
    cancelAimOnEquip();
  }
};
let hudKey = '',
  hudAtTeamDeployment = 0;
const lootPickupPrompt = document.createElement('div');
lootPickupPrompt.className = 'lootPickupPrompt';
lootPickupPrompt.hidden = true;
$('battleNoticeStack').append(lootPickupPrompt);
function paintHUD(force = false) {
  if (!player) return;
  let t = performance.now();
  if (!force && t - hudAtTeamDeployment < 55) return;
  hudAtTeamDeployment = t;
  // Keep only the equipment strip's accent synchronized with the current UI team palette.
  // Infection and accessibility colors are resolved by the shared actor helper.
  const slotStrip = $('slots'),
    slotTeamColor = actorUiColor(player) || 'var(--ui-orange)';
  if (slotStrip.style.getPropertyValue('--hud-slot-team-color') !== slotTeamColor)
    slotStrip.style.setProperty('--hud-slot-team-color', slotTeamColor);
  let target = state === 'play' ? targetLoot() : null;
  if (lootPickupPrompt.hidden !== !target) lootPickupPrompt.hidden = !target;
  if (target) {
    let name =
      target.info.kind === 'primary'
        ? primaryName(target.loot29.key)
        : sideCatalog[target.loot29.key]?.name;
    setHudText(lootPickupPrompt, '[' + controlLabel('key', 'KeyX', gameLanguage === 'uk') + '] ' + (gameLanguage === 'uk' ? "ПІДІБРАТИ " : "PICK UP ") + name);
  }
  let k = equipped,
    side = ownedEquipmentState.side,
    grenades = ownedEquipmentState.grenades,
    primary = primaryName(k),
    sideName = sideCatalog[side]?.name || sideCatalog.px05.name,
    count = layoutTeamDeployment.filter(
      ([id]) =>
        (id === 6 || id === 8 || allowedSlot(id)) &&
        (id !== 4 || knifeChoice !== 'bx06') &&
        (id !== 7 || knifeChoice === 'bx06')
    );
  const supply = typeof selectedSupply === 'function' && selectedSupply(),
    supplyItem = supply && shopEconomy.catalog.get('block:' + supply);
  let key = [
    previewScale(),
    supply,
    k,
    side,
    activeFinish(k),
    activeFinish(side),
    player.team,
    primaryOpticSelection,
    sideOpticSelection,
    gameLanguage,
    knifeChoice,
    selectedGrenadeKind,
    selectedSpecialKind,
    ...count.map((a) => a[0])
  ].join('|');
  if (key !== hudKey || !$('slots').children.length) {
    hudKey = key;
    let nodes = count.map(([id, hot, name]) => {
      let el = document.createElement('div');
      el.className = 'slot slotTeamDeployment';
      el.dataset.equip = id;
      let item =
        id === 3 && supplyItem
          ? collectionText(supplyItem.en, supplyItem.uk)
          : id === 1
            ? primary
            : id === 2
              ? sideName
              : id === 4 || id === 7
                ? knifeLabel(knifeChoice, gameLanguage === 'uk')
                : id === 6
                  ? grenadeName()
                  : id === 8
                    ? specialName()
                    : gameLanguage === 'uk'
                      ? { 3: 'Блоки', 7: 'Лопата' }[id] || name
                      : name;
      let icon = uiElement('img', 'ui-teamDeployment-icon-img');
      icon.alt = '';
      let mesh = equipmentEquipmentRuntime(player, id).mesh;
      paintIcon(icon, id === 3 && supplyItem ? supplyIcon(supply) : id <= 2 ? weaponIcon(mesh, 'battleHud:' + [id, key].join(':'), id === 2 ? 'PISTOL' : classes[k]?.gun, side, false, 0, false, true) : hudIcon(mesh, [id, key].join(':')));
      let label = uiElement('span', 'ui-teamDeployment-label-span');
      label.textContent = item;
      let num = uiElement('b', 'ui-teamDeployment-num-b');
      num.textContent = hot;
      let amount = uiElement('small', 'ui-teamDeployment-amount-small');
      el.append(num, icon, label, amount);
      el.title = item + ', ' + hot;
      return el;
    });
    $('slots').replaceChildren(...nodes);
  }
  for (let el of $('slots').children) {
    let id = +el.dataset.equip;
    el.classList.toggle('active', id === slot);
    let amt =
      id === 1 || id === 2
        ? mag[id - 1] + '/' + ammoReserveLabel(id)
        : id === 3
          ? supplyItem
            ? shopEconomy.quantity(supplyItem.id)
            : blocksLeft
          : id === 6
              ? (selectedGrenadeKind === 'none' ? '' : grenades)
              : id === 8
                ? (selectedSpecialKind === 'none' ? '' : selectedSpecialAmmo)
                : '∞';
    // Лічильники змінюються тільки при зміні значення, а не на кожному проході HUD.
    setHudText(el.lastElementChild, amt);
    setHudAttribute(el.lastElementChild, 'data-resource-state', battleSlotResource(id, supplyItem));
  }
  if (slot === 6) {
    setHudText($('weapon'), grenadeName());
    setHudText($('mag'), grenades);
    setHudText($('reserve'), '');
    setHudText($('action'), 'LMB: THROW');
  }
  if (slot === 1) setHudText($('weapon'), primary);
  if (slot === 3 && supplyItem) {
    setHudText($('weapon'), collectionText(supplyItem.en, supplyItem.uk));
    setHudText($('mag'), shopEconomy.quantity(supplyItem.id));
    setHudText($('reserve'), '');
  }
  const melee = slot === 4 || slot === 7;
  $('weapon').closest('.ammo')?.classList.toggle('meleeHudIndicator', melee);
  if (melee) setHudText($('weapon'), knifeLabel(knifeChoice, gameLanguage === 'uk'));
}
const updateHud = updateHUD;
updateHUD = function () {
  updateHud();
  paintHUD();
};
$('help').onclick = help;
$('footerHelp').onclick = help;

const teamUI = uiElement('div', 'ui-teamDeployment-teamUI-div');
teamUI.id = 'teamUI';
teamUI.hidden = true;
document.body.append(teamUI);
let teamWaiting = false;
function openTeam() {}
function deployTeamDeployment(capture) {
  teamUI.hidden = true;
  teamWaiting = false;
  $('hud').hidden = false;
  finishBattle(capture);
  paintHUD(true);
}
function selectTeam(t) {
  if (state !== 'teamselect' || teamWaiting) return;
  if (netActive) {
    teamWaiting = true;
    $('teamStatus').textContent = "WAITING FOR TEAM ASSIGNMENT…";
    send({ ...inputPacket(true), team111: t });
    setTimeout(() => {
      if (state === 'teamselect' && teamWaiting) {
        teamWaiting = false;
        $('teamStatus').textContent = "NO RESPONSE. TRY SELECTING AGAIN.";
      }
    }, 4000);
    return;
  }
  if (t < 0) t = bestTeam(modes[modeIndex].teams);
  let old = player.team;
  if (old !== t) {
    let b = bots.find((b) => b.team === t);
    if (b) {
      forgetLocalAssistActor(b);
      b.team = old;
      let { x, y, z } = localSpawnPosition(old, b);
      Object.assign(b, {
        x,
        y,
        z,
        yaw: spawnYaw(old),
        pitch: 0,
        target: null,
        goal: null,
        path: [],
        thinkAt: 0,
        navAt: 0
      });
    }
    forgetLocalAssistActor(player);
    player.team = t;
    localTeam = t;
    let { x, y, z } = localSpawnPosition(t, player);
    Object.assign(player, { x, y, z, yaw: spawnYaw(t), pitch: 0, vy: 0 });
  }
  deployTeamDeployment(true);
}
const netTeamDeployment = handleNet;
handleNet = function (m) {
  let waiting = state === 'teamselect' && netActive;
  // Не губимо результат асинхронної підготовки матчу.
  const result = netTeamDeployment(m);
  if (
    waiting &&
    !battleRedeploy &&
    m.type === 'state' &&
    player &&
    !player.awaitingDeployment &&
    state === 'teamselect'
  )
    deployTeamDeployment(false);
  return result;
};
const menuTeamDeployment = menu;
menu = function () {
  teamUI.hidden = true;
  teamWaiting = false;
  return menuTeamDeployment();
};
