// Майстерня зброї, навігаційні обробники та ініціалізація інвентарю.
'use strict';

const workPage = nodeEquipmentCatalog('section', undefined, 'page');
workPage.id = 'page-weaponwork';
workPage.hidden = true;
shopEquipmentCatalog.after(workPage);
const workNav = nodeEquipmentCatalog('button', undefined, 'ui-equipmentCatalog-workNav-button');
workNav.dataset.page = 'weaponwork';
workNav.innerHTML = "<span class=\"ui-equipmentCatalog-span\">WORKSHOP</span>";
workNav.prepend(window.createGameIcon('tool'));
const navEquipmentCatalog = $('mainNav');
navEquipmentCatalog.insertBefore(workNav, navEquipmentCatalog.querySelector('[data-page="options"]'));
function openWeaponWork(k) {
  workItem = k;
  go('weaponwork');
}
function paintWeaponWork() {
  let all = [...ownedEquipmentState.primary, ...ownedEquipmentState.sidearms];
  if (!all.includes(workItem)) workItem = equipped;
  let k = workItem,
    c = primaryCatalog[k] ? getPrimaryWeaponStats(k) : sideStats(k),
    u = upgradeEquipmentCatalog(k);
  workPage.replaceChildren();
  let h = nodeEquipmentCatalog('div', undefined, 'eco-workhead'),
    select = nodeEquipmentCatalog('select', undefined, 'ui-equipmentCatalog-paintWeaponWork-select');
  for (let id of all)
    select.append(new Option(primaryCatalog[id] ? primaryName(id) : sideCatalog[id].name, id));
  select.value = k;
  select.onchange = () => {
    workItem = select.value;
    paintWeaponWork();
  };
  h.append(
    nodeEquipmentCatalog('h2', "WEAPON WORKSHOP", 'ui-equipmentCatalog-paintWeaponWork-h-h2'),
    select,
    nodeEquipmentCatalog(
      'strong',
      ownedEquipmentState.coins + " KUBCOINS",
      'ui-equipmentCatalog-paintWeaponWork-h-strong'
    )
  );
  workPage.append(h);
  let wrap = nodeEquipmentCatalog('div', undefined, 'eco-workgridEquipmentCatalog'),
    left = nodeEquipmentCatalog('div', undefined, 'pane'),
    right = nodeEquipmentCatalog('div', undefined, 'pane'),
    cv = nodeEquipmentCatalog('canvas', undefined, 'ui-equipmentCatalog-paintWeaponWork-cv-canvas');
  cv.className = 'eco-workpreview';
  left.append(
    cv,
    nodeEquipmentCatalog('h3', "PERFORMANCE UPGRADES", 'ui-equipmentCatalog-paintWeaponWork-left-h3')
  );
  for (let [id, label, val] of [
    ['d', 'Damage', c.dmg],
    ['r', 'Range', formatBlockDistance(c.range)]
  ]) {
    let level = u[id],
      price = 20 + level * 15,
      row = nodeEquipmentCatalog('div', undefined, 'upgradeEquipmentCatalog');
    row.append(
      nodeEquipmentCatalog(
        'strong',
        `${label}: ${val}, ${level}/5`,
        'ui-equipmentCatalog-paintWeaponWork-row-strong'
      ),
      buttonEquipmentCatalog(
        level >= 5 ? 'MAX' : `${price} coins, Upgrade`,
        () => {
          if (level >= 5 || !spend(price)) return;
          ownedEquipmentState.upgrades[k] = { ...u, [id]: level + 1 };
          paintWeaponWork();
        },
        level >= 5 || ownedEquipmentState.coins < price
      )
    );
    left.append(row);
  }
  right.append(nodeEquipmentCatalog('h3', "WEAPON FINISHES", 'ui-equipmentCatalog-paintWeaponWork-right-h3'));
  let sel = nodeEquipmentCatalog('select', undefined, 'ui-equipmentCatalog-paintWeaponWork-sel-select');
  skins.forEach((s, i) =>
    sel.append(
      new Option(s.name + (ownsFinish(k, i) ? ", OWNED" : ', ' + finishPrice(i) + " KUBCOINS"), String(i))
    )
  );
  sel.value = String(activeFinish(k));
  const action = buttonEquipmentCatalog('Equip finish', () => {
    let i = +sel.value;
    if (!ownsFinish(k, i)) {
      let price = finishPrice(i);
      if (!spend(price)) return;
      (ownedEquipmentState.finishes[k] ||= []).push(i);
    }
    ownedEquipmentState.selected[k] = i;
    if (k === equipped) equippedSkin = i;
    paintWeaponWork();
  });
  const desc = nodeEquipmentCatalog('p', '', 'ui-equipmentCatalog-paintWeaponWork-desc-p');
  function paint() {
    let i = +sel.value;
    desc.textContent = ownsFinish(k, i)
      ? "OWNED ON THIS WEAPON"
      : "BUY THIS FINISH FOR " + finishPrice(i) + " KUBCOINS";
    action.textContent = ownsFinish(k, i) ? "EQUIP FINISH" : "BUY & EQUIP";
    action.disabled = !ownsFinish(k, i) && ownedEquipmentState.coins < finishPrice(i);
    paintPreview(
      cv,
      previewGeometry(false, primaryCatalog[k] ? gunModel(classes[k].gun, skins[i].c) : sideModel(k, i)),
      0.12,
      -0.1,
      1,
      false
    );
  }
  sel.onchange = paint;
  right.append(
    sel,
    desc,
    action,
    nodeEquipmentCatalog(
      'p',
      "FINISHES AND UPGRADES APPLY ONLY TO THE SELECTED WEAPON.",
      'ui-equipmentCatalog-paintWeaponWork-right-p'
    )
  );
  wrap.append(left, right);
  workPage.append(wrap);
  paint();
}
const navigateBeforeWeaponWorkshop = go;
go = function (p) {
  if (p === 'weaponwork') {
    navigateBeforeWeaponWorkshop('weaponwork');
    paintWeaponWork();
  } else navigateBeforeWeaponWorkshop(p);
  if (p === 'shop') paintShop();
  if (p === 'arsenal') renderArsenal();
  if (p === 'servers') syncSelectors();
  if (p === 'weaponwork')
    $('subbar').replaceChildren(nodeEquipmentCatalog('span', 'WEAPON WORKSHOP', 'legacyLobbySubtitle'));
  if (p === 'shop') $('subbar').replaceChildren(nodeEquipmentCatalog('span', 'SHOP', 'legacyLobbySubtitle'));
};
workNav.onclick = () => go('weaponwork');
navEquipmentCatalog.querySelector('[data-page="shop"] span').textContent = "SHOP";
navEquipmentCatalog.querySelector('[data-page="arsenal"] span').textContent = "INVENTORY";
shopEquipmentCatalog.querySelector('h2').textContent = "SHOP";
const profileEquipmentCatalog = refreshProfile;
refreshProfile = function () {
  profileEquipmentCatalog();
  if ($('lobbyGun')) $('lobbyGun').textContent = primaryName(equipped);
};
syncSelectors();
refreshProfile();
go('servers');
