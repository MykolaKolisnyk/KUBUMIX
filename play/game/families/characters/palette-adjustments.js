// Корекція палітри персонажів: збережено порядок застосування кольорів.
'use strict';

const paletteFieldTools = rigPalette;
rigPalette = function (n, team, zombie) {
  let c = paletteFieldTools(n, team, zombie);
  if (!zombie && team != null) {
    c.cloth = rigMix(c.cloth, teams[team].col, 0.62);
    c.vest = rigMix(c.vest, [0.25, 0.3, 0.33], 0.33);
    c.skin = rigMix(c.skin, [0.98, 0.79, 0.49], 0.21);
  }
  return c;
};

const rigBase = rigPalette;
rigPalette = function (n, team, zombie) {
  let p = rigBase(n, team, zombie);
  if (!zombie) {
    p.hair = rigMix(p.hair, [0.27, 0.16, 0.085], 0.32);
    p.skin = rigMix(p.skin, [0.98, 0.8, 0.52], 0.13);
    p.dark = rigMix(p.dark, [0.14, 0.17, 0.19], 0.35);
    if (team != null) {
      p.cloth = rigMix(p.cloth, teams[team].col, 0.16);
      p.vest = rigMix(p.vest, [0.26, 0.3, 0.32], 0.15);
    }
  }
  return p;
};
