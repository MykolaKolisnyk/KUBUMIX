// Ігрова економіка та операції з валютою.

'use strict';

const premiumSkins = [
  { name: 'Obsidian', c: [0.19, 0.14, 0.27] },
  { name: 'Plasma', c: [0.12, 0.65, 0.73] },
  { name: 'Crimson', c: [0.7, 0.12, 0.19] }
];
for (const s of premiumSkins) skins.push({ ...s, desc: 'Free skin' });
skins.push(
  { name: 'Woodland', desc: 'Olive finish', c: [0.3, 0.43, 0.23] },
  { name: 'Ice', desc: 'Blue metal', c: [0.31, 0.6, 0.77] },
  { name: 'Copper', desc: 'Copper alloy', c: [0.64, 0.34, 0.21] },
  { name: 'Night', desc: 'Navy finish', c: [0.16, 0.22, 0.42] }
);
for (const [name, c, level] of [
  ['Sunburst', [0.92, 0.39, 0.12], 2],
  ['Cobalt', [0.15, 0.32, 0.85], 3],
  ['Jade', [0.12, 0.65, 0.37], 4],
  ['Ivory', [0.87, 0.83, 0.74], 5],
  ['Royal', [0.49, 0.19, 0.78], 7],
  ['Titanium', [0.49, 0.56, 0.63], 10]
])
  skins.push({ name, c, level, desc: 'Level ' + level + ' reward' });
function ownedSkin(i) {
  return (
    Number.isInteger(i) &&
    i >= 0 &&
    i < skins.length &&
    (!skins[i].level || progression.info(xp).level >= skins[i].level)
  );
}
function shopStatus(t) {
  $('shopStatus').textContent = t;
}
function equipPremium(i) {
  if (!ownedSkin(i)) return;
  equippedSkin = inspectedSkin = i;
  saveLoadout();
  refreshProfile();
  sound('equip', 0.5);
  paintShop();
}
function paintShop() {
  let level = progression.info(xp).level;
  $('shopBalance').textContent = level;
  $('shopIdentity').textContent = xp + " XP, ACCOUNT PROGRESSION";
  let sk = $('premiumSkins');
  sk.replaceChildren();
  for (let [i, s] of skins.entries()) {
    let card = document.createElement('article');
    card.className = 'shopcard';
    let art = document.createElement('div');
    art.className = 'skinart';
    art.style.background = 'linear-gradient(135deg,' + rgb(s.c) + ',#121318)';
    let title = uiElement('h3', 'ui-economy-paintShop-title-h3');
    title.textContent = s.name;
    let info = uiElement('small', 'ui-economy-paintShop-info-small');
    info.textContent = s.desc;
    let b = document.createElement('button');
    b.className = 'goldbtn';
    b.textContent = i === equippedSkin ? "EQUIPPED" : ownedSkin(i) ? "EQUIP" : "UNLOCK AT LEVEL " + s.level;
    b.disabled = !ownedSkin(i) || i === equippedSkin;
    b.onclick = () => equipPremium(i);
    card.append(art, title, info, b);
    sk.append(card);
  }
  shopStatus('Earn XP by completing matches. All rewards are cosmetic. No payments.');
}
function refreshShop() {
  paintShop();
}

$('shopRefresh').onclick = refreshShop;
const goBeforeEconomy = go;
go = function (p) {
  goBeforeEconomy(p);
  if (p === 'shop') paintShop();
};
paintShop();
