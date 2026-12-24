// Відображення предметів на землі та контур підбирання.
'use strict';

const lootOutline = mesh();
lootOutline.transient = true;
lootOutline.opacity = 0.74;
let lootEye = null;
function captureLootOutline(d, start, end, eye, team, out) {
  if (end <= start) return;
  const lo = [Infinity, Infinity, Infinity],
    hi = [-Infinity, -Infinity, -Infinity];
  for (let i = start; i < end; i += 9)
    for (let k = 0; k < 3; k++) {
      lo[k] = Math.min(lo[k], d[i + k]);
      hi[k] = Math.max(hi[k], d[i + k]);
    }
  const center = lo.map((x, k) => (x + hi[k]) / 2),
    color = (teams[team]?.col || [1, 0.77, 0.35]).map((v) => 0.22 + 0.78 * v);
  for (let i = start; i + 26 < end; i += 27) {
    const facing =
      (eye[0] - d[i]) * d[i + 3] + (eye[1] - d[i + 1]) * d[i + 4] + (eye[2] - d[i + 2]) * d[i + 5];
    if (facing >= 0) continue;
    for (let j = i; j < i + 27; j += 9) {
      const q = [d[j] - center[0], d[j + 1] - center[1], d[j + 2] - center[2]],
        f = 1.055 + 0.006 / (Math.hypot(...q) || 1);
      out.push(
        center[0] + q[0] * f,
        center[1] + q[1] * f,
        center[2] + q[2] * f,
        d[j + 3],
        d[j + 4],
        d[j + 5],
        ...color
      );
    }
  }
}
const uploadDrops = upload;
upload = function (m) {
  if (m === dynamic) {
    lootOutline.data.length = 0;
    let limit = 8;
    if (state !== 'menu' && player) {
      for (let w of heldEquipmentVisualState.drops) {
        const dist = Math.hypot(w.p[0] - player.x, w.p[2] - player.z);
        if (w.life <= 0 || dist > 48) continue;
        let c = Math.cos(w.yaw),
          s = Math.sin(w.yaw),
          cp = Math.cos(w.pitch),
          sp = Math.sin(w.pitch),
          start = m.data.length;
        meshEquipmentRuntime(
          w.info,
          {
            origin: w.p,
            G: [
              [c, 0, -s],
              [s * sp, cp, c * sp],
              [s * cp, -sp, c * cp]
            ],
            scale: w.info.scale
          },
          (p, A, size, col, shape) => emitMeshPrimitives(m.data, p, A, size, col, shape),
          perfPerformance.level >= 2
        );
        if (w.rest && dist < 14 && lootEye && limit > 0) {
          captureLootOutline(m.data, start, m.data.length, lootEye, w.team, lootOutline.data);
          limit--;
        }
      }
    }
    if (lootOutline.data.length) uploadDrops(lootOutline);
    else lootOutline.count = 0;
  }
  return uploadDrops(m);
};
function drawLootOutline() {
  if (!lootOutline.count) return;
  setGameFlat(1);
  setGameTransparency(true);
  try {
    draw(lootOutline);
  } finally {
    setGameTransparency(false);
    setGameFlat(0);
  }
}
for (let key of ['start', 'startOnline', 'menu']) {
  let fn = key === 'start' ? start : key === 'startOnline' ? startOnline : menu;
  let wrap = function (...a) {
    restoreLoot();
    heldEquipmentVisualState.drops = [];
    return fn(...a);
  };
  if (key === 'start') start = wrap;
  else if (key === 'startOnline') startOnline = wrap;
  else menu = wrap;
}
