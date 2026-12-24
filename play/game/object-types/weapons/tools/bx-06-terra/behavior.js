// Власні винятки поведінки цього типу об'єкта.
'use strict';
const bx06Behavior = {
  "attack": function () {
  if (cool > 0 || reload > 0 || player.dead || weaponBlocked(player, slot)) return;
  let p = player,
    d = dir(p.yaw, p.pitch),
    eye = p.y + eyeHeight(p);
  let r = ray(p.x, eye, p.z, ...d, this.melee[0]);
  let max = r.t,
    impact = firstHit(
      bots.filter((e) => e !== p),
      [p.x, eye, p.z],
      d,
      max,
      p.team
    ),
    target = impact?.e || null,
    best = impact?.t ?? max;
  const [range, coolTime, damage, block] = this.melee;
    const rules = {range, cool: coolTime, damage, block, gun: slot === 7 ? 'SHOVEL' : 'KNIFE', sound: 'dig125'};
  knifeAt = performance.now();
  sound(rules.sound, 1, knifeChoice.toUpperCase());
  cool = rules.cool;
  const hitMineResult = projectileHit(
    grenadesVisual.filter((g) => isMine(g.kind)),
    [p.x, eye, p.z],
    d,
    best
  );
  if (hitMineResult) {
    hitMineResult.g.shot29 = true;
    return;
  }
  if (target && target.team === p.team) {
    friendlyImpact(target, p, impact.zone, true);
  } else if (target) {
    hitContext = { gun: slot === 7 ? 'SHOVEL' : 'KNIFE' };
    try {
      hurt(target, rules.damage, p);
    } finally {
      hitContext = null;
    }
  } else if (
    (r = meleeTerrainRay(get, [p.x, eye, p.z], d, rules, p.zombie)).a !== undefined &&
    get(r.a, r.b, r.c)
  ) {
    let t = get(r.a, r.b, r.c),
      k = idx(r.a, r.b, r.c),
      hp = (voxelDamage.get(k) || 0) + digDamage(slot, t, knifeChoice),
      start = [p.x, eye, p.z],
      end = r.point280 || start.map((v, i) => v + d[i] * r.t);
    if (r.b <= 0 || !canDamageTerrainAt(r.a, r.b, r.c, t)) {
      meleeBlockChips(start, end, t, r.b);
      sound('blockHit137', 0.62, impactMaterial(t, r.b));
      return;
    }
    if (hp >= blockHP(t)) {
      set(r.a, r.b, r.c, 0);
      dirty = true;
      terrainBreakFx(r.a, r.b, r.c, t);
      blocksLeft = Math.min(getClassEquipmentKit(equipped).blocks, blocksLeft + 1);
      sound('break122', 0.85, impactMaterial(t, r.b));
    } else {
      voxelDamage.set(k, hp);
      meleeBlockChips(start, end, t, r.b);
      sound('blockHit137', 0.62, impactMaterial(t, r.b));
    }
  }
  return;
}
};
if (typeof module !== "undefined" && module.exports) module.exports = bx06Behavior;
