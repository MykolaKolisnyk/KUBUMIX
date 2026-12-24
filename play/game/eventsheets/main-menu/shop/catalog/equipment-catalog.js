// Каталог магазину, пропозиції, покупки та відображення.
'use strict';

let shopCategory = 'primary',
  shopPage = 0,
  selectedSide = ownedEquipmentState.side,
  workItem = 'vx10';
const categories = [
  ['primary', 'Primary'],
  ['side', 'Sidearms'],
  ['operator', 'Operators'],
  ['gear', 'Equipment']
];
function offer(type, key, name, price, owned, desc) {
  return { type, key, name, price, owned, desc };
}
function shopItems() {
  if (shopCategory === 'primary')
    return Object.entries(primaryCatalog).map(([k, [name, price]]) =>
      offer(
        'primary',
        k,
        name,
        price,
        ownedEquipmentState.primary.includes(k),
        `${classes[k].dmg} damage, ${formatBlockDistance(primaryRange(classes[k].gun))} range`
      )
    );
  if (shopCategory === 'side')
    return Object.entries(sideCatalog).map(([k, c]) =>
      offer(
        'side',
        k,
        c.name,
        c.price,
        ownedEquipmentState.sidearms.includes(k),
        `${c.dmg} damage, ${formatBlockDistance(c.range)} range`
      )
    );
  if (shopCategory === 'operator')
    return outfits.map((o, i) =>
      offer(
        'operator',
        i,
        o.name,
        i === 0 ? 0 : 45 + i * 12,
        ownedEquipmentState.operators.includes(i),
        'Character outfit'
      )
    );
  return [
    offer(
      'grenade',
      'grenade',
      grenadeTypes.gx01.name + ' x3',
      12,
      false,
      'Consumable, G to throw, ' + ownedEquipmentState.grenades + ' in inventory'
    ),
    offer(
      'helmet',
      'helmet',
      'Combat helmet',
      55,
      !!ownedEquipmentState.helmet,
      'Head protection, automatically equipped'
    ),
    offer('vest', 'vest', 'Body armor', 75, !!ownedEquipmentState.vest, '75 armor per spawn, automatically equipped')
  ];
}
function purchase(o) {
  let actual = shopItems().find((q) => q.type === o.type && q.key === o.key);
  if (
    !actual ||
    actual.owned ||
    (actual.type === 'grenade' && ownedEquipmentState.grenades > 17) ||
    !spend(actual.price)
  )
    return false;
  switch (o.type) {
    case 'primary':
      ownedEquipmentState.primary.push(o.key);
      break;
    case 'side':
      ownedEquipmentState.sidearms.push(o.key);
      break;
    case 'operator':
      ownedEquipmentState.operators.push(o.key);
      break;
    case 'helmet':
      ownedEquipmentState.helmet = true;
      break;
    case 'vest':
      ownedEquipmentState.vest = true;
      break;
    case 'grenade':
      ownedEquipmentState.grenades += 3;
      break;
  }
  syncSelectors();
  paintShop();
  return true;
}
const shopEquipmentCatalog = $('page-shop');
shopEquipmentCatalog.querySelector('h2').textContent = "SHOP";
shopEquipmentCatalog.querySelector('.shophero .overline').textContent = 'BALANCE';
shopEquipmentCatalog.querySelector('.shophero h3 span:last-child').textContent = 'KUBCOINS';
$('shopIdentity').textContent = "MATCH REWARDS";
$('shopSkins').querySelector('h2').textContent = "EQUIPMENT CATALOG";
$('shopTabs').hidden = false;
$('shopTabs').className = 'eco-tabsEquipmentCatalog';
const bonusEquipmentCatalog = nodeEquipmentCatalog('div', undefined, 'bonusEquipmentCatalog');
bonusEquipmentCatalog.id = 'bonusEquipmentCatalog';
$('shopSkins').before(bonusEquipmentCatalog);
const shopGrid = $('premiumSkins');
shopGrid.id = 'shopGrid';
const prevPager = shopGrid.nextElementSibling;
if (prevPager?.classList.contains('pageMenuPagination')) prevPager.hidden = true;
function sideModel(k = ownedEquipmentState.side, skin = activeFinish(k)) {
  return []; /* Моделі встановлює model-assets.js до відкриття меню. */
}

paintShop = function () {
  $('shopTabs').replaceChildren(
    ...categories.map(([id, name]) => {
      let b = buttonEquipmentCatalog(name, () => {
        shopCategory = id;
        shopPage = 0;
        paintShop();
      });
      b.classList.toggle('active', id === shopCategory);
      return b;
    })
  );
  let items = shopItems(),
    size = 4,
    pages = Math.ceil(items.length / size);
  shopPage = Math.min(shopPage, pages - 1);
  shopGrid.replaceChildren();
  for (let o of items) {
    let a = nodeEquipmentCatalog('article', undefined, 'eco-cardEquipmentCatalog'),
      c = nodeEquipmentCatalog('canvas', undefined, 'ui-equipmentCatalog-c-canvas');
    c.width = 160;
    c.height = 72;
    a.append(
      c,
      nodeEquipmentCatalog('strong', o.name, 'ui-equipmentCatalog-a-strong'),
      nodeEquipmentCatalog('small', o.desc, 'ui-equipmentCatalog-a-small'),
      buttonEquipmentCatalog(
        o.owned ? 'Owned' : o.price + ' Kubcoins, Buy',
        () => {
          if (!purchase(o)) shopStatus('Not enough Kubcoins or inventory full.');
          else shopStatus('Purchased ' + o.name);
        },
        o.owned || ownedEquipmentState.coins < o.price || (o.type === 'grenade' && ownedEquipmentState.grenades > 17)
      )
    );
    shopGrid.append(a);
    if (o.type === 'primary')
      paintPreview(
        c,
        previewGeometry(false, gunModel(classes[o.key].gun, skins[0].c)),
        0.12,
        -0.09,
        1,
        false
      );
    else if (o.type === 'side')
      paintPreview(c, previewGeometry(false, sideModel(o.key, 0)), 0.16, -0.09, 1, false);
    else if (o.type === 'operator') renderRig(c, -0.35, 0.05, o.key);
    else if (o.type === 'helmet' || o.type === 'vest')
      paintPreview(c, previewGeometry(false, equipModel(o.type)), 0.4, -0.17, 1, false);
    else {
      let cx = c.getContext('2d');
      cx.fillStyle = '#536a44';
      cx.fillRect(70, 25, 20, 28);
      cx.fillStyle = '#252b29';
      cx.fillRect(76, 16, 8, 10);
      cx.strokeStyle = '#d0d8c7';
      cx.strokeRect(84, 17, 7, 7);
    }
  }
  shopStatus('All purchases are earned with in-game coins. No real-money payments.');
};
refreshShop = paintShop;
