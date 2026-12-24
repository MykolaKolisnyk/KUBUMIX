// Лише порядок моделей у каталозі та доступ до їхніх окремих сценаріїв.
'use strict';
const primaryCatalog = buildWeaponCatalog(["vx91","kx31","kx42","vx42","vx19","mx05","mx30","ex24","ex32","hx25","hx52","vx10","kx12","mx09","ex11","hx36","kx24","mx13","vx24","ex16","hx44","vx90","kx07","ex08","kx18","mx21","kx50","vx55","mx38","ex44","hx64","kx77","kx66","vx62","mx47","ex60","hx80"], 'catalog');
const classes = buildWeaponCatalog(["kx12","mx09","ex11","vx10","hx36","kx24","mx13","vx24","ex16","hx44","vx90","kx07","ex08","kx18","mx21","kx31","kx42","vx42","vx19","mx05","mx30","ex24","ex32","hx25","hx52","kx50","vx91","vx55","mx38","ex44","hx64"], 'stats');
function primaryName(id) { return primaryCatalog[id]?.[0] || primaryCatalog.vx10[0]; }
