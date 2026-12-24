// Власні винятки поведінки цього типу об'єкта.
'use strict';
const vx91Behavior = {
  "damageForHit": function (zone, target, distance = 0) {
    const gun = 'VX91';
    if (gun === 'VX91' && !target?.zombie) {
      const protectedHead = zone === 'head' && target?.helmetCharges > 0,
        protectedBody =
          ['chest', 'abdomen', 'body', 'torso'].includes(zone) &&
          target?.vestType === 'heavy' &&
          target?.armor > 0;
      return protectedHead || protectedBody ? 99 : Math.max(100, Math.ceil((target?.hp || 100) / 0.55) + 2);
    }
    const base = this.damage * (gun === 'VX90' ? 1 : 1.1),
      range = this.range,
      fall = Math.max(0.7, 1 - (0.3 * Math.max(0, distance / range - 0.35)) / 0.65);
    if (target?.zombie && target.maxHp >= 3000)
      return gun === 'VX90' ? 600 : Math.round(base * (zone === 'head' ? 2 : 1));
    let d = Math.round(
      base * ({ head: 1.65, chest: 1, abdomen: 0.94, arm: 0.76, leg: 0.78 }[zone] || 1) * fall
    );
    if (gun === 'VX90' && ['head', 'chest'].includes(zone) && !(target?.armor > 0)) return 100;
    return Math.min(gun === 'VX90' ? 100 : 90, d);
  },
  "fire": function () {
    if (!netActive && !shopEconomy.premium.active) return;
    if (isLocalPlayerSprinting()) return;
    if (cool > 0 || reload > 0 || player.dead || weaponBlocked(player, 1)) return;
    let p = player,
      d = dir(p.yaw, p.pitch),
      eye = p.y + eyeHeight(p);
    if (mag[0] > 0) {
      let moving = isActorMovingForSpread(p, !!(keys.KeyW || keys.KeyS || keys.KeyA || keys.KeyD));
      d = bulletDir(
        p.yaw,
        p.pitch,
        calculateLocalWeaponSpread(
          'VX91',
          p,
          matchElapsed,
          moving,
          aim,
          moving && p.sprint104 && !aim && !(p.crouchAmount > 0.05)
        )
      );
    }
    let r = ray(
      p.x,
      eye,
      p.z,
      ...d,
      getLocalWeaponStats(0).range
    );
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
    const i = 0;
    if (mag[i] <= 0) {
      this.dryFire();
      cool = 0.24;
      if (cfg.autoReload !== false) beginReload();
      return;
    }
    mag[i]--;
    applyLocalWeaponRecoil('VX91', p, matchElapsed);
    cool = getLocalWeaponStats(0).rate;
    recoil = Math.min(0.22, recoil + 0.1);
    sound('shot', 1, 'VX91');
    const origin = [p.x, eye, p.z],
      ordnance = projectileHit(
        grenadesVisual.filter((g) => !g.pendingPayment130),
        origin,
        d,
        best
      ),
      corpse = findCombatBodyHit(origin, d, ordnance?.t ?? best);
    if (corpse) {
      best = corpse.t;
      target = null;
      reactBody(corpse.body, corpse.point, d, 0.055);
      if (cfg.bloodEffects !== false)
        burst(...corpse.point.p, corpse.body.zombie ? [0.3, 0.5, 0.18] : [0.72, 0.035, 0.045], 6);
    } else if (ordnance) {
      best = ordnance.t;
      target = null;
      ordnance.g.shot29 = true;
    }
    if (corpse || ordnance) {
    } else if (target && target.team === p.team) {
      friendlyImpact(target, p, impact.zone);
    } else if (target && shieldLeft(target) > 0) {
    } else if (target) {
      hitContext = {
        gun: 'VX91',
        head: impact.zone === 'head',
        zone: impact.zone
      };
      try {
        hurt(
          target,
          calculateLocalWeaponDamage(
            'VX91',
            impact.zone,
            target,
            impact.t
          ),
          p
        );
      } finally {
        hitContext = null;
      }
    } else if (r.a !== undefined && get(r.a, r.b, r.c)) {
      if (typeof playTerrainBulletImpactAudio === 'function')
        playTerrainBulletImpactAudio(
          [p.x, eye, p.z],
          [p.x + d[0] * best, eye + d[1] * best, p.z + d[2] * best],
          get(r.a, r.b, r.c)
        );
      burst(
        p.x + d[0] * best,
        eye + d[1] * best,
        p.z + d[2] * best,
        terrainFxColor(get(r.a, r.b, r.c), r.b),
        4, terrainChipSurface(get(r.a, r.b, r.c), r.b)
      );
      if (r.b > 0 && canDamageTerrainAt(r.a, r.b, r.c)) {
        let k = idx(r.a, r.b, r.c),
          hp =
            (voxelDamage.get(k) || 0) +
            firearmBlockDamage('VX91', get(r.a, r.b, r.c), r.t);
        voxelDamage.set(k, hp);
        if (hp >= blockHP(get(r.a, r.b, r.c))) {
          const material = get(r.a, r.b, r.c);
          set(r.a, r.b, r.c, 0);
          dirty = true;
          terrainBreakFx(r.a, r.b, r.c, material);
        }
      }
    }
    if (studioRangeSession) studioRangeImpact(r, origin, d);
    if (best > 0.05)
      line(p.x, eye, p.z, p.x + d[0] * best, eye + d[1] * best, p.z + d[2] * best, undefined, p, slot);
    if (cfg.autoReload !== false && mag[i] === 0 && reserve[i] > 0) beginReload();
  }
};
