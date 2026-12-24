// Параметри цін і покращень та зведений каталог товарів магазину.

'use strict';

// Параметри покращень зброї, рівні покращення та ціни оздоблень.

const upgradeSpecs = Object.freeze({
  damage: ["DAMAGE", "УРОН", 0.02],
  rate: ["FIRE RATE", "ТЕМП СТРІЛЬБИ", 0.02],
  capacity: ["MAGAZINE", "МІСТКІСТЬ МАГАЗИНУ", 0.03],
  reload: ["RELOAD SPEED", "ПЕРЕЗАРЯДЖАННЯ", 0.03],
  accuracy: ["ACCURACY", "ТОЧНІСТЬ", 0.03],
  recoil: ["RECOIL CONTROL", "КОНТРОЛЬ ВІДДАЧІ", 0.03],
  range: ["RANGE", "ДАЛЬНІСТЬ", 0.02]
});
const upgradePrices = [8, 14, 23, 35, 50];
const extraFinishPrices = [32, 28, 30, 30, 28, 35, 35, 42];

// Збирає категорії товарів у єдиний каталог, зберігаючи стабільні ID та порядок.

const baseShopCatalog = Object.freeze([
  ...shopWeaponProducts,
  ...shopEquipmentProducts,
  ...shopOpticProducts,
  ...shopFinishProducts,
  ...shopExtraPistolProducts,
  ...shopExtraSpecialProducts
]);

// KX-77 використовує стандартну штурмову оптику й ціни класичних камуфляжів KX-66.
const weaponExtras = baseShopCatalog
  .filter((i) => i.weapon === 'primary:kx66' && (i.kind === 'optic' || i.kind === 'finish'))
  .map((i) => ({ ...i, id: i.id.replace(':kx66:', ':kx77:'), weapon: 'primary:kx77', legacyPrice: 0 }));

const shopCatalog = Object.freeze([
  ...battleCardCatalog,
  ...characterSkinCatalog,
  ...supplyCatalog,
  ...collectionCatalogProducts,
  ...extraGear,
  {
    id: 'primary:vx91',
    kind: 'primary',
    key: 'vx91',
    price: 0,
    roles: ['recon'],
    level: 1,
    premium: true
  },
  ...baseShopCatalog,
  ...weaponExtras,
  ...baseShopCatalog
    .filter((i) => i.kind === 'primary' || i.kind === 'side')
    .flatMap((w) =>
      extraFinishPrices.map((price, i) => ({
        id: 'finish:' + w.id + ':' + (i + 6),
        kind: 'finish',
        key: String(i + 6),
        weapon: w.id,
        price,
        roles: ['all'],
        level: 1,
        legacyPrice: 0
      }))
    ),
  ...baseShopCatalog
    .filter((i) => i.kind === 'primary' || i.kind === 'side')
    .flatMap((w) =>
      Object.keys(upgradeSpecs).flatMap((stat) =>
        upgradePrices.map((price, i) => ({
          id: 'upgrade:' + w.id + ':' + stat + ':' + (i + 1),
          kind: 'upgrade',
          key: stat,
          tier: i + 1,
          weapon: w.id,
          price,
          roles: ['all'],
          level: 1,
          legacyPrice: 0
        }))
      )
    )
]);
