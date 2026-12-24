// Інтерполяція, екстраполяція, поза, перезарядка та безпечна корекція інших гравців.

'use strict';

function validRemoteReload(s, slot) {
  return s && s.equipmentSlot === slot && s.reloadSlot === slot - 1 && s.reloadRemaining > 0 && s.reloadTotal > 0;
}
function sampleReload(s0, s1, t, slot) {
  const a = validRemoteReload(s0, slot),
    b = validRemoteReload(s1, slot);
  if (!a) {
    if (!b || s0 === s1 || s0?.equipmentSlot !== slot || s1.t <= s0.t) return null;
    const total = s1.reloadTotal,
      start = s1.t - (total - s1.reloadRemaining) * 1000;
    if (t < Math.max(start, s0.t)) return null;
    return { left: Math.min(total, s1.reloadRemaining + Math.max(0, s1.t - t) / 1000), total };
  }
  let left = s0.reloadRemaining;
  if (b && s1 !== s0 && s1.t > s0.t && s1.reloadTotal === s0.reloadTotal && s1.reloadRemaining <= left) {
    const f = clamp((t - s0.t) / Math.max(0.01, s1.t - s0.t), 0, 1);
    left += (s1.reloadRemaining - left) * f;
  } else left -= clamp((t - s0.t) / 1000, 0, 0.35);
  return left > 0 ? { left: Math.min(left, s0.reloadTotal), total: s0.reloadTotal } : null;
}

function remoteBufferDelay() {
  return clamp(intervalBattleHud * 1.5 + jitterBattleHud * 2.35, 45, 180);
}
function remoteClock(previous, now, delay, dt) {
  const wanted = now - delay;
  if (previous === null || wanted - previous > 250) return wanted;
  const ms = clamp(dt, 0, 0.1) * 1000,
    delta = wanted - previous - ms;

  const step = ms * clamp(1 + delta * 0.006, 0.32, 1.25);
  return Math.max(previous, Math.min(now - 32, previous + step));
}
// Одна пара незмінних знімків має однакову швидкість для всіх проміжних
// кадрів екстраполяції. Кеш належить конкретному робочому буферу гравця.
function remoteAhead(q, t, cache = null) {
  if (q.length < 2) return null;
  const a = q[q.length - 2],
    b = q[q.length - 1],
    span = b.t - a.t;
  if (t <= b.t || span < 15 || span > 160) return null;
  let vx, vz, speed, vy;
  if (cache && cache.a === a && cache.b === b) {
    vx = cache.vx; vz = cache.vz; speed = cache.speed; vy = cache.vy;
  } else {
    vx = ((b.x - a.x) * 1000) / span;
    vz = ((b.z - a.z) * 1000) / span;
    speed = Math.hypot(vx, vz);
    vy = Number.isFinite(b.vy152) ? b.vy152 : ((b.y - a.y) * 1000) / span;
    if (cache) {
      cache.a = a; cache.b = b; cache.vx = vx; cache.vz = vz; cache.speed = speed; cache.vy = vy;
    }
  }
  if (speed > 8.5 || !Number.isFinite(vy) || (speed < 0.035 && Math.abs(vy) < 0.15)) return null;
  const elapsed = Math.min(85, t - b.t),
    extra = (elapsed - (elapsed * elapsed) / 170) / 1000;
  const vertical = Math.abs(vy) > 0.15 && Math.abs(vy) < 38 ? clamp(vy * extra, -0.65, 0.4) : 0;
  const out = cache ? cache.pos : {};
  out.x = b.x + vx * extra; out.y = b.y + vertical; out.z = b.z + vz * extra;
  return out;
}

function remoteSample(q, t, collision, result) {
  const end = q.length - 1;
  let i = -1;
  if (t <= q[end].t) {
    let lo = 0,
      hi = end;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (q[mid].t < t) lo = mid + 1;
      else hi = mid;
    }
    i = lo;
  }
  const s0 = i < 0 ? q[end] : q[Math.max(0, i - 1)],
    s1 = i < 0 ? s0 : q[i];
  const f = s1.t === s0.t ? 0 : clamp((t - s0.t) / (s1.t - s0.t), 0, 1);
  const pos = result.pos;
  pos.x = s0.x + (s1.x - s0.x) * f;
  pos.y = s0.y + (s1.y - s0.y) * f;
  pos.z = s0.z + (s1.z - s0.z) * f;
  const crouch = s0.crouch + (s1.crouch - s0.crouch) * f,
    h = 1.72 - 0.45 * crouch;

  // Для нерухомої цілі обидві позиції однакові: виправляти перетин стіни
  // вздовж нульового відрізка неможливо, тому не читаємо блоки світу даремно.
  const moved = pos.x !== s0.x || pos.y !== s0.y || pos.z !== s0.z;
  if (i >= 0 && s0 !== s1 && f > 0 && f < 1 && moved && collision(pos.x, pos.y, pos.z, 0.29, h)) {
    const safe = result.safe381 || (result.safe381 = {});
    safe.x = s0.x; safe.y = s0.y; safe.z = s0.z;
    if (!collision(safe.x, safe.y, safe.z, 0.29, h)) {
      remoteSafeOffset(safe, pos, h, collision);
      Object.assign(pos, safe);
    }
  }
  const ahead = i < 0 ? remoteAhead(q, t, result.ahead381 || (result.ahead381 = {pos: {}})) : null;
  if (ahead) remoteSafeOffset(pos, ahead, h, collision);
  let vy =
    Number.isFinite(s0.vy152) && Number.isFinite(s1.vy152)
      ? s0.vy152 + (s1.vy152 - s0.vy152) * f
      : s1.t > s0.t
        ? clamp(((s1.y - s0.y) * 1000) / (s1.t - s0.t), -18, 9)
        : 0;
  if (i < 0) {
    const before = q.at(-2);
    if (!Number.isFinite(s0.vy152) && before && s0.t > before.t)
      vy = clamp(((s0.y - before.y) * 1000) / (s0.t - before.t), -18, 9);
    vy *= clamp(1 - (t - s0.t) / 85, 0, 1);
  }
  // Знімки після додавання в чергу не змінюються. На кожну пару
  // потрібно лише один раз обчислити коротку дугу повороту.
  if (result.s0 !== s0 || result.s1 !== s1) {
    const delta = s1.yaw - s0.yaw;
    result.yawDelta = Math.atan2(Math.sin(delta), Math.cos(delta));
  }
  result.crouch = crouch;
  result.s0 = s0;
  result.s1 = s1;
  result.yaw = s0.yaw + result.yawDelta * f;
  result.pitch = s0.pitch + (s1.pitch - s0.pitch) * f;
  result.vy = vy;
  result.late = i < 0;
  return result;
}

const remoteAxes = ['x', 'z', 'y'];
function remoteSafeOffset(pos, wanted, h, collision) {
  let blocked = false;
  for (const k of remoteAxes) {
    const d = wanted[k] - pos[k];
    if (Math.abs(d) < 0.001) continue;
    const count = Math.max(1, Math.ceil(Math.abs(d) / 0.16)),
      step = d / count;
    for (let j = 0; j < count; j++) {
      const x = pos.x + (k === 'x' ? step : 0),
        y = pos.y + (k === 'y' ? step : 0),
        z = pos.z + (k === 'z' ? step : 0);
      if (collision(x, y, z, 0.29, h)) {
        blocked = true;
        break;
      }
      pos[k] += step;
    }
  }
  return blocked;
}
function remotePresentation(track, t, dt, collision, decay = Math.exp(-clamp(dt, 0, 0.1) * 14)) {
  // Два незалежні буфери вибірки: відновлення старої позиції не
  // перезаписує поточну, а попередня видима поза залишається доступною.
  const work = track.work311 || (track.work311 = {
    sample: { pos: {} }, replacement: { pos: {} }, poses: [{}, {}], index: 0
  });
  const q = track.q,
    sample = remoteSample(q, t, collision, work.sample),
    latest = q.at(-1).t,
    prev = track.presentation;
  let ox = prev?.ox || 0,
    oy = prev?.oy || 0,
    oz = prev?.oz || 0,
    recovered = false,
    blocked = false;

  if (prev && prev.late && latest > prev.latest && t >= prev.t && t - prev.t < 250) {
    const repl = remoteSample(q, prev.t, collision, work.replacement).pos;
    const dx = prev.x - repl.x,
      dy = prev.y - repl.y,
      dz = prev.z - repl.z,
      len = Math.hypot(dx, dy, dz);
    if (len > 0.006 && len <= 1.25) {
      const k = Math.min(1, 0.55 / len);
      ox = dx * k;
      oy = clamp(dy * k, -0.32, 0.32);
      oz = dz * k;
      recovered = true;
    } else {
      ox = oy = oz = 0;
    }
  }
  ox *= decay;
  oy *= decay;
  oz *= decay;
  if (Math.abs(ox) + Math.abs(oy) + Math.abs(oz) < 0.004) ox = oy = oz = 0;
  const pos = sample.pos;
  if (ox || oy || oz) {
    const bx = pos.x,
      by = pos.y,
      bz = pos.z,
      wanted = work.wanted381 || (work.wanted381 = {});
    wanted.x = bx + ox; wanted.y = by + oy; wanted.z = bz + oz;
    blocked = remoteSafeOffset(pos, wanted, 1.72 - 0.45 * sample.crouch, collision);

    ox = pos.x - bx;
    oy = pos.y - by;
    oz = pos.z - bz;
  }
  const pose = work.poses[work.index ^= 1];
  pose.x = pos.x;
  pose.y = pos.y;
  pose.z = pos.z;
  pose.t = t;
  pose.latest = latest;
  pose.late = sample.late;
  pose.ox = ox;
  pose.oy = oy;
  pose.oz = oz;
  track.presentation = pose;
  sample.recovered = recovered;
  sample.blocked = blocked;
  return sample;
}
