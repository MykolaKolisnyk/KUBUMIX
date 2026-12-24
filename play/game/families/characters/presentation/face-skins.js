// Палітри облич та вибір готових груп деталей з GLB.

'use strict';

function rigEmitOffset(base, A, emit, x, y, z, w, h, d, c, shape) {
  return emit(vadd(base, vadd(vmul(A[0], x), vadd(vmul(A[1], y), vmul(A[2], z)))), A, [w, h, d], c, shape);
}
const headAssetGroups = new Map();
const headColors = [
  { hair: [0.055, 0.052, 0.052], iris: [0.23, 0.37, 0.4] },
  { hair: [0.048, 0.048, 0.052], iris: [0.37, 0.42, 0.22] },
  { hair: [0.065, 0.06, 0.055], iris: [0.23, 0.4, 0.51] },
  { hair: [0.05, 0.047, 0.046], iris: [0.37, 0.28, 0.18] },
  { hair: [0.041, 0.042, 0.046], iris: [0.2, 0.25, 0.16] },
  { hair: [0.4, 0.27, 0.14], iris: [0.23, 0.49, 0.65] },
  { hair: [0.042, 0.029, 0.023], iris: [0.42, 0.25, 0.13] },
  { hair: [0.16, 0.1, 0.065], iris: [0.38, 0.44, 0.24] },
  { hair: [0.25, 0.25, 0.24], iris: [0.26, 0.42, 0.51] },
  { hair: [0.45, 0.25, 0.13], iris: [0.34, 0.46, 0.28] },
  { hair: [0.1, 0.065, 0.038], iris: [0.38, 0.26, 0.14] },
  { hair: [0.075, 0.075, 0.083], iris: [0.29, 0.21, 0.15] },
  { hair: [0.19, 0.12, 0.08], iris: [0.36, 0.49, 0.24] },
  { hair: [0.08, 0.055, 0.03], iris: [0.47, 0.31, 0.17] },
  { hair: [0.61, 0.49, 0.32], iris: [0.22, 0.39, 0.55] },
  { hair: [0.045, 0.041, 0.037], iris: [0.3, 0.35, 0.3] },
  { hair: [0.32, 0.18, 0.1], iris: [0.23, 0.4, 0.45] },
  { hair: [0.14, 0.095, 0.061], iris: [0.35, 0.22, 0.13] }, // Командир: коротка темно-каштанова стрижка, карі очі.
  // Палітри п’яти жіночих моделей; геометрія з GLB.
  {"hair":[0.095,0.062,0.038],"iris":[0.25,0.37,0.29]},
  {"hair":[0.045,0.032,0.024],"iris":[0.35,0.29,0.19]},
  {"hair":[0.35,0.22,0.12],"iris":[0.28,0.42,0.52]},
  {"hair":[0.28,0.11,0.065],"iris":[0.38,0.43,0.24]},
  {"hair":[0.045,0.038,0.032],"iris":[0.37,0.25,0.16]}
];
function headGeometry() {
  return [];
}
function paintHead(F, P, role, detail = true) {
  if (!P.zombie) {
    if (P.skinVariant >= 32 && P.skinVariant <= 36) role = 18 + P.skinVariant - 32;
    else if (P.skinVariant === 9) role = 5;
    else if (P.skinVariant === 10) role = 6;
    else if (P.skinVariant >= 11 && P.skinVariant <= 21) role = P.skinVariant - 4;
    else if (P.skinVariant >= 22 && P.skinVariant <= 31) role = 7 + (P.skinVariant - 22);
  }
  const s = P.zombie ? P.skin : rigMix(P.skin, [0.98, 0.75, 0.52], 0.18),
    h = headColors[role] || headColors[0],
    hair = h.hair,
    palette = {
      skin: s,
      skinLight: rigColor(s, 1.13),
      skinMid: rigColor(s, 0.94),
      skinGold: rigMix(s, [0.99, 0.78, 0.47], 0.19),
      skinSoft: rigColor(s, 0.87),
      skinShade: rigColor(s, 0.78),
      skinWarm: rigMix(s, [0.77, 0.42, 0.29], 0.29),
      hair,
      hairShade: rigColor(hair, 0.8),
      hairLight: rigColor(hair, 1.92),
      brow: rigColor(hair, 0.72),
      white: [0.97, 0.96, 0.9],
      eyeShade: [0.63, 0.67, 0.68],
      iris: h.iris,
      pupil: [0.031, 0.029, 0.026],
      glint: [0.92, 0.93, 0.9],
      nose: rigColor(s, 0.9),
      noseShade: rigColor(s, 0.78),
      beard: rigMix(hair, s, 0.12),
      stubble: rigMix(hair, s, 0.64),
      beardLight: rigMix(hair, s, 0.25),
      stubbleLight: rigMix(hair, s, 0.77),
      lip: rigMix([0.22, 0.105, 0.077], s, 0.1),
      zombieDark: [0.095, 0.026, 0.022],
      zombieEye: [1, 0.025, 0.012],
      zombieGlow: [1, 0.31, 0.15],
      zombieMouth: [0.09, 0.13, 0.075]
    };
  if (!P.zombie && P.skinVariant >= 32 && P.skinVariant <= 36) {
    palette.hairLight = rigColor(hair, 1.48);
    palette.lip = rigMix([0.27, 0.125, 0.112], s, 0.19);
  }
  // Лише персональний скін Командира: густіша темна борода й плавна щетина.
  // Форма, колір рук і екіпірування залишаються у спільній палітрі спорядження.
  if (!P.zombie && P.skinVariant === 21) {
    palette.hairLight = rigColor(hair, 1.55);
    palette.beard = [0.092, 0.066, 0.049];
    palette.beardLight = [0.15, 0.107, 0.078];
    palette.stubble = rigMix(hair, s, 0.38);
    palette.stubbleLight = rigMix(hair, s, 0.70);
  }
  const headwear =
    P.zombie || P.helmetOn !== false
      ? 'none'
      : (P.skinStyle494?.head === 'scarf' || P.skinVariant === 9 ? 'scarf' : 'none');
  palette.band = rigMix(P.cloth, P.dark, 0.45);
  palette.bandEdge = rigColor(palette.band, 0.72);
  palette.bandAccent = P.team;
  const festival = !P.zombie && P.skinVariant >= 22 && P.skinVariant <= 31 ? P.skinVariant : 0,
    theme = festival ? P.skinStyle494 || skinStyles[festival] : null;
  if (theme?.accent518) {
    palette.festivalA = theme.accent518;
    palette.festivalB = theme.secondary518;
    palette.festivalTrim = theme.trim518;
    palette.festivalBlack = [0.045, 0.045, 0.065];
    palette.festivalWhite = [0.94, 0.95, 0.88];
    palette.festivalShade = rigMix(theme.accent518, theme.trim518, 0.4);
    palette.festivalLight = rigMix(theme.accent518, [1, 1, 1], 0.35);
    palette.festivalFabric = rigMix(theme.trim518, theme.secondary518, 0.26);
  }
  for (const { color, shape } of headGeometry(role, !!P.zombie, detail, headwear, festival))
    F(0, 0, 0, 0.56, 0.49, 0.48, palette[color], shape);
}

function clothPaintShape(base) {
  return base;
}
