// Постріл, сухий спуск, попадання та витрата боєприпасів.

'use strict';

let isDryFireHeld = false;
function playDryFireFeedback() {
  if (slot === 1 || slot === 2) getWeaponDefinition(slot === 1 ? classDef?.gun : ownedEquipmentState.side)?.dryFire?.();
}
function fire() {
  if (slot === 5) return; // Застарілий слот аптечки не є бойовою дією.
  if (slot === 1 || slot === 2) {
    const selected = getWeaponDefinition(slot === 1 ? classDef?.gun : ownedEquipmentState.side);
    return selected?.fire?.();
  }
  if (isMelee(slot) && !player.zombie) {
    const id = slot === 7 ? 'bx06' : Object.hasOwn(meleeProfiles, knifeChoice) ? knifeChoice : 'bx01';
    return getWeaponDefinition(id).attack();
  }
  if (isLocalPlayerSprinting() && slot === 8) return;
  if (cool > 0 || reload > 0 || player.dead || weaponBlocked(player, slot)) return;
  let p = player,
    d = dir(p.yaw, p.pitch),
    eye = p.y + eyeHeight(p);
  let r = ray(
    p.x,
    eye,
    p.z,
    ...d,
    slot === 3
      ? 7
      : isMelee(slot)
        ? meleeRules(slot, p.zombie, knifeChoice).range
        : getLocalWeaponStats(slot - 1).range
  );
  if (slot === 3) return;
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
  if (isMelee(slot)) {
    const rules = meleeRules(slot, p.zombie, knifeChoice);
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
}
