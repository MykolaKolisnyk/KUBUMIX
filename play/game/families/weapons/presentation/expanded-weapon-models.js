// Додаткові геометричні моделі зброї.

'use strict';

Object.assign(grips, weaponGripStage('expanded'));
Object.assign(characterGripPoses, grips);

const paletteExpandedWeaponModels = rigPalette;
rigPalette = function (n, team, zombie) {
  let p = paletteExpandedWeaponModels(n, team, zombie);
  if (zombie) return p;
  let o = outfits[n] || outfits[0];
  p.cloth = rigMix(o.c, p.team, team == null ? 0.25 : 0.57);
  p.vest = rigColor(o.c, 0.58);
  p.hair =
    [
      [0.25, 0.13, 0.06],
      [0.5, 0.31, 0.1],
      [0.12, 0.095, 0.075],
      [0.27, 0.16, 0.08],
      [0.34, 0.2, 0.095],
      [0.15, 0.11, 0.06],
      [0.09, 0.08, 0.07],
      [0.5, 0.31, 0.13],
      [0.37, 0.18, 0.08]
    ][n] || p.hair;
  p.skin = [
    [0.94, 0.77, 0.48],
    [0.87, 0.67, 0.44],
    [0.74, 0.53, 0.33],
    [0.92, 0.72, 0.47]
  ][n % 4];
  return p;
};
try {
  let savedExpandedWeaponModels = JSON.parse(accountStore.getItem('selected_loadout') || '{}');
  if (ownedSkin(savedExpandedWeaponModels.skin))
    equippedSkin = inspectedSkin = savedExpandedWeaponModels.skin;
} catch {}

const namesExpandedWeaponModels = {
  kx24: 'Vanguard',
  mx13: 'Spectre',
  vx24: 'Ranger',
  ex16: 'Breacher',
  hx44: 'Sentinel'
};
const translations = {
  'Vanguard': 'Vanguard',
  'Spectre': 'Assault',
  'Ranger': 'Rifleman',
  'Breacher': 'Breacher',
  'Support': 'Support',
  'FRONTIER': 'FRONTIER',
  'WAREHOUSE': 'WAREHOUSE',
  'Woodland': 'Forest',
  'Night ops': 'Night',
  'Desert ops': 'Sand',
  'Rescue': 'Rescuer',
  'Ice': 'Ice',
  'Copper': 'Copper',
  'Night': 'Night',
  'Free skin': 'Free skin'
};

const guideExpandedWeaponModels = document.createElement('div');
guideExpandedWeaponModels.className = 'briefExpandedWeaponModels';
guideExpandedWeaponModels.innerHTML =
  '<strong class="ui-expandedWeaponModels-strong">KUBUMIX <span class="ui-expandedWeaponModels-span">ONLINE</span></strong><small class="ui-expandedWeaponModels-small">MULTIPLAYER</small>';
document.querySelector('#page-lobby .rightcol').prepend(guideExpandedWeaponModels);
const sectionExpandedWeaponModels = document.createElement('div');
sectionExpandedWeaponModels.className = 'collectionExpandedWeaponModels';
sectionExpandedWeaponModels.innerHTML =
  "<b class=\"ui-expandedWeaponModels-b\">10 + 1</b><small class=\"ui-expandedWeaponModels-small\">PRIMARY WEAPON + SIDEARM</small><b class=\"ui-expandedWeaponModels-b\">9</b><small class=\"ui-expandedWeaponModels-small\">PLAYERS</small><b class=\"ui-expandedWeaponModels-b\">18</b><small class=\"ui-expandedWeaponModels-small\">ARENAS</small>";
document.querySelector('#page-lobby .rightcol').append(sectionExpandedWeaponModels);

const loadoutExpandedWeaponModels = refreshProfile;
refreshProfile = function () {
  loadoutExpandedWeaponModels();
  if (gameLanguage === 'en' && namesExpandedWeaponModels[equipped])
    $('lobbyClass').textContent = namesExpandedWeaponModels[equipped];
};

const collisionExpandedWeaponModels = terrainContact;
terrainContact = function (q) {
  let [x, y, z] = q.p,
    r = q.r;
  if (y - r >= 1 && y + r < H) {
    let occupied = false;
    outer: for (let b = Math.floor(y - r); b <= Math.floor(y + r); b++)
      for (let a = Math.floor(x - r); a <= Math.floor(x + r); a++)
        for (let c = Math.floor(z - r); c <= Math.floor(z + r); c++)
          if (get(a, b, c)) {
            occupied = true;
            break outer;
          }
    if (!occupied) return;
  }
  return collisionExpandedWeaponModels(q);
};
