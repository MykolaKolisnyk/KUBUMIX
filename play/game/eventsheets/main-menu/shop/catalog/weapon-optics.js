// Каталог прицілів: сумісність із конкретною зброєю, ціни й рівні.

'use strict';

const shopOpticProducts = Object.freeze([
  {
    'id': 'optic:primary:kx12:iron', 'kind': 'optic', 'key': 'iron',
    'price': 0, 'roles': ['assault'], 'weapon': 'primary:kx12', 'level': 1
  },
  {
    'id': 'optic:primary:kx12:dot', 'kind': 'optic', 'key': 'dot',
    'price': 8, 'roles': ['assault'], 'weapon': 'primary:kx12', 'level': 2, 'legacyPrice': 65
  },
  {
    'id': 'optic:primary:kx12:holo', 'kind': 'optic', 'key': 'holo',
    'price': 12, 'roles': ['assault'], 'weapon': 'primary:kx12', 'level': 3, 'legacyPrice': 85
  },
  {
    'id': 'optic:primary:kx12:scope2', 'kind': 'optic', 'key': 'scope2',
    'price': 18, 'roles': ['assault'], 'weapon': 'primary:kx12', 'level': 3, 'legacyPrice': 110
  },
  {
    'id': 'optic:primary:kx07:iron', 'kind': 'optic', 'key': 'iron',
    'price': 0, 'roles': ['assault'], 'weapon': 'primary:kx07', 'level': 1
  },
  {
    'id': 'optic:primary:kx07:dot', 'kind': 'optic', 'key': 'dot',
    'price': 8, 'roles': ['assault'], 'weapon': 'primary:kx07', 'level': 2, 'legacyPrice': 65
  },
  {
    'id': 'optic:primary:kx07:holo', 'kind': 'optic', 'key': 'holo',
    'price': 12, 'roles': ['assault'], 'weapon': 'primary:kx07', 'level': 3, 'legacyPrice': 85
  },
  {
    'id': 'optic:primary:kx07:scope2', 'kind': 'optic', 'key': 'scope2',
    'price': 18, 'roles': ['assault'], 'weapon': 'primary:kx07', 'level': 3, 'legacyPrice': 110
  },
  {
    'id': 'optic:primary:kx18:iron', 'kind': 'optic', 'key': 'iron',
    'price': 0, 'roles': ['assault'], 'weapon': 'primary:kx18', 'level': 1
  },
  {
    'id': 'optic:primary:kx18:dot', 'kind': 'optic', 'key': 'dot',
    'price': 8, 'roles': ['assault'], 'weapon': 'primary:kx18', 'level': 2, 'legacyPrice': 65
  },
  {
    'id': 'optic:primary:kx18:holo', 'kind': 'optic', 'key': 'holo',
    'price': 12, 'roles': ['assault'], 'weapon': 'primary:kx18', 'level': 3, 'legacyPrice': 85
  },
  {
    'id': 'optic:primary:kx18:scope2', 'kind': 'optic', 'key': 'scope2',
    'price': 18, 'roles': ['assault'], 'weapon': 'primary:kx18', 'level': 3, 'legacyPrice': 110
  },
  {
    'id': 'optic:primary:kx24:iron', 'kind': 'optic', 'key': 'iron',
    'price': 0, 'roles': ['assault'], 'weapon': 'primary:kx24', 'level': 1
  },
  {
    'id': 'optic:primary:kx24:dot', 'kind': 'optic', 'key': 'dot',
    'price': 8, 'roles': ['assault'], 'weapon': 'primary:kx24', 'level': 2, 'legacyPrice': 65
  },
  {
    'id': 'optic:primary:kx24:holo', 'kind': 'optic', 'key': 'holo',
    'price': 12, 'roles': ['assault'], 'weapon': 'primary:kx24', 'level': 3, 'legacyPrice': 85
  },
  {
    'id': 'optic:primary:kx24:scope2', 'kind': 'optic', 'key': 'scope2',
    'price': 18, 'roles': ['assault'], 'weapon': 'primary:kx24', 'level': 3, 'legacyPrice': 110
  },
  {
    'id': 'optic:primary:kx31:iron', 'kind': 'optic', 'key': 'iron',
    'price': 0, 'roles': ['assault'], 'weapon': 'primary:kx31', 'level': 1
  },
  {
    'id': 'optic:primary:kx31:dot', 'kind': 'optic', 'key': 'dot',
    'price': 8, 'roles': ['assault'], 'weapon': 'primary:kx31', 'level': 2, 'legacyPrice': 65
  },
  {
    'id': 'optic:primary:kx31:holo', 'kind': 'optic', 'key': 'holo',
    'price': 12, 'roles': ['assault'], 'weapon': 'primary:kx31', 'level': 3, 'legacyPrice': 85
  },
  {
    'id': 'optic:primary:kx31:scope2', 'kind': 'optic', 'key': 'scope2',
    'price': 18, 'roles': ['assault'], 'weapon': 'primary:kx31', 'level': 3, 'legacyPrice': 110
  },
  {
    'id': 'optic:primary:kx42:iron', 'kind': 'optic', 'key': 'iron',
    'price': 0, 'roles': ['assault'], 'weapon': 'primary:kx42', 'level': 1
  },
  {
    'id': 'optic:primary:kx42:dot', 'kind': 'optic', 'key': 'dot',
    'price': 8, 'roles': ['assault'], 'weapon': 'primary:kx42', 'level': 2, 'legacyPrice': 65
  },
  {
    'id': 'optic:primary:kx42:holo', 'kind': 'optic', 'key': 'holo',
    'price': 12, 'roles': ['assault'], 'weapon': 'primary:kx42', 'level': 3, 'legacyPrice': 85
  },
  {
    'id': 'optic:primary:kx42:scope2', 'kind': 'optic', 'key': 'scope2',
    'price': 18, 'roles': ['assault'], 'weapon': 'primary:kx42', 'level': 3, 'legacyPrice': 110
  },
  {
    'id': 'optic:primary:kx50:iron', 'kind': 'optic', 'key': 'iron',
    'price': 0, 'roles': ['assault'], 'weapon': 'primary:kx50', 'level': 1
  },
  {
    'id': 'optic:primary:kx50:dot', 'kind': 'optic', 'key': 'dot',
    'price': 8, 'roles': ['assault'], 'weapon': 'primary:kx50', 'level': 2, 'legacyPrice': 65
  },
  {
    'id': 'optic:primary:kx50:holo', 'kind': 'optic', 'key': 'holo',
    'price': 12, 'roles': ['assault'], 'weapon': 'primary:kx50', 'level': 3, 'legacyPrice': 85
  },
  {
    'id': 'optic:primary:kx50:scope2', 'kind': 'optic', 'key': 'scope2',
    'price': 18, 'roles': ['assault'], 'weapon': 'primary:kx50', 'level': 3, 'legacyPrice': 110
  },
  {
    'id': 'optic:primary:kx66:iron', 'kind': 'optic', 'key': 'iron',
    'price': 0, 'roles': ['assault'], 'weapon': 'primary:kx66', 'level': 1
  },
  {
    'id': 'optic:primary:kx66:dot', 'kind': 'optic', 'key': 'dot',
    'price': 8, 'roles': ['assault'], 'weapon': 'primary:kx66', 'level': 2, 'legacyPrice': 65
  },
  {
    'id': 'optic:primary:kx66:holo', 'kind': 'optic', 'key': 'holo',
    'price': 12, 'roles': ['assault'], 'weapon': 'primary:kx66', 'level': 3, 'legacyPrice': 85
  },
  {
    'id': 'optic:primary:kx66:scope2', 'kind': 'optic', 'key': 'scope2',
    'price': 18, 'roles': ['assault'], 'weapon': 'primary:kx66', 'level': 3, 'legacyPrice': 110
  },
  {
    'id': 'optic:primary:vx10:scope4', 'kind': 'optic', 'key': 'scope4',
    'price': 0, 'roles': ['recon'], 'weapon': 'primary:vx10', 'level': 1
  },
  {
    'id': 'optic:primary:vx10:scope6', 'kind': 'optic', 'key': 'scope6',
    'price': 24, 'roles': ['recon'], 'weapon': 'primary:vx10', 'level': 4, 'legacyPrice': 135
  },
  {
    'id': 'optic:primary:vx24:scope4', 'kind': 'optic', 'key': 'scope4',
    'price': 0, 'roles': ['recon'], 'weapon': 'primary:vx24', 'level': 1
  },
  {
    'id': 'optic:primary:vx24:scope6', 'kind': 'optic', 'key': 'scope6',
    'price': 24, 'roles': ['recon'], 'weapon': 'primary:vx24', 'level': 4, 'legacyPrice': 135
  },
  {
    'id': 'optic:primary:vx90:scope4', 'kind': 'optic', 'key': 'scope4',
    'price': 0, 'roles': ['recon'], 'weapon': 'primary:vx90', 'level': 1
  },
  {
    'id': 'optic:primary:vx90:scope6', 'kind': 'optic', 'key': 'scope6',
    'price': 24, 'roles': ['recon'], 'weapon': 'primary:vx90', 'level': 4, 'legacyPrice': 135
  },
  {
    'id': 'optic:primary:vx42:scope4', 'kind': 'optic', 'key': 'scope4',
    'price': 0, 'roles': ['recon'], 'weapon': 'primary:vx42', 'level': 1
  },
  {
    'id': 'optic:primary:vx42:scope6', 'kind': 'optic', 'key': 'scope6',
    'price': 24, 'roles': ['recon'], 'weapon': 'primary:vx42', 'level': 4, 'legacyPrice': 135
  },
  {
    'id': 'optic:primary:vx19:scope4', 'kind': 'optic', 'key': 'scope4',
    'price': 0, 'roles': ['recon'], 'weapon': 'primary:vx19', 'level': 1
  },
  {
    'id': 'optic:primary:vx19:scope6', 'kind': 'optic', 'key': 'scope6',
    'price': 24, 'roles': ['recon'], 'weapon': 'primary:vx19', 'level': 4, 'legacyPrice': 135
  },
  {
    'id': 'optic:primary:vx55:scope4', 'kind': 'optic', 'key': 'scope4',
    'price': 0, 'roles': ['recon'], 'weapon': 'primary:vx55', 'level': 1
  },
  {
    'id': 'optic:primary:vx55:scope6', 'kind': 'optic', 'key': 'scope6',
    'price': 24, 'roles': ['recon'], 'weapon': 'primary:vx55', 'level': 4, 'legacyPrice': 135
  },
  {
    'id': 'optic:primary:vx62:scope4', 'kind': 'optic', 'key': 'scope4',
    'price': 0, 'roles': ['recon'], 'weapon': 'primary:vx62', 'level': 1
  },
  {
    'id': 'optic:primary:vx62:scope6', 'kind': 'optic', 'key': 'scope6',
    'price': 24, 'roles': ['recon'], 'weapon': 'primary:vx62', 'level': 4, 'legacyPrice': 135
  },
  {
    'id': 'optic:primary:mx09:iron', 'kind': 'optic', 'key': 'iron',
    'price': 0, 'roles': ['medic'], 'weapon': 'primary:mx09', 'level': 1
  },
  {
    'id': 'optic:primary:mx09:dot', 'kind': 'optic', 'key': 'dot',
    'price': 8, 'roles': ['medic'], 'weapon': 'primary:mx09', 'level': 2, 'legacyPrice': 65
  },
  {
    'id': 'optic:primary:mx09:holo', 'kind': 'optic', 'key': 'holo',
    'price': 12, 'roles': ['medic'], 'weapon': 'primary:mx09', 'level': 3, 'legacyPrice': 85
  },
  {
    'id': 'optic:primary:mx13:iron', 'kind': 'optic', 'key': 'iron',
    'price': 0, 'roles': ['medic'], 'weapon': 'primary:mx13', 'level': 1
  },
  {
    'id': 'optic:primary:mx13:dot', 'kind': 'optic', 'key': 'dot',
    'price': 8, 'roles': ['medic'], 'weapon': 'primary:mx13', 'level': 2, 'legacyPrice': 65
  },
  {
    'id': 'optic:primary:mx13:holo', 'kind': 'optic', 'key': 'holo',
    'price': 12, 'roles': ['medic'], 'weapon': 'primary:mx13', 'level': 3, 'legacyPrice': 85
  },
  {
    'id': 'optic:primary:mx21:iron', 'kind': 'optic', 'key': 'iron',
    'price': 0, 'roles': ['medic'], 'weapon': 'primary:mx21', 'level': 1
  },
  {
    'id': 'optic:primary:mx21:dot', 'kind': 'optic', 'key': 'dot',
    'price': 8, 'roles': ['medic'], 'weapon': 'primary:mx21', 'level': 2, 'legacyPrice': 65
  },
  {
    'id': 'optic:primary:mx21:holo', 'kind': 'optic', 'key': 'holo',
    'price': 12, 'roles': ['medic'], 'weapon': 'primary:mx21', 'level': 3, 'legacyPrice': 85
  },
  {
    'id': 'optic:primary:mx05:iron', 'kind': 'optic', 'key': 'iron',
    'price': 0, 'roles': ['medic'], 'weapon': 'primary:mx05', 'level': 1
  },
  {
    'id': 'optic:primary:mx05:dot', 'kind': 'optic', 'key': 'dot',
    'price': 8, 'roles': ['medic'], 'weapon': 'primary:mx05', 'level': 2, 'legacyPrice': 65
  },
  {
    'id': 'optic:primary:mx05:holo', 'kind': 'optic', 'key': 'holo',
    'price': 12, 'roles': ['medic'], 'weapon': 'primary:mx05', 'level': 3, 'legacyPrice': 85
  },
  {
    'id': 'optic:primary:mx30:iron', 'kind': 'optic', 'key': 'iron',
    'price': 0, 'roles': ['medic'], 'weapon': 'primary:mx30', 'level': 1
  },
  {
    'id': 'optic:primary:mx30:dot', 'kind': 'optic', 'key': 'dot',
    'price': 8, 'roles': ['medic'], 'weapon': 'primary:mx30', 'level': 2, 'legacyPrice': 65
  },
  {
    'id': 'optic:primary:mx30:holo', 'kind': 'optic', 'key': 'holo',
    'price': 12, 'roles': ['medic'], 'weapon': 'primary:mx30', 'level': 3, 'legacyPrice': 85
  },
  {
    'id': 'optic:primary:mx38:iron', 'kind': 'optic', 'key': 'iron',
    'price': 0, 'roles': ['medic'], 'weapon': 'primary:mx38', 'level': 1
  },
  {
    'id': 'optic:primary:mx38:dot', 'kind': 'optic', 'key': 'dot',
    'price': 8, 'roles': ['medic'], 'weapon': 'primary:mx38', 'level': 2, 'legacyPrice': 65
  },
  {
    'id': 'optic:primary:mx38:holo', 'kind': 'optic', 'key': 'holo',
    'price': 12, 'roles': ['medic'], 'weapon': 'primary:mx38', 'level': 3, 'legacyPrice': 85
  },
  {
    'id': 'optic:primary:mx47:iron', 'kind': 'optic', 'key': 'iron',
    'price': 0, 'roles': ['medic'], 'weapon': 'primary:mx47', 'level': 1
  },
  {
    'id': 'optic:primary:mx47:dot', 'kind': 'optic', 'key': 'dot',
    'price': 8, 'roles': ['medic'], 'weapon': 'primary:mx47', 'level': 2, 'legacyPrice': 65
  },
  {
    'id': 'optic:primary:mx47:holo', 'kind': 'optic', 'key': 'holo',
    'price': 12, 'roles': ['medic'], 'weapon': 'primary:mx47', 'level': 3, 'legacyPrice': 85
  },
  {
    'id': 'optic:primary:ex11:iron', 'kind': 'optic', 'key': 'iron',
    'price': 0, 'roles': ['engineer'], 'weapon': 'primary:ex11', 'level': 1
  },
  {
    'id': 'optic:primary:ex11:dot', 'kind': 'optic', 'key': 'dot',
    'price': 8, 'roles': ['engineer'], 'weapon': 'primary:ex11', 'level': 2, 'legacyPrice': 65
  },
  {
    'id': 'optic:primary:ex11:holo', 'kind': 'optic', 'key': 'holo',
    'price': 12, 'roles': ['engineer'], 'weapon': 'primary:ex11', 'level': 3, 'legacyPrice': 85
  },
  {
    'id': 'optic:primary:ex16:iron', 'kind': 'optic', 'key': 'iron',
    'price': 0, 'roles': ['engineer'], 'weapon': 'primary:ex16', 'level': 1
  },
  {
    'id': 'optic:primary:ex16:dot', 'kind': 'optic', 'key': 'dot',
    'price': 8, 'roles': ['engineer'], 'weapon': 'primary:ex16', 'level': 2, 'legacyPrice': 65
  },
  {
    'id': 'optic:primary:ex16:holo', 'kind': 'optic', 'key': 'holo',
    'price': 12, 'roles': ['engineer'], 'weapon': 'primary:ex16', 'level': 3, 'legacyPrice': 85
  },
  {
    'id': 'optic:primary:ex08:iron', 'kind': 'optic', 'key': 'iron',
    'price': 0, 'roles': ['engineer'], 'weapon': 'primary:ex08', 'level': 1
  },
  {
    'id': 'optic:primary:ex08:dot', 'kind': 'optic', 'key': 'dot',
    'price': 8, 'roles': ['engineer'], 'weapon': 'primary:ex08', 'level': 2, 'legacyPrice': 65
  },
  {
    'id': 'optic:primary:ex08:holo', 'kind': 'optic', 'key': 'holo',
    'price': 12, 'roles': ['engineer'], 'weapon': 'primary:ex08', 'level': 3, 'legacyPrice': 85
  },
  {
    'id': 'optic:primary:ex24:iron', 'kind': 'optic', 'key': 'iron',
    'price': 0, 'roles': ['engineer'], 'weapon': 'primary:ex24', 'level': 1
  },
  {
    'id': 'optic:primary:ex24:dot', 'kind': 'optic', 'key': 'dot',
    'price': 8, 'roles': ['engineer'], 'weapon': 'primary:ex24', 'level': 2, 'legacyPrice': 65
  },
  {
    'id': 'optic:primary:ex24:holo', 'kind': 'optic', 'key': 'holo',
    'price': 12, 'roles': ['engineer'], 'weapon': 'primary:ex24', 'level': 3, 'legacyPrice': 85
  },
  {
    'id': 'optic:primary:ex32:iron', 'kind': 'optic', 'key': 'iron',
    'price': 0, 'roles': ['engineer'], 'weapon': 'primary:ex32', 'level': 1
  },
  {
    'id': 'optic:primary:ex32:dot', 'kind': 'optic', 'key': 'dot',
    'price': 8, 'roles': ['engineer'], 'weapon': 'primary:ex32', 'level': 2, 'legacyPrice': 65
  },
  {
    'id': 'optic:primary:ex32:holo', 'kind': 'optic', 'key': 'holo',
    'price': 12, 'roles': ['engineer'], 'weapon': 'primary:ex32', 'level': 3, 'legacyPrice': 85
  },
  {
    'id': 'optic:primary:ex44:iron', 'kind': 'optic', 'key': 'iron',
    'price': 0, 'roles': ['engineer'], 'weapon': 'primary:ex44', 'level': 1
  },
  {
    'id': 'optic:primary:ex44:dot', 'kind': 'optic', 'key': 'dot',
    'price': 8, 'roles': ['engineer'], 'weapon': 'primary:ex44', 'level': 2, 'legacyPrice': 65
  },
  {
    'id': 'optic:primary:ex44:holo', 'kind': 'optic', 'key': 'holo',
    'price': 12, 'roles': ['engineer'], 'weapon': 'primary:ex44', 'level': 3, 'legacyPrice': 85
  },
  {
    'id': 'optic:primary:ex60:iron', 'kind': 'optic', 'key': 'iron',
    'price': 0, 'roles': ['engineer'], 'weapon': 'primary:ex60', 'level': 1
  },
  {
    'id': 'optic:primary:ex60:dot', 'kind': 'optic', 'key': 'dot',
    'price': 8, 'roles': ['engineer'], 'weapon': 'primary:ex60', 'level': 2, 'legacyPrice': 65
  },
  {
    'id': 'optic:primary:ex60:holo', 'kind': 'optic', 'key': 'holo',
    'price': 12, 'roles': ['engineer'], 'weapon': 'primary:ex60', 'level': 3, 'legacyPrice': 85
  },
  {
    'id': 'optic:primary:hx36:iron', 'kind': 'optic', 'key': 'iron',
    'price': 0, 'roles': ['support'], 'weapon': 'primary:hx36', 'level': 1
  },
  {
    'id': 'optic:primary:hx36:dot', 'kind': 'optic', 'key': 'dot',
    'price': 8, 'roles': ['support'], 'weapon': 'primary:hx36', 'level': 2, 'legacyPrice': 65
  },
  {
    'id': 'optic:primary:hx36:holo', 'kind': 'optic', 'key': 'holo',
    'price': 12, 'roles': ['support'], 'weapon': 'primary:hx36', 'level': 3, 'legacyPrice': 85
  },
  {
    'id': 'optic:primary:hx36:scope2', 'kind': 'optic', 'key': 'scope2',
    'price': 18, 'roles': ['support'], 'weapon': 'primary:hx36', 'level': 3, 'legacyPrice': 110
  },
  {
    'id': 'optic:primary:hx44:iron', 'kind': 'optic', 'key': 'iron',
    'price': 0, 'roles': ['support'], 'weapon': 'primary:hx44', 'level': 1
  },
  {
    'id': 'optic:primary:hx44:dot', 'kind': 'optic', 'key': 'dot',
    'price': 8, 'roles': ['support'], 'weapon': 'primary:hx44', 'level': 2, 'legacyPrice': 65
  },
  {
    'id': 'optic:primary:hx44:holo', 'kind': 'optic', 'key': 'holo',
    'price': 12, 'roles': ['support'], 'weapon': 'primary:hx44', 'level': 3, 'legacyPrice': 85
  },
  {
    'id': 'optic:primary:hx44:scope2', 'kind': 'optic', 'key': 'scope2',
    'price': 18, 'roles': ['support'], 'weapon': 'primary:hx44', 'level': 3, 'legacyPrice': 110
  },
  {
    'id': 'optic:primary:hx25:iron', 'kind': 'optic', 'key': 'iron',
    'price': 0, 'roles': ['support'], 'weapon': 'primary:hx25', 'level': 1
  },
  {
    'id': 'optic:primary:hx25:dot', 'kind': 'optic', 'key': 'dot',
    'price': 8, 'roles': ['support'], 'weapon': 'primary:hx25', 'level': 2, 'legacyPrice': 65
  },
  {
    'id': 'optic:primary:hx25:holo', 'kind': 'optic', 'key': 'holo',
    'price': 12, 'roles': ['support'], 'weapon': 'primary:hx25', 'level': 3, 'legacyPrice': 85
  },
  {
    'id': 'optic:primary:hx25:scope2', 'kind': 'optic', 'key': 'scope2',
    'price': 18, 'roles': ['support'], 'weapon': 'primary:hx25', 'level': 3, 'legacyPrice': 110
  },
  {
    'id': 'optic:primary:hx52:iron', 'kind': 'optic', 'key': 'iron',
    'price': 0, 'roles': ['support'], 'weapon': 'primary:hx52', 'level': 1
  },
  {
    'id': 'optic:primary:hx52:dot', 'kind': 'optic', 'key': 'dot',
    'price': 8, 'roles': ['support'], 'weapon': 'primary:hx52', 'level': 2, 'legacyPrice': 65
  },
  {
    'id': 'optic:primary:hx52:holo', 'kind': 'optic', 'key': 'holo',
    'price': 12, 'roles': ['support'], 'weapon': 'primary:hx52', 'level': 3, 'legacyPrice': 85
  },
  {
    'id': 'optic:primary:hx52:scope2', 'kind': 'optic', 'key': 'scope2',
    'price': 18, 'roles': ['support'], 'weapon': 'primary:hx52', 'level': 3, 'legacyPrice': 110
  },
  {
    'id': 'optic:primary:hx64:iron', 'kind': 'optic', 'key': 'iron',
    'price': 0, 'roles': ['support'], 'weapon': 'primary:hx64', 'level': 1
  },
  {
    'id': 'optic:primary:hx64:dot', 'kind': 'optic', 'key': 'dot',
    'price': 8, 'roles': ['support'], 'weapon': 'primary:hx64', 'level': 2, 'legacyPrice': 65
  },
  {
    'id': 'optic:primary:hx64:holo', 'kind': 'optic', 'key': 'holo',
    'price': 12, 'roles': ['support'], 'weapon': 'primary:hx64', 'level': 3, 'legacyPrice': 85
  },
  {
    'id': 'optic:primary:hx64:scope2', 'kind': 'optic', 'key': 'scope2',
    'price': 18, 'roles': ['support'], 'weapon': 'primary:hx64', 'level': 3, 'legacyPrice': 110
  },
  {
    'id': 'optic:primary:hx80:iron', 'kind': 'optic', 'key': 'iron',
    'price': 0, 'roles': ['support'], 'weapon': 'primary:hx80', 'level': 1
  },
  {
    'id': 'optic:primary:hx80:dot', 'kind': 'optic', 'key': 'dot',
    'price': 8, 'roles': ['support'], 'weapon': 'primary:hx80', 'level': 2, 'legacyPrice': 65
  },
  {
    'id': 'optic:primary:hx80:holo', 'kind': 'optic', 'key': 'holo',
    'price': 12, 'roles': ['support'], 'weapon': 'primary:hx80', 'level': 3, 'legacyPrice': 85
  },
  {
    'id': 'optic:primary:hx80:scope2', 'kind': 'optic', 'key': 'scope2',
    'price': 18, 'roles': ['support'], 'weapon': 'primary:hx80', 'level': 3, 'legacyPrice': 110
  },
  {
    'id': 'optic:side:px05:iron', 'kind': 'optic', 'key': 'iron',
    'price': 0, 'roles': ['all'], 'weapon': 'side:px05', 'level': 1
  },
  {
    'id': 'optic:side:px05:dot', 'kind': 'optic', 'key': 'dot',
    'price': 8, 'roles': ['all'], 'weapon': 'side:px05', 'level': 2, 'legacyPrice': 65
  },
  {
    'id': 'optic:side:px01:iron', 'kind': 'optic', 'key': 'iron',
    'price': 0, 'roles': ['all'], 'weapon': 'side:px01', 'level': 1
  },
  {
    'id': 'optic:side:px01:dot', 'kind': 'optic', 'key': 'dot',
    'price': 8, 'roles': ['all'], 'weapon': 'side:px01', 'level': 2, 'legacyPrice': 65
  },
  {
    'id': 'optic:side:px02:iron', 'kind': 'optic', 'key': 'iron',
    'price': 0, 'roles': ['all'], 'weapon': 'side:px02', 'level': 1
  },
  {
    'id': 'optic:side:px02:dot', 'kind': 'optic', 'key': 'dot',
    'price': 8, 'roles': ['all'], 'weapon': 'side:px02', 'level': 2, 'legacyPrice': 65
  },
  {
    'id': 'optic:side:px03:iron', 'kind': 'optic', 'key': 'iron',
    'price': 0, 'roles': ['all'], 'weapon': 'side:px03', 'level': 1
  },
  {
    'id': 'optic:side:px03:dot', 'kind': 'optic', 'key': 'dot',
    'price': 8, 'roles': ['all'], 'weapon': 'side:px03', 'level': 2, 'legacyPrice': 65
  },
  {
    'id': 'optic:side:px04:iron', 'kind': 'optic', 'key': 'iron',
    'price': 0, 'roles': ['all'], 'weapon': 'side:px04', 'level': 1
  },
  {
    'id': 'optic:side:px04:dot', 'kind': 'optic', 'key': 'dot',
    'price': 8, 'roles': ['all'], 'weapon': 'side:px04', 'level': 2, 'legacyPrice': 65
  },
  {
    'id': 'optic:side:px06:iron', 'kind': 'optic', 'key': 'iron',
    'price': 0, 'roles': ['all'], 'weapon': 'side:px06', 'level': 1
  },
  {
    'id': 'optic:side:px06:dot', 'kind': 'optic', 'key': 'dot',
    'price': 8, 'roles': ['all'], 'weapon': 'side:px06', 'level': 2, 'legacyPrice': 65
  },
  {
    'id': 'optic:side:px07:iron', 'kind': 'optic', 'key': 'iron',
    'price': 0, 'roles': ['all'], 'weapon': 'side:px07', 'level': 1
  },
  {
    'id': 'optic:side:px07:dot', 'kind': 'optic', 'key': 'dot',
    'price': 8, 'roles': ['all'], 'weapon': 'side:px07', 'level': 2, 'legacyPrice': 65
  }
]);
