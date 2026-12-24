// Стан лобі, керування кімнатами та мережева взаємодія в меню.

'use strict';

// Підключення кнопок і оновлення списку кімнат.

$('refresh').onclick = () => {
  unlockAudio();
  if (typeof connectList === 'function') connectList();
};
$('start').onclick = () => {
  if (typeof joinOnline === 'function') joinOnline();
};
renderServers();

$('identityType').textContent = "ACCOUNT";

// Стан та відображення лобі.

const classNames = Object.fromEntries(Object.keys(primaryCatalog).map((id) => [id, primaryName(id)]));
const skins = [
  { name: 'Standard', desc: "GRAPHITE METAL", c: [0.16, 0.19, 0.21] },
  { name: 'Desert', desc: "SAND FINISH", c: [0.63, 0.49, 0.31] },
  { name: 'Gold', desc: "GOLD ALLOY", c: [0.91, 0.61, 0.16] },
  { name: 'Arctic', desc: "COOL GREY", c: [0.63, 0.72, 0.78] }
];
let equipped = 'kx12',
  equippedSkin = 0,
  history = [];
try {
  let d = JSON.parse(accountStore.getItem('selected_loadout') || '{}');
  if (classes[d.cls]) equipped = d.cls;
  if (skins[d.skin]) equippedSkin = d.skin;
  history = JSON.parse(accountStore.getItem('battle_history') || '[]');
  if (!Array.isArray(history)) history = [];
} catch {}
let inspected = equipped,
  inspectedSkin = equippedSkin,
  page = 'lobby';
$('class').value = equipped;
function saveLoadout() {
  try {
    let v = JSON.stringify({ cls: equipped, skin: equippedSkin }),
      n = $('nickname').value;
    if (accountStore.getItem('selected_loadout') !== v) accountStore.setItem('selected_loadout', v);
    if (accountStore.getItem('nickname') !== n) accountStore.setItem('nickname', n);
  } catch {}
}
function weaponColor() {
  return skins[equippedSkin].c;
}
function refreshProfile() {
  let n = $('nickname').value.trim() || '—';
  $('lobbyName').textContent = n;
  $('topProfile').textContent = n;
  $('levelBadge').textContent = progression.info(xp).level;
  $('profile').textContent = "LEVEL " + progression.info(xp).level + ', ' + xp + ' XP';
  $('nextXp').textContent = Math.floor(progression.info(xp).percent) + '%';
  $('xpFill').style.width = progression.info(xp).percent + '%';
  $('lobbyClass').textContent = classNames[equipped];
  $('lobbyGun').textContent = primaryName(equipped);
}
function syncFooter() {
  let r = servers.find((r) => r.id === chosen);
  $('footerMode').textContent = r ? getModeName(r.mode) : "ONLINE";
  $('footerStatus').textContent = socket?.readyState === 1
      ? "ONLINE, " + servers.reduce((a, r) => a + r.players, 0) + " PLAYERS"
      : "ONLINE, DISCONNECTED";
  document.querySelector('.statusdot').style.background =
    onlineSelected && socket?.readyState !== 1 ? '#9b8170' : '#9ac59d';
  $('selectionInfo').textContent =
    getModeName(modeIndex) + ' — ' + getMapName(mapIndex) + ', ' + classNames[equipped];
  $('start').textContent = 'JOIN';
  $('start').disabled =
    page === 'servers' && onlineSelected && (!serverRules.joinable(r) || socket?.readyState !== 1);
}
function go(p) {
  page = p;
  document.querySelectorAll('.page').forEach((e) => (e.hidden = e.id !== 'page-' + p));
  document
    .querySelectorAll('#mainNav button')
    .forEach((e) => e.classList.toggle('active', e.dataset.page === (p === 'servers' ? 'lobby' : p)));
  $('subbar').innerHTML =
    p === 'lobby' || p === 'servers'
      ? "<button class=\"ui-lobby-go-button\" data-page=\"lobby\">LOBBY</button><button class=\"ui-lobby-go-button\" data-page=\"servers\">SERVER BROWSER</button>"
      : '<button class="active" data-page="' +
        p +
        '">' +
        {
          arsenal: 'Inventory',
          shop: 'Shop / Kubcoins',
          stats: 'Overview',
          leaderboard: 'Rankings',

        }[p] +
        '</button>';
  document
    .querySelectorAll('#subbar button')
    .forEach((b) => b.classList.toggle('active', b.dataset.page === p));
  if (p === 'arsenal') {
    inspected = equipped;
    inspectedSkin = equippedSkin;
    renderArsenal();
  }
  if (p === 'stats' && window.gameModules.ready('profile')) renderStats();
  refreshProfile();
  syncFooter();
  document.querySelector('.workspace').scrollTop = 0;
}
document.addEventListener('click', (e) => {
  let b = e.target.closest('[data-page]');
  if (!b) return;
  unlockAudio();
  sound('equip', 0.3);
  if (b.dataset.online) switchMode(true);
  go(b.dataset.page);
});
$('footerHelp').onclick = help;
$('nickname').addEventListener('input', () => {
  refreshProfile();
  saveLoadout();
});
$('class').addEventListener('change', () => {
  equipped = $('class').value;
  saveLoadout();
  refreshProfile();
  syncFooter();
});
let oldStart = $('start').onclick;
$('start').onclick = () => {
  if (page !== 'servers') {
    go('servers');
    return;
  }
  oldStart();
};
const oldRenderServers = renderServers;
renderServers = function () {
  oldRenderServers();
  syncFooter();
};
const oldRenderChoices = renderChoices;
renderChoices = function () {
  oldRenderChoices();
  syncFooter();
};
function renderArsenal() {
  let list = $('weaponList');
  list.replaceChildren();
  for (let [id, d] of Object.entries(classes)) {
    let b = document.createElement('button');
    b.className = 'weaponitem' + (id === inspected ? ' active' : '');
    let thumb = document.createElement('canvas');
    thumb.width = 124;
    thumb.height = 54;
    thumb.className = 'weaponthumb';
    b.append(thumb);
    let t = uiElement('span', 'ui-lobby-renderArsenal-t-span');
    t.textContent = primaryName(id);
    let sub = uiElement('small', 'ui-lobby-renderArsenal-sub-small');
    sub.textContent = classNames[id] + (id === equipped ? ", EQUIPPED" : '');
    t.append(sub);
    b.append(t);
    b.onclick = () => {
      inspected = id;
      renderArsenal();
      sound('equip', 0.4);
    };
    list.append(b);
    renderPreview(thumb, gunModel(d.gun, [0.48, 0.49, 0.47]), 0.12, -0.08, 0.88, 0, false);
  }
  let d = classes[inspected];
  $('weaponClass').textContent = classNames[inspected];
  $('weaponName').textContent = d.gun;
  $('weaponStats').innerHTML =
    `<div class="ui-lobby-renderArsenal-div"><small class="ui-lobby-renderArsenal-small">DAMAGE</small><strong class="ui-lobby-renderArsenal-strong">${d.dmg}</strong></div><div class="ui-lobby-renderArsenal-div"><small class="ui-lobby-renderArsenal-small">MAGAZINE</small><strong class="ui-lobby-renderArsenal-strong">${d.cap}</strong></div><div class="ui-lobby-renderArsenal-div"><small class="ui-lobby-renderArsenal-small">RESERVE</small><strong class="ui-lobby-renderArsenal-strong">${d.cap * 4}</strong></div><div class="ui-lobby-renderArsenal-div"><small class="ui-lobby-renderArsenal-small">HEALTH</small><strong class="ui-lobby-renderArsenal-strong">${d.hp}</strong></div><div class="ui-lobby-renderArsenal-div"><small class="ui-lobby-renderArsenal-small">ARMOR</small><strong class="ui-lobby-renderArsenal-strong">${d.armor}</strong></div><div class="ui-lobby-renderArsenal-div"><small class="ui-lobby-renderArsenal-small">${equipmentMobilityLabel()}</small><strong class="ui-lobby-renderArsenal-strong">${formatEquipmentMobility(equipmentMobilitySpeed('primary', inspected))}</strong></div>`;
  let sk = $('skinList');
  sk.replaceChildren();
  skins.forEach((s, i) => {
    let b = document.createElement('button');
    b.className = 'skinitem' + (i === inspectedSkin ? ' active' : '');
    let c = uiElement('i', 'ui-lobby-c-i');
    c.style.background = rgb(s.c);
    let t = uiElement('span', 'ui-lobby-t-span');
    t.textContent = s.name;
    let desc = uiElement('small', 'ui-lobby-desc-small');
    desc.textContent = s.desc + (typeof ownedSkin === 'function' && !ownedSkin(i) ? ', 🔒' : '');
    t.append(desc);
    b.append(c, t);
    b.onclick = () => {
      inspectedSkin = i;
      renderArsenal();
      sound('equip', 0.35);
    };
    sk.append(b);
  });
  $('equipStatus').textContent =
    inspected === equipped && inspectedSkin === equippedSkin ? "EQUIPPED" : "UNSAVED CHANGES";
}
$('equipWeapon').onclick = () => {
  if (typeof ownedSkin === 'function' && !ownedSkin(inspectedSkin)) {
    $('equipStatus').textContent = "REACH THE REQUIRED LEVEL TO UNLOCK THIS SKIN.";
    return;
  }
  equipped = inspected;
  equippedSkin = inspectedSkin;
  $('class').value = equipped;
  saveLoadout();
  renderArsenal();
  refreshProfile();
  syncFooter();
  sound('heal', 0.45);
  $('equipStatus').textContent = "LOADOUT SAVED";
};
function recordMatch(win) {
  if (netActive || modeIndex === TRAINING_MODE_ID) return;
  history.unshift({
    mode: modes[modeIndex].name,
    map: mapDefs[mapIndex].name,
    win: !!win,
    kills,
    deaths,
    builds,
    date: new Date().toLocaleDateString('en-US')
  });
  history = history.slice(0, 100);
  try {
    accountStore.setItem('battle_history', JSON.stringify(history));
  } catch {}
}
const oldFinish = finish;
finish = function (win) {
  if (state === 'play') recordMatch(win);
  oldFinish(win);
};
function renderStats() {
  let sums = history.reduce(
    (a, h) => [
      a[0] + (h.win ? 1 : 0),
      a[1] + (+h.kills || 0),
      a[2] + (+h.deaths || 0),
      a[3] + (+h.builds || 0)
    ],
    [0, 0, 0, 0]
  );
  $('statCards').replaceChildren();
  for (let [k, v] of [
    ['Matches', history.length],
    ['Wins', sums[0]],
    ['Kills', sums[1]],
    ['Deaths', sums[2]],
    ['Blocks placed', sums[3]],
    ['K/D', sums[2] ? (sums[1] / sums[2]).toFixed(2) : sums[1]]
  ]) {
    let el = uiElement('div', 'ui-lobby-renderStats-el-div'),
      s = uiElement('small', 'ui-lobby-renderStats-s-small'),
      b = uiElement('strong', 'ui-lobby-renderStats-b-strong');
    s.textContent = k;
    b.textContent = v;
    el.append(s, b);
    $('statCards').append(el);
  }
  $('history').replaceChildren();
  if (!history.length) {
    let p = uiElement('p', 'ui-lobby-renderStats-p');
    p.textContent = "NO COMPLETED MATCHES YET.";
    $('history').append(p);
  }
  for (let h of history.slice(0, 100)) {
    let r = document.createElement('div');
    r.className = 'historyrow';
    for (let t of [
      h.date,
      h.mode + ', ' + h.map,
      h.result === 'draw' ? 'Draw' : h.win ? 'Victory' : 'Defeat',
      h.kills + '/' + h.deaths
    ]) {
      let s = uiElement('span', 'ui-lobby-renderStats-s-span');
      s.textContent = t;
      r.append(s);
    }
    $('history').append(r);
  }
}

function rgb(c, f = 1) {
  return 'rgb(' + c.map((v) => Math.round(clamp(v * f, 0, 1) * 255)).join(',') + ')';
}
function gunModel(type, c) {
  return []; /* Моделі встановлює model-assets.js до відкриття меню. */
}
function renderPreview(canvas,boxes,yaw,pitch,scale,cy,shadow){
  return renderNativePreview(canvas,boxes,yaw,pitch,scale,cy,shadow);
}
let opYaw = -0.35,
  gunYaw = 0.18,
  zoom = 1,
  drag = null;
for (let [id, isGun] of [
  ['operatorPreview', false],
  ['weaponPreview', true]
]) {
  let c = $(id);
  c.onpointerdown = (e) => {
    drag = { isGun, x: e.clientX };
    c.setPointerCapture(e.pointerId);
  };
  c.onpointermove = (e) => {
    if (!drag || drag.isGun !== isGun) return;
    let dx = e.clientX - drag.x;
    drag.x = e.clientX;
    if (isGun) gunYaw += dx * 0.012;
    else opYaw += dx * 0.012;
  };
  c.onpointerup = c.onpointercancel = () => (drag = null);
  if (isGun)
    c.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        zoom = clamp(zoom - e.deltaY * 0.001, 0.65, 1.6);
      },
      { passive: false }
    );
}
function animateLobby(t) {
  if (state === 'menu') {
    if (page === 'lobby') {
      renderPreview(
        $('operatorPreview'),
        null,
        opYaw + Math.sin(t * 0.00065) * 0.13,
        -0.08,
        0.9,
        1.19,
        true
      );
    } else if (page === 'arsenal')
      renderPreview(
        $('weaponPreview'),
        typeof inventorySlot !== 'undefined' && inventorySlot !== 1 && inventorySlot !== 6
          ? gearModel(inventorySlot)
          : gunModel(classes[inspected].gun, skins[inspectedSkin].c),
        gunYaw,
        -0.15,
        zoom * 1.03,
        0.05,
        false
      );
  }
  requestAnimationFrame(animateLobby);
}
// Оновлення профілю потрібне лише у видимому меню.
function startLobbyLoop() {
  requestAnimationFrame(animateLobby);
  setInterval(() => {
    if (state === 'menu' && !document.hidden) {
      refreshProfile();
      syncFooter();
    }
  }, 500);
}
go('lobby');
