// Палітра класів і скінів, спільна для персонажів та рук першої особи.
'use strict';

const skinStyles = Object.freeze({
  '11': {
    'cloth': [0.26, 0.29, 0.31],
    'dark': [0.21, 0.24, 0.27],
    'skin': [0.82, 0.59, 0.42],
    'glove': [0.24, 0.22, 0.18],
    'boot': [0.24, 0.25, 0.27],
    'bootTrim': [0.44, 0.39, 0.28],
    'bootSole': [0.11, 0.13, 0.15],
    'mix': 0.7,
    'head': 'none'
  },
  '12': {
    'cloth': [0.13, 0.18, 0.19],
    'dark': [0.12, 0.15, 0.17],
    'skin': [0.76, 0.62, 0.48],
    'glove': [0.12, 0.19, 0.2],
    'boot': [0.15, 0.2, 0.21],
    'bootTrim': [0.3, 0.38, 0.37],
    'bootSole': [0.055, 0.08, 0.1],
    'mix': 0.55,
    'head': 'scarf'
  },
  '13': {
    'cloth': [0.61, 0.66, 0.65],
    'dark': [0.35, 0.44, 0.45],
    'skin': [0.91, 0.72, 0.57],
    'glove': [0.4, 0.48, 0.48],
    'boot': [0.36, 0.4, 0.41],
    'bootTrim': [0.65, 0.7, 0.68],
    'bootSole': [0.18, 0.2, 0.21],
    'mix': 0.58,
    'head': 'none'
  },
  '14': {
    'cloth': [0.49, 0.36, 0.23],
    'dark': [0.26, 0.24, 0.2],
    'skin': [0.69, 0.48, 0.32],
    'glove': [0.43, 0.31, 0.19],
    'boot': [0.29, 0.23, 0.18],
    'bootTrim': [0.5, 0.4, 0.25],
    'bootSole': [0.13, 0.11, 0.09],
    'mix': 0.72,
    'head': 'none'
  },
  '15': {
    'cloth': [0.2, 0.22, 0.27],
    'dark': [0.15, 0.17, 0.23],
    'skin': [0.6, 0.43, 0.32],
    'glove': [0.11, 0.13, 0.18],
    'boot': [0.09, 0.11, 0.15],
    'bootTrim': [0.29, 0.33, 0.41],
    'bootSole': [0.045, 0.055, 0.07],
    'mix': 0.65,
    'head': 'none'
  },
  '16': {
    'cloth': [0.28, 0.39, 0.2],
    'dark': [0.15, 0.23, 0.12],
    'skin': [0.72, 0.49, 0.32],
    'glove': [0.27, 0.32, 0.18],
    'boot': [0.19, 0.23, 0.13],
    'bootTrim': [0.48, 0.4, 0.23],
    'bootSole': [0.0855, 0.10350000000000001, 0.0585],
    'mix': 0.27,
    'head': 'none'
  },
  '17': {
    'cloth': [0.68, 0.56, 0.36],
    'dark': [0.36, 0.28, 0.16],
    'skin': [0.84, 0.66, 0.47],
    'glove': [0.64, 0.49, 0.32],
    'boot': [0.44, 0.35, 0.21],
    'bootTrim': [0.76, 0.66, 0.45],
    'bootSole': [0.198, 0.1575, 0.0945],
    'mix': 0.27,
    'head': 'scarf'
  },
  '18': {
    'cloth': [0.81, 0.84, 0.85],
    'dark': [0.41, 0.49, 0.52],
    'skin': [0.93, 0.76, 0.59],
    'glove': [0.68, 0.73, 0.76],
    'boot': [0.52, 0.57, 0.59],
    'bootTrim': [0.85, 0.88, 0.9],
    'bootSole': [0.234, 0.2565, 0.2655],
    'mix': 0.27,
    'head': 'none'
  },
  '19': {
    'cloth': [0.42, 0.46, 0.48],
    'dark': [0.22, 0.25, 0.27],
    'skin': [0.61, 0.43, 0.29],
    'glove': [0.42, 0.38, 0.32],
    'boot': [0.24, 0.27, 0.29],
    'bootTrim': [0.58, 0.6, 0.63],
    'bootSole': [0.108, 0.12150000000000001, 0.1305],
    'mix': 0.27,
    'head': 'none'
  },
  '20': {
    'cloth': [0.13, 0.16, 0.2],
    'dark': [0.07, 0.1, 0.13],
    'skin': [0.78, 0.58, 0.41],
    'glove': [0.1, 0.12, 0.16],
    'boot': [0.08, 0.09, 0.11],
    'bootTrim': [0.3, 0.35, 0.4],
    'bootSole': [0.036000000000000004, 0.0405, 0.0495],
    'mix': 0.27,
    'head': 'none'
  },
  '21': {
    'cloth': [0.055, 0.055, 0.055],
    'dark': [0.025, 0.025, 0.025],
    'skin': [0.86, 0.65, 0.45],
    'glove': [0.037, 0.037, 0.037],
    'boot': [0.04, 0.04, 0.04],
    'bootTrim': [0.075, 0.075, 0.075],
    'bootSole': [0.024, 0.024, 0.024],
    'helmet': [0.045, 0.045, 0.045],
    'vest': [0.035, 0.035, 0.035],
    'mix': 0,
    'head': 'none',
    'blackGear': true
  },
  '22': {
    'cloth': [0.85, 0.31, 0.055],
    'dark': [0.15, 0.09, 0.06],
    'skin': [0.82, 0.59, 0.42],
    'glove': [0.15, 0.09, 0.06],
    'boot': [0.15, 0.09, 0.06],
    'bootTrim': [1, 0.52, 0.08],
    'bootSole': [0.08, 0.1, 0.12],
    'mix': 0.72,
    'head': 'none',
    'accent518': [1, 0.52, 0.08],
    'secondary518': [0.35, 0.67, 0.19],
    'trim518': [0.15, 0.09, 0.06]
  },
  '23': {
    'cloth': [0.22, 0.18, 0.35],
    'dark': [0.08, 0.07, 0.16],
    'skin': [0.76, 0.62, 0.48],
    'glove': [0.08, 0.07, 0.16],
    'boot': [0.08, 0.07, 0.16],
    'bootTrim': [0.71, 0.89, 0.95],
    'bootSole': [0.08, 0.1, 0.12],
    'mix': 0.72,
    'head': 'none',
    'accent518': [0.71, 0.89, 0.95],
    'secondary518': [0.9, 0.94, 0.97],
    'trim518': [0.08, 0.07, 0.16]
  },
  '24': {
    'cloth': [0.38, 0.48, 0.14],
    'dark': [0.17, 0.12, 0.28],
    'skin': [0.91, 0.72, 0.57],
    'glove': [0.17, 0.12, 0.28],
    'boot': [0.17, 0.12, 0.28],
    'bootTrim': [0.66, 0.94, 0.18],
    'bootSole': [0.08, 0.1, 0.12],
    'mix': 0.72,
    'head': 'none',
    'accent518': [0.66, 0.94, 0.18],
    'secondary518': [0.75, 0.49, 0.94],
    'trim518': [0.17, 0.12, 0.28]
  },
  '25': {
    'cloth': [0.38, 0.22, 0.15],
    'dark': [0.1, 0.08, 0.12],
    'skin': [0.69, 0.48, 0.32],
    'glove': [0.1, 0.08, 0.12],
    'boot': [0.1, 0.08, 0.12],
    'bootTrim': [0.56, 0.8, 0.3],
    'bootSole': [0.08, 0.1, 0.12],
    'mix': 0.72,
    'head': 'none',
    'accent518': [0.56, 0.8, 0.3],
    'secondary518': [0.98, 0.64, 0.14],
    'trim518': [0.1, 0.08, 0.12]
  },
  '26': {
    'cloth': [0.13, 0.15, 0.2],
    'dark': [0.065, 0.07, 0.09],
    'skin': [0.6, 0.43, 0.32],
    'glove': [0.065, 0.07, 0.09],
    'boot': [0.065, 0.07, 0.09],
    'bootTrim': [0.92, 0.88, 0.72],
    'bootSole': [0.08, 0.1, 0.12],
    'mix': 0.72,
    'head': 'none',
    'accent518': [0.92, 0.88, 0.72],
    'secondary518': [0.76, 0.83, 0.8],
    'trim518': [0.065, 0.07, 0.09]
  },
  '27': {
    'cloth': [0.78, 0.14, 0.18],
    'dark': [0.43, 0.09, 0.1],
    'skin': [0.82, 0.59, 0.42],
    'glove': [0.43, 0.09, 0.1],
    'boot': [0.43, 0.09, 0.1],
    'bootTrim': [0.96, 0.96, 0.88],
    'bootSole': [0.08, 0.1, 0.12],
    'mix': 0.72,
    'head': 'none',
    'accent518': [0.96, 0.96, 0.88],
    'secondary518': [0.2, 0.73, 0.85],
    'trim518': [0.43, 0.09, 0.1]
  },
  '28': {
    'cloth': [0.2, 0.51, 0.66],
    'dark': [0.07, 0.2, 0.34],
    'skin': [0.76, 0.62, 0.48],
    'glove': [0.07, 0.2, 0.34],
    'boot': [0.07, 0.2, 0.34],
    'bootTrim': [0.76, 0.97, 1],
    'bootSole': [0.08, 0.1, 0.12],
    'mix': 0.72,
    'head': 'none',
    'accent518': [0.76, 0.97, 1],
    'secondary518': [0.93, 0.96, 1],
    'trim518': [0.07, 0.2, 0.34]
  },
  '29': {
    'cloth': [0.78, 0.82, 0.83],
    'dark': [0.64, 0.13, 0.18],
    'skin': [0.91, 0.72, 0.57],
    'glove': [0.64, 0.13, 0.18],
    'boot': [0.64, 0.13, 0.18],
    'bootTrim': [0.92, 0.19, 0.24],
    'bootSole': [0.08, 0.1, 0.12],
    'mix': 0.72,
    'head': 'none',
    'accent518': [0.92, 0.19, 0.24],
    'secondary518': [0.96, 0.98, 1],
    'trim518': [0.64, 0.13, 0.18]
  },
  '30': {
    'cloth': [0.16, 0.52, 0.31],
    'dark': [0.11, 0.28, 0.18],
    'skin': [0.69, 0.48, 0.32],
    'glove': [0.11, 0.28, 0.18],
    'boot': [0.11, 0.28, 0.18],
    'bootTrim': [0.98, 0.76, 0.21],
    'bootSole': [0.08, 0.1, 0.12],
    'mix': 0.72,
    'head': 'none',
    'accent518': [0.98, 0.76, 0.21],
    'secondary518': [0.95, 0.94, 0.82],
    'trim518': [0.11, 0.28, 0.18]
  },
  '31': {
    'cloth': [0.19, 0.27, 0.5],
    'dark': [0.09, 0.15, 0.29],
    'skin': [0.6, 0.43, 0.32],
    'glove': [0.09, 0.15, 0.29],
    'boot': [0.09, 0.15, 0.29],
    'bootTrim': [0.64, 0.9, 1],
    'bootSole': [0.08, 0.1, 0.12],
    'mix': 0.72,
    'head': 'none',
    'accent518': [0.64, 0.9, 1],
    'secondary518': [0.96, 0.97, 1],
    'trim518': [0.09, 0.15, 0.29]
  },
  // Жіноча польова форма: палітра класу та стандартні авторські деталі.
  '32': {"cloth":[0.27,0.34,0.28],"dark":[0.18,0.22,0.19],"skin":[0.8,0.6,0.46],"glove":[0.18,0.22,0.19],"boot":[0.18,0.22,0.19],"bootTrim":[0.27,0.34,0.28],"bootSole":[0.075,0.08,0.09],"mix":0.66,"head":"none"},
  '33': {"cloth":[0.18,0.24,0.23],"dark":[0.115,0.16,0.17],"skin":[0.69,0.48,0.35],"glove":[0.115,0.16,0.17],"boot":[0.115,0.16,0.17],"bootTrim":[0.18,0.24,0.23],"bootSole":[0.075,0.08,0.09],"mix":0.66,"head":"none"},
  '34': {"cloth":[0.61,0.66,0.63],"dark":[0.29,0.35,0.34],"skin":[0.91,0.72,0.55],"glove":[0.29,0.35,0.34],"boot":[0.29,0.35,0.34],"bootTrim":[0.61,0.66,0.63],"bootSole":[0.075,0.08,0.09],"mix":0.66,"head":"none"},
  '35': {"cloth":[0.48,0.38,0.25],"dark":[0.27,0.21,0.16],"skin":[0.83,0.59,0.43],"glove":[0.27,0.21,0.16],"boot":[0.27,0.21,0.16],"bootTrim":[0.48,0.38,0.25],"bootSole":[0.075,0.08,0.09],"mix":0.66,"head":"none"},
  '36': {"cloth":[0.25,0.29,0.33],"dark":[0.15,0.18,0.23],"skin":[0.6,0.4,0.29],"glove":[0.15,0.18,0.23],"boot":[0.15,0.18,0.23],"bootTrim":[0.25,0.29,0.33],"bootSole":[0.075,0.08,0.09],"mix":0.66,"head":"none"}
});
function classPalette(P, id) {
  const look = classLooks[id] || classLooks.assault;
  const uniform = {
    assault: [0.42, 0.45, 0.36],
    recon: [0.28, 0.36, 0.25],
    medic: [0.66, 0.7, 0.69],
    engineer: [0.46, 0.36, 0.23],
    support: [0.22, 0.27, 0.32]
  }[id];
  const canonical = rigPalette(
    { assault: 0, recon: 1, medic: 4, engineer: 3, support: 2 }[id] ?? 0,
    null,
    false
  );
  P = { ...P, n: canonical.n, skin: canonical.skin, hair: canonical.hair, vest: canonical.vest };
  const palette = {
    ...P,
    class167: id,
    helmet: rigMix(P.team, [0.14, 0.17, 0.2], 0.42),
    cloth: rigMix(
      uniform,
      P.team,
      P.zombie
        ? id === 'medic'
          ? 0.46
          : id === 'recon'
            ? 0.51
            : id === 'support'
              ? 0.62
              : 0.58
        : id === 'medic'
          ? 0.78
          : id === 'engineer'
            ? 0.83
            : id === 'recon'
              ? 0.81
              : id === 'support'
                ? 0.8
                : 0.81
    ),
    vest:
      id === 'medic'
        ? [0.29, 0.34, 0.36]
        : id === 'support'
          ? [0.15, 0.18, 0.21]
          : rigMix(P.vest, uniform, 0.37),
    skin: rigMix(
      P.skin,
      {
        assault: [0.81, 0.63, 0.44],
        recon: [0.88, 0.73, 0.57],
        medic: [0.95, 0.76, 0.55],
        engineer: [0.76, 0.53, 0.36],
        support: [0.64, 0.45, 0.3]
      }[id] || [0.81, 0.63, 0.44],
      0.52
    )
  };
  if (!P.zombie && P.skinVariant === 9) {
    palette.cloth = rigMix([0.76, 0.8, 0.84], P.team, 0.46);
    palette.dark = [0.12, 0.17, 0.21];
    palette.vest = rigMix([0.32, 0.38, 0.43], P.team, 0.25);
    palette.skin = [0.91, 0.75, 0.59];
    palette.glove = rigMix([0.41, 0.47, 0.53], P.team, 0.1);
    palette.boot = rigMix([0.31, 0.37, 0.43], P.team, 0.12);
    palette.bootSole = [0.14, 0.18, 0.22];
    palette.bootTrim = rigMix([0.56, 0.61, 0.66], P.team, 0.12);
  }
  if (!P.zombie && P.skinVariant === 10) {
    palette.cloth = rigMix([0.12, 0.15, 0.18], P.team, 0.53);
    palette.dark = [0.065, 0.083, 0.1];
    palette.vest = rigMix([0.16, 0.2, 0.23], P.team, 0.2);
    palette.skin = [0.65, 0.44, 0.3];
    palette.glove = rigMix([0.14, 0.16, 0.2], P.team, 0.36);
    palette.boot = [0.12, 0.15, 0.18];
    palette.bootSole = [0.055, 0.07, 0.085];
    palette.bootTrim = rigMix([0.18, 0.22, 0.27], P.team, 0.44);
  }
  const style = !P.zombie && skinStyles[P.skinVariant];
  if (style) {
    palette.skinStyle494 = style;
    palette.cloth = rigMix(style.cloth, P.team, style.mix);
    palette.dark = rigMix(style.dark, [0.06, 0.08, 0.1], 0.58);
    palette.vest = rigMix(style.dark, P.team, 0.24);
    palette.skin = style.skin;
    palette.glove = rigMix(style.glove, P.team, 0.13);
    palette.boot = rigMix(style.boot, P.team, 0.09);
    palette.bootSole = style.bootSole;
    palette.bootTrim = rigMix(style.bootTrim, P.team, 0.16);
    if (style.blackGear) {
      for (const part of ['cloth', 'dark', 'vest', 'helmet', 'glove', 'boot', 'bootSole', 'bootTrim'])
        palette[part] = style[part];
    }
  }
  return palette;
}

// Єдине джерело палітри для всіх предметів першої особи, включаючи мережевих спостерігачів.
function firstPersonPalette(actor, gunType) {
  const selected = rigOutfit(actor);
  return classPalette(rigPalette(selected, actor.team, false), classIdentity(actor, gunType));
}
