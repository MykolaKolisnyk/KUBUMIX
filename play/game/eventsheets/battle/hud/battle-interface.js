// Бойовий інтерфейс та візуальне відображення шкоди.

'use strict';

// Керування бойовим інтерфейсом.

(() => {
  const el = (tag, cls, txt) => {
    let n = document.createElement(tag);
    n.className = cls || 'battleInterface' + tag[0].toUpperCase() + tag.slice(1);
    if (txt !== undefined) n.textContent = txt;
    return n;
  };
  const icon = (key) => {
    let n = el('span', 'uiIcon');
    n.append(window.createGameIcon(key));
    return n;
  };
  const modeIconNames = ['Counter', 'Battle', 'Capture', 'Survival', 'Infection', 'All'];
  const menuEl = $('menu');
  menuEl.classList.add('legacyBattleInterface');
  const onlinePane = $('onlinePanel').firstElementChild,
    serverWrap = onlinePane.querySelector('.legacyServerBrowser'),
    onlineSide = el('section', 'legacyServerDetails');
  const serverTitle = el('h3', 'headingBattleInterface', 'MATCH DETAILS'),
    serverName = el('strong', 'legacyServerNameLabel', "NO MATCH SELECTED"),
    serverMap = el('span', 'legacyServerMapLabel'),
    serverPlayers = el('span', 'legacyServerPlayerCount');
  onlineSide.append(serverTitle, serverName, serverMap, serverPlayers);
  serverWrap.append(onlineSide);

  const startBtn = $('start'),
    foot = startBtn.parentElement,
    anchor = document.createComment('original start position');
  foot.insertBefore(anchor, startBtn);
  const onlineAction = el('div', 'matchAction');
  onlineSide.append(onlineAction);
  function moveStart() {
    const target = page === 'servers' ? onlineAction : foot;
    if (startBtn.parentElement !== target) {
      if (target === foot) anchor.after(startBtn);
      else target.append(startBtn);
    }
    menuEl.classList.toggle('playBattleInterface', page === 'servers');
    menuEl.classList.toggle('onlineBattleInterface', onlineSelected);
  }
  function paintServer() {
    const r = servers.find((x) => x.id === chosen);
    const put = (n, t) => {
      if (n.dataset.rawBattleInterface !== t) {
        n.dataset.rawBattleInterface = t;
        n.textContent = t;
      }
    };
    put(serverName, r ? getServerDisplayName(r) : 'No match selected');
    put(serverMap, r ? getServerMapName(r) + ' — ' + getModeName(r.mode) : '');
    put(serverPlayers, r ? `${r.players ?? '—'}/${r.capacity ?? '—'}` : 'Select a server or create one.');
  }
  function decorateModes() {
    const pairs = {
      Контра: 'Counter',
      Битва: 'Battle',
      Захоплення: 'Capture',
      Виживання: 'Survival',
      Зараження: 'Infection', Зомбі: 'Infection'
    };
    for (const b of document.querySelectorAll('#modes button,.modeFilterInventoryIcons button')) {
      const t = b.textContent.trim();
      let key =
        modeIconNames.find((k) => t.toLowerCase().startsWith(k.toLowerCase())) ||
        Object.keys(pairs).find((k) => t.startsWith(k));
      key = pairs[key] || key;
      if (!key) continue;
      b.querySelector('.modeTacticalHud')?.remove();
      if (!b.querySelector('.uiIcon')) b.prepend(icon(key));
      b.dataset.kindBattleInterface = key;
      if (b.closest('#modes')) {
        b.setAttribute('aria-pressed', String(b.classList.contains('active')));
      }
    }
  }
  const choices = renderChoices;
  renderChoices = function () {
    const r = choices();
    decorateModes();
    return r;
  };
  const footer = syncFooter;
  syncFooter = function () {
    const r = footer();
    moveStart();
    paintServer();
    return r;
  };
  const renderServer = renderServers;
  renderServers = function () {
    const r = renderServer();
    decorateModes();
    paintServer();
    return r;
  };
  const goOld = go;
  go = function (p) {
    let r = goOld(p);
    moveStart();
    return r;
  };
  const sw = switchMode;
  switchMode = function (v) {
    let r = sw(v);
    moveStart();
    return r;
  };
  const settingsLabel = $('mainNav').querySelector('[data-page=options] span');
  if (settingsLabel) settingsLabel.textContent = "SETTINGS";
  const navPlay = $('mainNav').querySelector('[data-page="servers"]');
  navPlay.querySelector('svg')?.remove();
  navPlay.prepend(icon('play'));
  renderChoices();
  moveStart();
  paintServer();
  decorateModes();
})();

// Спливаючі числа шкоди у бою; тільки візуальне відображення фактичної втрати здоров’я.
// Спливаючі числа шкоди у бою.

const dmgLayer = uiElement('div', 'ui-battleResults-dmgLayer-div');
dmgLayer.id = 'damageNumbers';
document.body.append(dmgLayer);
let dmgBattleResults = [];
// Додає число в позиції цілі; окремий клас для влучання в голову. До 24 активних елементів.
function addDamage(e, amount, head = false) {
  if (cfg.damageNumbers === false || !e || !Number.isFinite(amount) || amount <= 0) return;
  let node = document.createElement('span');
  node.className = 'damageNumber' + (head ? ' headBattleResults' : '');
  node.textContent = '−' + Math.round(amount);
  dmgLayer.append(node);
  dmgBattleResults.push({ node, x: e.x, y: e.y + 1.94, z: e.z, born: performance.now() });
  while (dmgBattleResults.length > 24) dmgBattleResults.shift().node.remove();
}
// Видаляє всі числа шкоди під час завершення або перезапуску матчу.
function clearDamage() {
  for (const n of dmgBattleResults) n.node.remove();
  dmgBattleResults = [];
}
registerDamageLayer(
  'battle-results',
  (hurtBattleResults) =>
    function (e, d, a) {
      let hp = e?.hp,
        valid = e && a === player && e !== player && !e.dead;
      let r = hurtBattleResults(e, d, a);
      if (valid && e.hp < hp)
        addDamage(
          e,
          hp - Math.max(0, e.hp),
          typeof hitContext !== 'undefined' && hitContext?.zone === 'head'
        );
      return r;
    }
);
const netBattleResults = netEvent;
netEvent = function (e) {
  if (e.type === 'hit' && e.source === myId && e.target !== myId) {
    let target = Number.isFinite(e.x149) ? { x: e.x149, y: e.y149, z: e.z149 } : findRemoteActor(e.target);
    addDamage(target, e.hpDamage149 ?? e.damage, e.zone === 'head');
  }
  return netBattleResults(e);
};
const worldBattleResults = drawWorld;
drawWorld = function (eye, yaw, pitch, zoom, roll = 0) {
  let r = worldBattleResults(eye, yaw, pitch, zoom, roll),
    now = performance.now(),
    vp = battleCamera(...eye, yaw, pitch, zoom, roll);
  dmgBattleResults = dmgBattleResults.filter((o) => {
    let age = (now - o.born) / 1000;
    if (age > 1.05 || state !== 'play') {
      o.node.remove();
      return false;
    }
    let y = o.y + age * 0.38,
      x = o.x,
      z = o.z,
      w = vp[3] * x + vp[7] * y + vp[11] * z + vp[15],
      sx = (vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / w,
      sy = (vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / w;
    let show =
      w > 0.1 &&
      Math.hypot(x - eye[0], y - eye[1], z - eye[2]) < (sceneIsNight() ? 36 : 52) &&
      Math.abs(sx) < 1 &&
      Math.abs(sy) < 1;
    o.node.hidden = !show;
    if (show) {
      o.node.style.left = 50 + sx * 50 + '%';
      o.node.style.top = 50 - sy * 50 + '%';
      o.node.style.opacity = String(Math.pow(Math.max(0, 1 - age / 1.05), 0.75));
    }
    return true;
  });
  return r;
};
