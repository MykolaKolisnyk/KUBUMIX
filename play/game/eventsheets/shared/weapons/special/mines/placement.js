// Підготовка, прев’ю та встановлення мін.
'use strict';

const minePreparationMs = 180,
  mineRecoveryMs = 180;
function isMinePlacementActive(a = minePlacementAction) {
  return (
    !!a &&
    player === a.owner &&
    player.spawn === a.life &&
    !player.dead &&
    state === 'play' &&
    slot === 8 &&
    selectedSpecialKind === a.kind &&
    a.epoch === lifeSupplyEpoch &&
    a.online === netActive &&
    (!netActive || a.round === serverRound) &&
    !document.hidden
  );
}
function mineAnimationAge(a, now = performance.now()) {
  const elapsed = Math.max(0, now - a.at);
  return elapsed < minePreparationMs
    ? (elapsed * 310) / minePreparationMs
    : Math.min(650, 310 + ((elapsed - minePreparationMs) * 340) / mineRecoveryMs);
}
function mineMotionActive(a = minePlacementAction, now = performance.now()) {
  return isMinePlacementActive(a) && mineAnimationAge(a, now) < 650;
}
function mineRenderPreview(now = performance.now()) {
  const a = minePlacementAction;
  if (!isMinePlacementActive(a) || !a.preview || a.done || a.authoritative || mineAnimationAge(a, now) < 310)
    return null;
  if (
    grenadesVisual.some(
      (g) =>
        g.source === myId &&
        g.kind === a.kind &&
        g.life > 0 &&
        Number.isInteger(g.netId1174) &&
        !a.knownIds.has(g.netId1174)
    )
  ) {
    a.authoritative = true;
    return null;
  }
  return a.preview;
}
let mineGhostMesh = null;
function mineGhostTarget() {
  if (
    state !== 'play' ||
    !player ||
    player.dead ||
    player.zombie ||
    slot !== 8 ||
    !isMine(selectedSpecialKind) ||
    !selectedSpecialAmmo ||
    supplyBusy ||
    isMinePlacementActive() ||
    isLocalPlayerSprinting()
  )
    return null;
  return findMinePlacement(player, (x, y, z) => get(Math.floor(x), Math.floor(y), Math.floor(z)));
}
function mineGhostEdges(kind) {
  const model = specialMesh(kind),
    scale = 0.6;
  const x = Math.max(...model.map((q) => Math.max(Math.abs(q.x), Math.abs(q.x + q.w)))) * scale,
    z = Math.max(...model.map((q) => Math.max(Math.abs(q.z), Math.abs(q.z + q.d)))) * scale;
  const bottom = Math.min(...model.map((q) => q.y)) * scale + 0.006,
    top = Math.max(...model.map((q) => q.y + q.h)) * scale,
    cut = Math.min(x, z) * 0.25;
  const ring = (y) => [
    [-x + cut, y, -z],
    [x - cut, y, -z],
    [x, y, -z + cut],
    [x, y, z - cut],
    [x - cut, y, z],
    [-x + cut, y, z],
    [-x, y, z - cut],
    [-x, y, -z + cut]
  ];
  const lo = ring(bottom),
    hi = ring(top),
    edges = [];
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8;
    edges.push([lo[i], lo[j]], [hi[i], hi[j]], [lo[i], hi[i]]);
  }
  return edges;
}
function drawMinePlacementGhost() {
  const g = mineGhostTarget();
  if (!g) return;
  const m = (mineGhostMesh ??= Object.assign(mesh(), { transient: true, opacity: 1 }));
  m.data.length = 0;
  for (const [a, b] of mineGhostEdges(selectedSpecialKind)) {
    const delta = b.map((v, i) => v - a[i]),
      len = Math.hypot(...delta),
      dir = delta.map((v) => v / len),
      up = Math.abs(dir[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0],
      side = [
        dir[1] * up[2] - dir[2] * up[1],
        dir[2] * up[0] - dir[0] * up[2],
        dir[0] * up[1] - dir[1] * up[0]
      ],
      center = a.map((v, i) => (v + b[i]) / 2 + [g.x, g.y, g.z][i]);
    emitMeshPrimitives(m.data, center, [dir, up, side], [len + 0.006, 0.006, 0.006], [1, 1, 1]);
  }
  if (!m.data.length) return;
  upload(m);
  setGameFlat(1);
  try {
    draw(m);
  } finally {
    setGameFlat(0);
  }
}
function tickMinePlacement(now) {
  const a = minePlacementAction;
  if (!a) return;
  if (!isMinePlacementActive(a)) {
    minePlacementAction = null;
    return;
  }
  if (!a.started) {
    a.started = true;
    useSpecialEquipment(a)
      .then(
        (ok) => {
          a.placed = !!ok;
        },
        (err) => {
          console.error('Mine placement', err);
        }
      )
      .finally(() => {
        a.done = true;
        a.doneAt = performance.now();
      });
  }
  if (a.done && mineAnimationAge(a, now) >= 650) {
    minePlacementAction = null;
    if (!selectedSpecialAmmo) equip(1);
  }
}

// Перезаряджання ракетниці, важка зброя, використання спеціального спорядження та пов’язані обмеження.
