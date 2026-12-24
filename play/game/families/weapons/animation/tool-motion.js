// Рух інструментів від першої особи.

'use strict';

function smoothEquipPose(value) {
  const t = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  return t * t * (3 - 2 * t);
}
const toolMotion = (() => {
  const blend = (keys, age) => {
    if (!Number.isFinite(age) || age < 0 || age >= keys.at(-1)[0]) return keys[0].slice(1);
    let i = 1;
    while (age > keys[i][0]) i++;
    const a = keys[i - 1],
      b = keys[i],
      span = b[0] - a[0],
      t = (age - a[0]) / span,
      t2 = t * t,
      t3 = t2 * t;
    const slope = (k, j) => {
      if (k <= 0 || k >= keys.length - 1) return 0;
      const p = keys[k - 1],
        q = keys[k],
        r = keys[k + 1],
        l = (q[j] - p[j]) / (q[0] - p[0]),
        h = (r[j] - q[j]) / (r[0] - q[0]);
      return l * h > 0 ? (2 * l * h) / (l + h) : 0;
    };
    return a
      .slice(1)
      .map(
        (v, k) =>
          (2 * t3 - 3 * t2 + 1) * v +
          (t3 - 2 * t2 + t) * span * slope(i - 1, k + 1) +
          (-2 * t3 + 3 * t2) * b[k + 1] +
          (t3 - t2) * span * slope(i, k + 1)
      );
  };

  const shovelKeys = [
    [0, 0.3, -0.49, -1.05, 0.96, -0.36],
    [46, 0.42, -0.37, -0.93, 0.64, -0.18],
    [103, 0.12, -0.36, -1.17, 1.4, -0.28],
    [158, 0.15, -0.54, -1.06, 1.76, -0.32],
    [290, 0.3, -0.49, -1.05, 0.96, -0.36]
  ];

  const blockKeys = [
    [0, 0.1, -0.405, -0.89, 0.045],
    [38, 0.1, -0.37, -0.94, 0.08],
    [88, 0.1, -0.49, -1.035, -0.025],
    [138, 0.1, -0.53, -0.91, 0.035],
    [240, 0.1, -0.405, -0.89, 0.045]
  ];

  const slash = [
    [0, 0.38, -0.51, -1.1, -0.4, 1.2, 0.12],
    [42, 0.53, -0.4, -0.94, 0.26, 1.28, 0.28],
    [105, -0.18, -0.3, -1.23, -1.26, 0.13, -0.18],
    [165, -0.3, -0.48, -1.12, -1.3, -0.19, -0.32],
    [300, 0.38, -0.51, -1.1, -0.4, 1.2, 0.12]
  ];
  const thrust = [
    [0, 0.38, -0.52, -1.11, -0.36, 1.2, 0.09],
    [42, 0.51, -0.45, -0.92, 0.12, 0.82, 0.18],
    [105, 0.04, -0.3, -1.38, -0.15, 0.01, 0.06],
    [165, 0.09, -0.45, -1.17, -0.12, 0.13, 0.16],
    [300, 0.38, -0.52, -1.11, -0.36, 1.2, 0.09]
  ];
  const hook = [
    [0, 0.39, -0.53, -1.1, -0.3, 1.15, -0.28],
    [46, 0.54, -0.43, -0.96, 0.31, 1.24, -0.4],
    [110, -0.15, -0.34, -1.22, -1.13, -0.27, 0.22],
    [173, -0.27, -0.52, -1.08, -1.25, -0.43, 0.31],
    [300, 0.39, -0.53, -1.1, -0.3, 1.15, -0.28]
  ];
  const chopperToolMotion = [
    [0, 0.39, -0.53, -1.12, -0.37, 1.16, 0.22],
    [45, 0.54, -0.4, -0.99, 0.28, 1.32, 0.32],
    [110, -0.15, -0.39, -1.23, -1.16, -0.03, -0.16],
    [177, -0.27, -0.54, -1.08, -1.28, -0.22, -0.38],
    [300, 0.39, -0.53, -1.12, -0.37, 1.16, 0.22]
  ];
  const knife = (age, kind) => {
    const [x, y, z, yaw, pitch, roll] = blend(
      kind === 'bx07'
        ? chopperToolMotion
        : ['bx04', 'bx09'].includes(kind)
          ? hook
          : ['bx08', 'bx03', 'bx02'].includes(kind)
            ? thrust
            : slash,
      age
    );
    return { x, y, z, yaw, pitch, roll };
  };
  const heavy = (age, kind) => {
    const keys =
      kind === 'lx80'
        ? [
            [0, 0, 0, 0, 0],
            [34, 0.31, 0.085, 0.23, -0.025],
            [125, 0.14, 0.035, 0.09, -0.015],
            [300, -0.018, -0.018, -0.025, 0.01],
            [450, 0, 0, 0, 0]
          ]
        : kind === 'lx60'
          ? [
              [0, 0, 0, 0, 0],
              [25, 0.2, 0.045, 0.17, -0.035],
              [130, 0.05, 0.012, 0.045, -0.018],
              [270, -0.018, -0.01, -0.022, 0.01],
              [430, 0, 0, 0, 0]
            ]
          : [
              [0, 0, 0, 0, 0],
              [28, 0.3, 0.075, 0.24, -0.045],
              [160, 0.09, 0.022, 0.09, -0.02],
              [350, -0.026, -0.068, -0.09, 0.055],
              [620, 0, 0, 0, 0]
            ];
    const [back, lift, pitch, roll] = blend(keys, age);
    return {
      back,
      lift,
      pitch,
      roll,
      duration: keys.at(-1)[0],
      drum: Math.max(0, Math.min(1, (age - 45) / 210))
    };
  };
  const shovel = (age) => {
    let [x, y, z, tilt, lean] = blend(shovelKeys, age);
    return { x, y, z, tilt, lean };
  };
  const mineKeys = [
    [0, 0.08, -0.4, -0.9, 0],
    [90, 0.08, -0.38, -0.94, 0.04],
    [220, 0.07, -0.55, -1.03, 0.14],
    [310, 0.06, -0.7, -1.12, 0.2],
    [410, 0.06, -0.73, -1.01, 0.12],
    [540, 0.08, -0.57, -0.92, 0.05],
    [650, 0.08, -0.4, -0.9, 0]
  ];
  const mine = (age) => {
    const [x, y, z, tilt] = blend(mineKeys, age);
    return { x, y, z, tilt };
  };
  const block = (age) => {
    let [x, y, z, tilt] = blend(blockKeys, age);
    return { x, y, z, tilt };
  };
  return {
    knife,
    shovel,
    block,
    mine,
    heavy,
    // Початковий хват лопати в ригу світу до корекцій моделі першої особи.
    shovelContacts: Object.freeze({ right: Object.freeze([-0.6, 0, 0.12]), left: Object.freeze([-0.18, 0, -0.12]) }),
    shovelDuration: shovelKeys.at(-1)[0],
    shovelScale: 0.5,
    shovelWorldScale: 0.46
  };
})();

// Вихлоп двигуна ракети рендериться тим самим безперервним градієнтом, що й дульний спалах.
function launcherExhaust(kind, A, center, scale, emit, now) {
  if (kind !== 'lx10') return;
  const f = A[0],
    tip = center.map((v, i) => v - f[i] * (0.44 * scale + 0.012));
  if (typeof queueMuzzle === 'function')
    queueMuzzle(
      tip,
      12,
      0.08,
      false,
      'EXHAUST',
      f.map((v) => -v)
    );
}
