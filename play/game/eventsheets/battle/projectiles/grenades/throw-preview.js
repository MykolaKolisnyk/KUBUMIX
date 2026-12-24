// Підготовка кидка, показ траєкторії та зони дії.
'use strict';

let holdEquipmentPreviews = null,
  previewStamp = 0,
  previewPoints = [];
const aimCanvas = uiElement('div', 'ui-equipmentPreviews-aimCanvas-canvas');
aimCanvas.id = 'aimEquipmentPreviews';
aimCanvas.hidden = true;
document.getElementById('hud').append(aimCanvas);
function clearHold() {
  holdEquipmentPreviews = null;
  aimCanvas.hidden = true;
  previewPoints = [];
  previewStamp = 0;
}
throwGrenade = function (quick = false) {
  if (
    state !== 'play' ||
    !player ||
    player.dead ||
    player.zombie ||
    holdEquipmentPreviews ||
    throwAction ||
    supplyBusy ||
    document.pointerLockElement !== canvas ||
    performance.now() - grenadeLast < 900
  )
    return;
  if (ownedEquipmentState.grenades <= 0) {
    grenadeFailureNotice(grenadeFailureReason() || 'stock');
    return;
  }
  let now = performance.now();
  holdEquipmentPreviews = { quick, owner: player, spawn: player.spawn, at: now };
  throwAction = {
    owner: player,
    spawn: player.spawn,
    at: now,
    poseTime: 0,
    kind: selectedGrenadeKind,
    holdReleased: false,
    released: false
  };
  aim = false;
  reload = 0;
  reloadRequested = false;
};
function releaseHold(quick) {
  if (!holdEquipmentPreviews || holdEquipmentPreviews.quick !== quick) return;
  const h = holdEquipmentPreviews;
  clearHold();
  if (
    state !== 'play' ||
    player !== h.owner ||
    player.dead ||
    player.zombie ||
    player.spawn !== h.spawn ||
    document.hidden ||
    document.pointerLockElement !== canvas
  ) {
    throwAction = null;
    return;
  }
  if (throwAction) {
    throwAction.holdReleased = true;
    throwAction.quickTap126 = performance.now() - h.at < 180;
    throwAction.releasedAt126 = performance.now();
    prepareGrenadePayment(throwAction);
  }
}
window.addEventListener(
  'keyup',
  (e) => {
    if (e.code === 'KeyG') releaseHold(true);
  },
  true
);
window.addEventListener(
  'mouseup',
  (e) => {
    if (e.button === 0) releaseHold(false);
  },
  true
);
window.addEventListener('blur', () => {
  if (holdEquipmentPreviews) {
    clearHold();
    throwAction = null;
  }
});
const tickEquipmentPreviews = tickThrow;
tickThrow = function (now) {
  if (
    holdEquipmentPreviews &&
    (!throwAction ||
      player !== holdEquipmentPreviews.owner ||
      player.dead ||
      player.zombie ||
      player.spawn !== holdEquipmentPreviews.spawn ||
      state !== 'play' ||
      document.hidden ||
      document.pointerLockElement !== canvas)
  ) {
    clearHold();
    throwAction = null;
    return;
  }
  return tickEquipmentPreviews(now);
};
// Спільна проєкція зі світу на екран для сплесків заражених і диму ствола.
function projectEquipmentPreviews(vp, p, w, h) {
  let [x, y, z] = p,
    a = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
  if (a < 0.1) return null;
  return [
    ((vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / a) * w * 0.5 + w * 0.5,
    h * 0.5 - ((vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / a) * h * 0.5
  ];
}
function previewGround(x, z, y, sample = get) {
  const ix = Math.floor(x),
    iz = Math.floor(z),
    base = Math.floor(y + 0.05);
  for (const d of [0, -1, 1, -2, 2]) {
    const h = base + d;
    if (h < 1 || h >= H - 1 || ix < 1 || iz < 1 || ix >= N - 1 || iz >= N - 1) continue;
    if (sample(ix, h - 1, iz) && !sample(ix, h, iz) && !sample(ix, h + 1, iz)) return h + 0.024;
  }
  return null;
}
// Перетворює реальну траєкторію гранати на рівномірний пунктир; не стосується снарядів пускових установок.
function grenadePathRibbon(points, eye, emit) {
  // Розподіляє штрихи за довжиною дуги, незалежно від кількості фізичних кроків.
  const dash = 0.46,
    gap = 0.26,
    period = dash + gap;
  let phase = 0,
    strip = [];
  const flush = () => {
    if (strip.length > 1) grenadePathStrip(strip, eye, emit);
    strip = [];
  };
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i];
    if (!a.every(Number.isFinite) || !b.every(Number.isFinite)) {
      flush();
      phase = 0;
      continue;
    }
    const delta = b.map((v, j) => v - a[j]),
      length = Math.hypot(...delta);
    if (length < 1e-6) continue;
    let d = 0;
    while (d < length - 1e-7) {
      const visible = phase < dash,
        part = Math.min(length - d, (visible ? dash : period) - phase);
      const start = a.map((v, j) => v + (delta[j] * d) / length),
        end = a.map((v, j) => v + (delta[j] * (d + part)) / length);
      if (visible) {
        if (!strip.length) strip.push(start);
        strip.push(end);
      }
      d += part;
      phase += part;
      if (visible && phase >= dash - 1e-7) {
        phase = dash;
        flush();
      }
      if (phase >= period - 1e-7) phase = 0;
    }
  }
  flush();
}
// Малює окремий штрих, повернутий до камери, з плавними стиками.
function grenadePathStrip(points, eye, emit) {
  const clean = [];
  for (const p of points)
    if (
      p.every(Number.isFinite) &&
      (!clean.length || Math.hypot(...p.map((v, i) => v - clean.at(-1)[i])) > 0.012)
    )
      clean.push(p);
  if (clean.length < 2) return;
  const sub = (a, b) => a.map((v, i) => v - b[i]),
    cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    norm = (a) => {
      const d = Math.hypot(...a);
      return d > 1e-8 ? a.map((v) => v / d) : null;
    };
  let previous = null;
  const joints = clean.map((p, i) => {
    const before = clean[Math.max(0, i - 1)],
      after = clean[Math.min(clean.length - 1, i + 1)],
      tangent = norm(sub(after, before)) || norm(sub(after, p)) || norm(sub(p, before)) || [0, 1, 0],
      view = norm(sub(eye, p)) || [0, 0, 1];
    let side = norm(cross(tangent, view)) || previous || norm(cross(tangent, [0, 1, 0])) || [1, 0, 0];
    if (previous && side.reduce((r, v, j) => r + v * previous[j], 0) < 0) side = side.map((v) => -v);
    previous = side;
    const width = Math.max(0.003, Math.min(0.045, Math.hypot(...sub(eye, p)) * 0.00145));
    return { normal: view, edges: [-1, 1].map((k) => p.map((v, j) => v + side[j] * width * k)) };
  });
  const bright = [3, 0.63, 0.18];
  for (let i = 1; i < joints.length; i++) {
    const a = joints[i - 1],
      b = joints[i],
      p = a.edges[0],
      q = b.edges[0],
      r = b.edges[1],
      t = a.edges[1];
    emit([p, q, r, p, r, t], a.normal, bright);
  }
}
function drawGrenadeZone(eye = [player?.x || 0, (player?.y || 0) + 1.5, player?.z || 0]) {
  if (!holdEquipmentPreviews || !throwAction || !player || player.dead || state !== 'play') {
    aimCanvas.hidden = true;
    return;
  }
  const now = performance.now(),
    spec = grenadeTypes[grenadeKey(selectedGrenadeKind)];
  if (now - previewStamp > 35 || !previewPoints.length) {
    const solid = (x, y, z) => get(Math.floor(x), Math.floor(y), Math.floor(z)),
      g = makeGrenade(
        player,
        selectedGrenadeKind,
        solid,
        netActive && !supportsUpdatedPhysics,
        !netActive || supportsExtendedGrenades
      );
    if (!g) {
      aimCanvas.hidden = true;
      return;
    }
    previewPoints = [[g.x, g.y, g.z]];
    for (let i = 0; i < 900 && g.life > 0; i++) {
      const done = stepGrenade(g, 1 / 120, solid, [], netActive && !supportsUpdatedPhysics);
      if (i % 2 === 0 || done) previewPoints.push([g.x, g.y, g.z]);
      if (done) break;
    }
    previewStamp = now;
  }
  const end = previewPoints.at(-1);
  if (!end || !spec) {
    aimCanvas.hidden = true;
    return;
  }
  // Показуємо справжній радіус вибуху замість кола на весь екран.
  grenadePathRibbon(previewPoints, eye, (vertices, n, c) => {
    for (const v of vertices) dynamic.data.push(...v, ...n, ...c);
  });
  const floor = previewGround(end[0], end[2], end[1]);
  if (floor !== null) {
    const [x, , z] = end,
      y = floor + 0.006;
    // Чотири кутики й основний колір зберігаються в GLB; рушій лише розміщує модель.
    // Підсилення червоного каналу для яскравої позначки.
    const model = 'grenade-impact-marker',
      base = shapesMeshPrimitives[model][0][2],
      tint = [base[0] + 2, base[1], base[2]];
    emitWorldProp(dynamic, [x, y, z], [1, 1, 1], tint, model);
  }
  aimCanvas.hidden = false;
  const flash = grenadeKey(selectedGrenadeKind) === 'gx02',
    uk = gameLanguage === 'uk',
    distance = worldDistanceBlocks(player, { x: end[0], y: end[1], z: end[2] }, true);
  const label =
    (uk
      ? flash
        ? 'Радіус засліплення: '
        : 'Радіус вибуху: '
      : localize(flash ? "FLASH RADIUS: " : "BLAST RADIUS: ")) +
    formatBlockDistance(spec.radius) +
    ', ' +
    (uk ? 'Відстань: ' : localize("DISTANCE: ")) +
    formatBlockDistance(distance, 0);
  if (aimCanvas.textContent !== label) aimCanvas.textContent = label;
}
