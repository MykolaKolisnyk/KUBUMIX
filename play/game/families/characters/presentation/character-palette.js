// Корекція палітри тканини, темних деталей та бронежилета персонажа.

'use strict';

const pal = rigPalette;
rigPalette = function (n, team, zombie) {
  let p = pal(n, team, zombie);
  if (!zombie) {
    p.cloth = rigMix(p.cloth, p.team, 0.24);
    p.dark = [0.07, 0.085, 0.11];
    p.vest = rigMix(p.vest, [0.115, 0.14, 0.18], 0.4);
  }
  return p;
};
