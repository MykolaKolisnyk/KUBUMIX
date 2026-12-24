// Вибір доступного предмета під прицілом.
'use strict';
function lootTarget(actor, drops, blocked) {
  if (!actor || actor.dead || actor.awaitingDeployment || actor.zombie) return null;
  const o = [actor.x, actor.y + eyeHeight(actor), actor.z],
    d = bulletDir(actor.yaw, actor.pitch || 0, [0, 0]);
  let best = null,
    score = Infinity;
  for (const w of drops) {
    if (!w.loot29 || w.life <= 0) continue;
    const v = w.p.map((x, i) => x - o[i]),
      len = Math.hypot(...v),
      t = v.reduce((a, x, i) => a + x * d[i], 0),
      off = Math.sqrt(Math.max(0, len * len - t * t));
    if (
      len > 2.75 ||
      t < 0 ||
      off > 0.47 ||
      blocked(
        o,
        v.map((x) => x / Math.max(0.001, len)),
        len
      )
    )
      continue;
    const k = off + len * 0.04;
    if (k < score) {
      score = k;
      best = w;
    }
  }
  return best;
}
