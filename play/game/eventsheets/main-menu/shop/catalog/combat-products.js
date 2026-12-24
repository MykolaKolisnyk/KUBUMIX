// Каталог зброї, захисту, гранат і спеціального спорядження.

'use strict';

// Основна і допоміжна зброя: ID, ціни, рівні та доступні класи.

const shopWeaponProducts = Object.freeze([
  {
    'id': 'primary:kx77', 'kind': 'primary', 'key': 'kx77',
    'price': 72, 'roles': ['assault'], 'level': 7, 'legacyPrice': 0
  },
  {
    'id': 'primary:kx12', 'kind': 'primary', 'key': 'kx12',
    'price': 18, 'roles': ['assault'], 'level': 2, 'legacyPrice': 0
  },
  {
    'id': 'primary:kx07', 'kind': 'primary', 'key': 'kx07',
    'price': 0, 'roles': ['assault'], 'level': 1, 'legacyPrice': 125
  },
  {
    'id': 'primary:kx18', 'kind': 'primary', 'key': 'kx18',
    'price': 25, 'roles': ['assault'], 'level': 3, 'legacyPrice': 160
  },
  {
    'id': 'primary:kx24', 'kind': 'primary', 'key': 'kx24',
    'price': 32, 'roles': ['assault'], 'level': 4, 'legacyPrice': 195
  },
  {
    'id': 'primary:kx31', 'kind': 'primary', 'key': 'kx31',
    'price': 42, 'roles': ['assault'], 'level': 5, 'legacyPrice': 230
  },
  {
    'id': 'primary:kx42', 'kind': 'primary', 'key': 'kx42',
    'price': 52, 'roles': ['assault'], 'level': 6, 'legacyPrice': 265
  },
  {
    'id': 'primary:kx50', 'kind': 'primary', 'key': 'kx50',
    'price': 65, 'roles': ['assault'], 'level': 7, 'legacyPrice': 300
  },
  {
    'id': 'primary:kx66', 'kind': 'primary', 'key': 'kx66',
    'price': 75, 'roles': ['assault'], 'level': 7, 'legacyPrice': 335
  },
  {
    'id': 'primary:vx10', 'kind': 'primary', 'key': 'vx10',
    'price': 42, 'roles': ['recon'], 'level': 5, 'legacyPrice': 0
  },
  {
    'id': 'primary:vx24', 'kind': 'primary', 'key': 'vx24',
    'price': 18, 'roles': ['recon'], 'level': 2, 'legacyPrice': 125
  },
  {
    'id': 'primary:vx90', 'kind': 'primary', 'key': 'vx90',
    'price': 50, 'roles': ['recon'], 'level': 5, 'legacyPrice': 160
  },
  {
    'id': 'primary:vx42', 'kind': 'primary', 'key': 'vx42',
    'price': 32, 'roles': ['recon'], 'level': 4, 'legacyPrice': 195
  },
  {
    'id': 'primary:vx19', 'kind': 'primary', 'key': 'vx19',
    'price': 0, 'roles': ['recon'], 'level': 1, 'legacyPrice': 230
  },
  {
    'id': 'primary:vx55', 'kind': 'primary', 'key': 'vx55',
    'price': 52, 'roles': ['recon'], 'level': 6, 'legacyPrice': 265
  },
  {
    'id': 'primary:vx62', 'kind': 'primary', 'key': 'vx62',
    'price': 65, 'roles': ['recon'], 'level': 7, 'legacyPrice': 300
  },
  {
    'id': 'primary:mx09', 'kind': 'primary', 'key': 'mx09',
    'price': 32, 'roles': ['medic'], 'level': 4, 'legacyPrice': 0
  },
  {
    'id': 'primary:mx13', 'kind': 'primary', 'key': 'mx13',
    'price': 18, 'roles': ['medic'], 'level': 2, 'legacyPrice': 125
  },
  {
    'id': 'primary:mx21', 'kind': 'primary', 'key': 'mx21',
    'price': 25, 'roles': ['medic'], 'level': 3, 'legacyPrice': 160
  },
  {
    'id': 'primary:mx05', 'kind': 'primary', 'key': 'mx05',
    'price': 0, 'roles': ['medic'], 'level': 1, 'legacyPrice': 195
  },
  {
    'id': 'primary:mx30', 'kind': 'primary', 'key': 'mx30',
    'price': 42, 'roles': ['medic'], 'level': 5, 'legacyPrice': 230
  },
  {
    'id': 'primary:mx38', 'kind': 'primary', 'key': 'mx38',
    'price': 52, 'roles': ['medic'], 'level': 6, 'legacyPrice': 265
  },
  {
    'id': 'primary:mx47', 'kind': 'primary', 'key': 'mx47',
    'price': 65, 'roles': ['medic'], 'level': 7, 'legacyPrice': 300
  },
  {
    'id': 'primary:ex11', 'kind': 'primary', 'key': 'ex11',
    'price': 25, 'roles': ['engineer'], 'level': 3, 'legacyPrice': 0
  },
  {
    'id': 'primary:ex16', 'kind': 'primary', 'key': 'ex16',
    'price': 18, 'roles': ['engineer'], 'level': 2, 'legacyPrice': 125
  },
  {
    'id': 'primary:ex08', 'kind': 'primary', 'key': 'ex08',
    'price': 0, 'roles': ['engineer'], 'level': 1, 'legacyPrice': 160
  },
  {
    'id': 'primary:ex24', 'kind': 'primary', 'key': 'ex24',
    'price': 32, 'roles': ['engineer'], 'level': 4, 'legacyPrice': 195
  },
  {
    'id': 'primary:ex32', 'kind': 'primary', 'key': 'ex32',
    'price': 42, 'roles': ['engineer'], 'level': 5, 'legacyPrice': 230
  },
  {
    'id': 'primary:ex44', 'kind': 'primary', 'key': 'ex44',
    'price': 52, 'roles': ['engineer'], 'level': 6, 'legacyPrice': 265
  },
  {
    'id': 'primary:ex60', 'kind': 'primary', 'key': 'ex60',
    'price': 65, 'roles': ['engineer'], 'level': 7, 'legacyPrice': 300
  },
  {
    'id': 'primary:hx36', 'kind': 'primary', 'key': 'hx36',
    'price': 25, 'roles': ['support'], 'level': 3, 'legacyPrice': 0
  },
  {
    'id': 'primary:hx44', 'kind': 'primary', 'key': 'hx44',
    'price': 18, 'roles': ['support'], 'level': 2, 'legacyPrice': 125
  },
  {
    'id': 'primary:hx25', 'kind': 'primary', 'key': 'hx25',
    'price': 0, 'roles': ['support'], 'level': 1, 'legacyPrice': 160
  },
  {
    'id': 'primary:hx52', 'kind': 'primary', 'key': 'hx52',
    'price': 32, 'roles': ['support'], 'level': 4, 'legacyPrice': 195
  },
  {
    'id': 'primary:hx64', 'kind': 'primary', 'key': 'hx64',
    'price': 42, 'roles': ['support'], 'level': 5, 'legacyPrice': 230
  },
  {
    'id': 'primary:hx80', 'kind': 'primary', 'key': 'hx80',
    'price': 52, 'roles': ['support'], 'level': 6, 'legacyPrice': 265
  },
  { 'id': 'side:px05', 'kind': 'side', 'key': 'px05', 'price': 0, 'roles': ['all'], 'level': 1 },
  {
    'id': 'side:px01', 'kind': 'side', 'key': 'px01',
    'price': 8, 'roles': ['all'], 'level': 2, 'legacyPrice': 70
  },
  {
    'id': 'side:px02', 'kind': 'side', 'key': 'px02',
    'price': 10, 'roles': ['all'], 'level': 2, 'legacyPrice': 85
  },
  {
    'id': 'side:px03', 'kind': 'side', 'key': 'px03',
    'price': 12, 'roles': ['all'], 'level': 2, 'legacyPrice': 100
  },
  {
    'id': 'side:px04', 'kind': 'side', 'key': 'px04',
    'price': 15, 'roles': ['all'], 'level': 3, 'legacyPrice': 115
  },
  {
    'id': 'side:px06', 'kind': 'side', 'key': 'px06',
    'price': 18, 'roles': ['all'], 'level': 3, 'legacyPrice': 130
  },
  {
    'id': 'side:px07', 'kind': 'side', 'key': 'px07',
    'price': 24, 'roles': ['all'], 'level': 4, 'legacyPrice': 145
  }
]);

// Холодна зброя, гранати, захист, спецспорядження та початкові оздоблення.

const shopEquipmentProducts = Object.freeze([
  { 'id': 'finish:0', 'kind': 'finish', 'key': '0', 'price': 0, 'roles': ['all'], 'level': 1 },
  {
    'id': 'finish:1', 'kind': 'finish', 'key': '1',
    'price': 8, 'roles': ['all'], 'level': 1, 'legacyPrice': 80
  },
  {
    'id': 'finish:2', 'kind': 'finish', 'key': '2',
    'price': 12, 'roles': ['all'], 'level': 1, 'legacyPrice': 100
  },
  {
    'id': 'finish:3', 'kind': 'finish', 'key': '3',
    'price': 15, 'roles': ['all'], 'level': 1, 'legacyPrice': 120
  },
  {
    'id': 'finish:4', 'kind': 'finish', 'key': '4',
    'price': 20, 'roles': ['all'], 'level': 1, 'legacyPrice': 140
  },
  {
    'id': 'finish:5', 'kind': 'finish', 'key': '5',
    'price': 25, 'roles': ['all'], 'level': 1, 'legacyPrice': 160
  },
  { 'id': 'knife:bx01', 'kind': 'knife', 'key': 'bx01', 'price': 8, 'roles': ['all'], 'level': 2 },
  {
    'id': 'knife:bx03', 'kind': 'knife', 'key': 'bx03',
    'price': 8, 'roles': ['all'], 'level': 2, 'legacyPrice': 65
  },
  {
    'id': 'knife:bx02', 'kind': 'knife', 'key': 'bx02',
    'price': 8, 'roles': ['all'], 'level': 2, 'legacyPrice': 65
  },
  {
    'id': 'grenade:gx01', 'kind': 'grenade', 'key': 'gx01',
    'price': 5, 'roles': ['all'], 'level': 1, 'legacyPrice': 90, 'consumable': true
  },
  {
    'id': 'grenade:gx02', 'kind': 'grenade', 'key': 'gx02',
    'price': 5, 'roles': ['all'], 'level': 1, 'legacyPrice': 90, 'consumable': true
  },
  {
    'id': 'special:qx01', 'kind': 'special', 'key': 'qx01',
    'price': 10, 'roles': ['assault', 'recon', 'medic', 'engineer', 'support'], 'level': 1, 'legacyPrice': 125, 'consumable': true
  },
  {
    'id': 'special:lx10', 'kind': 'special', 'key': 'lx10',
    'price': 15, 'roles': ['assault', 'support'], 'level': 1, 'legacyPrice': 125, 'consumable': true
  },
  {
    'id': 'knife:bx04', 'kind': 'knife', 'key': 'bx04',
    'price': 8, 'roles': ['all'], 'level': 2, 'legacyPrice': 65
  },
  {
    'id': 'knife:bx08', 'kind': 'knife', 'key': 'bx08',
    'price': 8, 'roles': ['all'], 'level': 2, 'legacyPrice': 65
  },
  {
    'id': 'grenade:gx03', 'kind': 'grenade', 'key': 'gx03',
    'price': 5, 'roles': ['all'], 'level': 1, 'legacyPrice': 90, 'consumable': true
  },
  {
    'id': 'special:qx03', 'kind': 'special', 'key': 'qx03',
    'price': 10, 'roles': ['recon', 'medic', 'engineer'], 'level': 1, 'legacyPrice': 125, 'consumable': true
  },
  {
    'id': 'knife:bx06', 'kind': 'knife', 'key': 'bx06',
    'price': 0, 'roles': ['all'], 'level': 1, 'legacyPrice': 65
  },
  {
    'id': 'knife:bx09', 'kind': 'knife', 'key': 'bx09',
    'price': 8, 'roles': ['all'], 'level': 2, 'legacyPrice': 65
  },
  {
    'id': 'grenade:gx04', 'kind': 'grenade', 'key': 'gx04',
    'price': 5, 'roles': ['all'], 'level': 1, 'legacyPrice': 90, 'consumable': true
  },
  {
    'id': 'special:qx02', 'kind': 'special', 'key': 'qx02',
    'price': 10, 'roles': ['engineer'], 'level': 1, 'consumable': true
  },
  {
    'id': 'knife:bx05', 'kind': 'knife', 'key': 'bx05',
    'price': 8, 'roles': ['all'], 'level': 2, 'legacyPrice': 65
  },
  {
    'id': 'knife:bx07', 'kind': 'knife', 'key': 'bx07',
    'price': 8, 'roles': ['all'], 'level': 2, 'legacyPrice': 65
  },
  {
    'id': 'helmet:standard', 'kind': 'helmet', 'key': 'standard',
    'price': 12, 'roles': ['all'], 'level': 2, 'legacyPrice': 0
  },
  {
    'id': 'helmet:light', 'kind': 'helmet', 'key': 'light',
    'price': 10, 'roles': ['all'], 'level': 1, 'legacyPrice': 85
  },
  {
    'id': 'helmet:heavy', 'kind': 'helmet', 'key': 'heavy',
    'price': 32, 'roles': ['all'], 'level': 4, 'legacyPrice': 180
  },
  {
    'id': 'vest:standard', 'kind': 'vest', 'key': 'standard',
    'price': 12, 'roles': ['all'], 'level': 2, 'legacyPrice': 0
  },
  {
    'id': 'vest:light', 'kind': 'vest', 'key': 'light',
    'price': 10, 'roles': ['all'], 'level': 1, 'legacyPrice': 85
  },
  {
    'id': 'vest:heavy', 'kind': 'vest', 'key': 'heavy',
    'price': 32, 'roles': ['all'], 'level': 4, 'legacyPrice': 180
  }
]);

const shopExtraSpecialProducts = Object.freeze([
  {
    'id': 'special:lx60', 'kind': 'special', 'key': 'lx60',
    'price': 8, 'roles': ['assault', 'support'], 'level': 3, 'legacyPrice': 0, 'consumable': true
  },
  {
    'id': 'special:lx80', 'kind': 'special', 'key': 'lx80',
    'price': 20, 'roles': ['engineer', 'support'], 'level': 3, 'legacyPrice': 0, 'consumable': true
  }
]);
