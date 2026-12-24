// Частинки ударів, трасери та їх оновлення.

'use strict';

function meleeBlockChips(start, end, t, y, n = 6) {
  if (!t || !start?.every(Number.isFinite) || !end?.every(Number.isFinite)) return;
  const d = Math.hypot(...end.map((v, i) => v - start[i]));
  const p = end.map((v, i) => v + ((start[i] - v) * 0.035) / Math.max(0.035, d));
  burst(...p, terrainFxColor(t, y), n, terrainChipSurface(t, y));
}
function cosmeticParticleLimit() {
  const level = typeof perfPerformance === 'undefined' ? 0 : perfPerformance.level;
  return Math.min([64, 96, 128, 160][cfg.quality] ?? 96, level >= 2 ? 72 : level === 1 ? 112 : 160);
}
// Матеріал зберігаємо в момент контакту, навіть якщо блок уже зник.
function terrainChipSurface(t, y) {
  if (!t) return null;
  const id = resolvedBlockId(t), row = blockModelMaterials?.[id];
  return {keys: row?.hasFaceMaterials ? row.faceKeys : Array(6).fill(blockCatalog[id]?.tile ?? 0),
    colors: Array.from({length:6}, (_, f) => terrainBlockColor(t, Math.floor(y), id, f))};
}
// Готові уламки Blender зберігають матеріали, UV і кольори граней вихідного блока.
// Поворот виконується тільки при відображенні; UV прив’язаний до моделі, не світу.
function emitTerrainChip(m, center, size, color, shape, surface, axes = null) {
  const start = m.data.length;
  emitWorldProp(m, center, size, color, shape, axes);
  if (!surface || m.data.length === start) return;
  const uv = cfg.textures === false ? null : new Float32Array((m.data.length-start)/3);
  let i = start, j = 0;
  for (const [normal, points] of shapesMeshPrimitives[shape]) {
    const axis = normal.reduce((best, v, k) => Math.abs(v)>Math.abs(normal[best])?k:best, 0);
    const f = axis*2+Number(normal[axis]<0), key=surface.keys[f],
      c=surface.colors[f], affine=uv && key>=32?terrainUVTransform(key):null;
    for (const p of points) {
      m.data[i+6]=c[0]; m.data[i+7]=c[1]; m.data[i+8]=c[2]; i+=9;
      if (!uv) continue;
      const u=.5+p[axis===0?2:0], v=.5+p[axis===1?2:1];
      uv[j++]=affine?affine[0]*u+affine[1]*v+affine[2]:u;
      uv[j++]=affine?affine[3]*u+affine[4]*v+affine[5]:v;
      uv[j++]=33+key%32;
    }
  }
  if (uv) appendMaterialUV(m.data,start,uv);
}
function burst(x, y, z, c, n = 7, surface = null) {
  if (cfg.effects === false) return;
  const count = Math.max(0, Math.min(n, cosmeticParticleLimit() - particles.length));
  for (let i = 0; i < count; i++)
    particles.push({
      x,
      y,
      z,
      vx: rand(-2.7, 2.7),
      vy: rand(0.5, 4),
      vz: rand(-2.7, 2.7),
      life: rand(0.22, 0.65),
      c, surface,
      size: rand(0.045, 0.13)
    });
}
// Бюджет тільки відображення: власні й близькі траєкторії важливіші за далекі.
const MAX_TRACERS = 192;
function tracerPriority(x, y, z, a, b, c, source, distance) {
  if (player && source === player) return 2;
  if (!player || ![player.x, player.y, player.z].every(Number.isFinite)) return 0;
  const dx = a - x, dy = b - y, dz = c - z;
  const py = player.y + 0.85;
  const t = Math.max(0, Math.min(1, ((player.x-x)*dx + (py-y)*dy + (player.z-z)*dz) / (distance*distance)));
  return Math.hypot(player.x-x-dx*t, py-y-dy*t, player.z-z-dz*t) <= 16 ? 1 : 0;
}
function line(
  x,
  y,
  z,
  a,
  b,
  c,
  color = [1, 0.78, 0.31],
  source = null,
  shotSlot = 1,
  shotSpawn = source?.spawn
) {
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z) ||
      !Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(c)) return;
  const distance = Math.hypot(a - x, b - y, c - z);
  if (distance < 0.05) return;
  const duration = Math.max(0.09, distance / 520 + 0.045);
  const priority = tracerPriority(x, y, z, a, b, c, source, distance);
  if (tracers.length >= MAX_TRACERS) {
    let victim = -1, lowest = priority;
    for (let i = 0; i < tracers.length; i++) {
      const rank = tracers[i].priority ?? 0;
      if (rank <= lowest && (victim < 0 || rank < lowest)) {
        victim = i; lowest = rank;
        if (rank === 0) break;
      }
    }
    if (victim < 0) return;
    tracers.splice(victim, 1);
  }
  tracers.push({ x, y, z, a, b, c, color, life: duration, duration, source, shotSlot, shotSpawn, priority });
}
// Бій і полігон використовують однакові візуальні ефекти. Ущільнюємо живі списки на місці, зберігаючи порядок оновлення й малювання.
function tickCombatParticles(dt) {
  let live = 0;
  for (let i = 0; i < particles.length; i++) {
    const a = particles[i];
    a.life -= dt;
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.z += a.vz * dt;
    a.vy -= 9 * dt;
    if (a.life > 0) particles[live++] = a;
  }
  particles.length = live;
  live = 0;
  for (let i = 0; i < tracers.length; i++) {
    const a = tracers[i];
    a.life -= dt;
    if (a.life > 0) tracers[live++] = a;
  }
  tracers.length = live;
}
