// Захоплення: стан секторів, очки, поведінка ботів і промальовування мінімапи.
'use strict';
const captureSectorStates = Array.from({ length: 9 }, (_, i) => ({
  id: i,
  owner: -1,
  claim: -1,
  progress: 0,
  contested: false
}));
let sectorPlayer = null,
  sectorClock = 0;
function resetSectors() {
  sectorPlayer = player;
  sectorClock = 0;
  for (const s of captureSectorStates) Object.assign(s, { owner: -1, claim: -1, progress: 0, contested: false });
  territory.clear();
}
function sectorAt(x, z, n = N) {
  return (
    Math.min(2, Math.max(0, Math.floor((z * 3) / n))) * 3 + Math.min(2, Math.max(0, Math.floor((x * 3) / n)))
  );
}
// Єдине правило секторів для локального бою та браузерного хоста.
function tickSectorControl(dt, actors, n, totals, sectors, clock, limit) {
  // Чотири біти — присутність кожної команди; кількість союзників не змінює швидкість захоплення.
  const counts = new Uint8Array(9);
  for (const a of actors) {
    if (!a || a.dead || a.awaitingDeployment || a.y < TERRAIN_SURFACE_HEIGHT - 0.1 || !Number.isInteger(a.team) || a.team < 0 || a.team > 3) continue;
    counts[sectorAt(a.x, a.z, n)] |= 1 << a.team;
  }
  for (const s of sectors) {
    const mask = counts[s.id];
    s.contested = (mask & (mask - 1)) !== 0;
    if (s.contested) continue;
    const t = mask ? 31 - Math.clz32(mask) : -1;
    if (t < 0 || t === s.owner) {
      s.progress = Math.max(0, s.progress - dt / 3);
      if (!s.progress) s.claim = -1;
      continue;
    }
    if (s.claim !== t) {
      s.claim = t;
      s.progress = 0;
    }
    s.progress += dt / 4;
    if (s.progress >= 1) {
      s.owner = t;
      s.claim = -1;
      s.progress = 0;
    }
  }
  clock += dt;
  while (clock >= 1 - 1e-8) {
    clock = Math.max(0, clock - 1);
    for (const s of sectors) if (s.owner >= 0) totals[s.owner] = Math.min(limit, totals[s.owner] + 1);
  }
  return clock;
}
function sectorGoal(b) {
  const current = captureSectorStates[sectorAt(b.x, b.z)],
    allies = [player, ...bots].filter((a) => a !== b && !a.dead && a.team === b.team);
  if (current.owner !== b.team && b.y >= TERRAIN_SURFACE_HEIGHT - 0.1 && !current.contested) return { x: b.x, z: b.z };
  const choices = captureSectorStates
    .map((s) => {
      const x = (((s.id % 3) + 0.5) * N) / 3,
        z = ((Math.floor(s.id / 3) + 0.5) * N) / 3,
        assigned = allies.filter((a) => sectorAt(a.goal?.x ?? a.x, a.goal?.z ?? a.z) === s.id).length;
      return {
        s,
        x,
        z,
        cost:
          Math.hypot(b.x - x, b.z - z) +
          assigned * N * 0.18 +
          (s.owner === b.team && !s.contested ? N * 0.9 : 0) -
          (s.contested ? N * 0.12 : 0)
      };
    })
    .sort((a, c) => a.cost - c.cost);
  for (const a of choices)
    for (const r of [0, 2, 4, 6, 9])
      for (const ang of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
        const x = a.x + Math.cos(ang) * r,
          z = a.z + Math.sin(ang) * r;
        if (sectorAt(x, z) === a.s.id && (!collides(x, TERRAIN_SURFACE_HEIGHT, z) && collides(x, TERRAIN_SURFACE_HEIGHT - 0.12, z))) return { x, z };
      }
  return { x: b.x, z: b.z };
}
captureTacticalHud = function (dt) {
  if (sectorPlayer !== player) resetSectors();
  sectorClock = tickSectorControl(dt, [player, ...bots], N, scores, captureSectorStates, sectorClock, modes[modeIndex].limit);
};
paintCapture = function (c, scale) {
  if (onlineWarmup()) return;
  const sz = (N * scale) / 3;
  for (const s of captureSectorStates) {
    let x = (s.id % 3) * sz,
      z = Math.floor(s.id / 3) * sz;
    c.save();
    c.globalAlpha = 0.3;
    c.fillStyle = s.owner < 0 ? '#b7c4cd' : teams[s.owner].hex;
    c.fillRect(x, z, sz, sz);
    c.globalAlpha = 1;
    c.strokeStyle = s.contested ? '#ffcf62' : '#e4edf28a';
    c.lineWidth = s.contested ? 3 : 1.5;
    c.strokeRect(x + 1, z + 1, sz - 2, sz - 2);
    c.fillStyle = '#fff';
    c.font = gameCanvasFont(550, 13);
    c.textAlign = 'center';
    c.shadowColor = '#000';
    c.shadowBlur = 4;
    c.fillText(String.fromCharCode(65 + s.id), x + sz / 2, z + sz / 2);
    if (s.progress) {
      c.fillStyle = teams[s.claim].hex;
      c.fillRect(x + sz * 0.17, z + sz * 0.76, sz * 0.66 * s.progress, 4);
    }
    c.restore();
  }
};

function finishCaptureMode() {
  if (Math.max(...scores) >= modes[2].limit) finish(scores[player.team] >= modes[2].limit);
}
