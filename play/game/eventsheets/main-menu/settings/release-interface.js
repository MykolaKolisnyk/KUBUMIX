// Спільні елементи інтерфейсу релізу.

'use strict';

(() => {
  const e = (t, c, s) => {
    let n = document.createElement(t);
    if (c) n.className = c;
    if (s !== undefined) n.textContent = s;
    return n;
  };
  const button = (s, f, c = '') => {
    let b = e('button', c, s);
    b.type = 'button';
    b.onclick = f;
    return b;
  };
  const nav = $('mainNav');
  const collection = e('button');
  collection.dataset.page = 'shop';
  collection.innerHTML = "<span class=\"ui-releaseInterface-span\">COLLECTION</span>";
  collection.prepend(window.createGameIcon('collection'));
  nav.insertBefore(collection, nav.querySelector('[data-page="lobby"]'));
  for (const [id, title] of Object.entries({
    servers: 'Play',
    arsenal: 'Arsenal',
    lobby: 'Profile',
    stats: 'Stats',
    options: 'Settings',

  }))
    nav.querySelector('[data-page="' + id + '"] span').textContent = title;
  const shop = $('page-shop');
  shop.querySelector('h2').textContent = "COLLECTION";
  $('shopTabs').hidden = true;
  $('shopCoins').hidden = true;
  $('shopSkins').hidden = false;
  $('shopSkins').querySelector('h2').textContent = "WEAPON FINISHES";
  $('shopAuthActions').hidden = true;
  $('shopSessionActions').hidden = true;
  $('shopRefresh').hidden = true;
  shop.querySelector('.shophero .overline').textContent = 'PLAYER LEVEL';
  $('shopStatus').textContent = "EARN COSMETIC REWARDS BY PLAYING.";
  if (!window.startupError) $('bootOffline').hidden = true;
  const tag = e('span', 'release-version', GAME_PUBLIC_VERSION);
  document.querySelector('#menu .topbar').append(tag);
  const head = $('page-servers').querySelector('.pagehead');
  head.querySelector('h2').textContent = "PLAY";
  const footer = $('menu').querySelector('.footright');
  const guide = button("HOW TO PLAY", () => showGuide(), 'release-guide');
  footer.prepend(guide);
  $('footerHelp').hidden = true;
  function showGuide() {
    modal(
      'WELCOME TO KUBUMIX',
      `<div class="release-guide-body"><h3 class="ui-releaseInterface-showGuide-h3">START PLAYING</h3><p class="ui-releaseInterface-showGuide-p"><b class="ui-releaseInterface-showGuide-b">MULTIPLAYER:</b> CHOOSE AN OFFICIAL SERVER FROM THE LIST OR USE QUICK PLAY.</p><h3 class="ui-releaseInterface-showGuide-h3">CONTROLS</h3><div class="release-keygrid"><span class="ui-releaseInterface-showGuide-span">W A S D</span> MOVE <span class="ui-releaseInterface-showGuide-span">MOUSE</span> LOOK <span class="ui-releaseInterface-showGuide-span">LMB / RMB</span> FIRE / AIM <span class="ui-releaseInterface-showGuide-span">SPACE / SHIFT</span> JUMP / SPRINT <span class="ui-releaseInterface-showGuide-span">R</span> RELOAD <span class="ui-releaseInterface-showGuide-span">1 / 2 / 3</span> BLOCKS / SHOVEL / PRIMARY <span class="ui-releaseInterface-showGuide-span">4</span> PISTOL <span class="ui-releaseInterface-showGuide-span">E</span> CLASS ABILITY <span class="ui-releaseInterface-showGuide-span">Q / G</span> SPECIAL EQUIPMENT / GRENADE <span class="ui-releaseInterface-showGuide-span">CTRL</span> HOLD TO CROUCH <span class="ui-releaseInterface-showGuide-span">LMB (1)</span> PLACE BLOCKS ONLY <span class="ui-releaseInterface-showGuide-span">TAB</span> SCOREBOARD <span class="ui-releaseInterface-showGuide-span">ESC</span> PAUSE <span class="ui-releaseInterface-showGuide-span">ENTER / T</span> GLOBAL / TEAM CHAT</div><p class="ui-releaseInterface-showGuide-p">CUSTOMIZE MOVEMENT KEYS, MOUSE SENSITIVITY AND GRAPHICS IN SETTINGS. YOUR PROGRESS IS SAVED ON YOUR ACCOUNT WHEN SIGNED IN. PRESS G TO THROW A GRENADE.</p></div>`,
      [
        ["CLOSE", closeModal],
        [
          "START PLAYING",
          () => {
            closeModal();
            go('servers');
          },
          true
        ]
      ],
      'KUBUMIX / FIELD GUIDE'
    );
  }
  $('help').onclick = showGuide;
  const oldGo = go;
  go = function (p) {
    oldGo(p);
    if (p === 'shop') {
      const sub = $('subbar');
      if (sub.firstChild) sub.firstChild.textContent = "COLLECTION";
    }
    guide.hidden = p !== 'servers';
  };

  for (let b of nav.children) {
    b.type = 'button';
    b.setAttribute('aria-label', b.textContent.trim());
  }
  const oldSync = syncFooter;
  syncFooter = function () {
    oldSync();
    $('start').textContent = 'JOIN SERVER';
  };

  go('servers');
  renderChoices();
  refreshProfile();
  syncFooter();
})();
