// Частинки пострілів і вибухів.

'use strict';
// Лише косметика: уламки світу не змінюють зіткнення вокселів, інвентар чи мережевий стан.
const terrainDust = [];
function terrainBreakFx(x, y, z, t, explosive = false, origin = null) {
  if (cfg.effects === false || !diggable(t) || ![x, y, z].every(Number.isFinite)) return;
  const p = [x + 0.5, y + 0.5, z + 0.5],
    color = terrainFxColor(t, y), surface = terrainChipSurface(t, y);
  if (!explosive) burst(...p, color, 7, surface);
  if (typeof player !== 'undefined' && player && Math.hypot(p[0] - player.x, p[2] - player.z) > 48) return;
  if (!explosive || terrainDust.length < 6) {
    if (terrainDust.length >= 18) terrainDust.shift();
    terrainDust.push({
      p,
      born: performance.now(),
      color: color.map((v) => Math.round(255 * clamp(v * 0.68 + 0.18, 0, 1)))
    });
  }
  // Окремий бюджет косметики; не витісняємо ефекти шолома чи тіла.
  if (typeof combatParticleEffects === 'undefined' || combatParticleEffects.length >= 76) return;
  const used = combatParticleEffects.reduce((n, f) => n + Number(!!f.terrainChunk305), 0),
    count = Math.min(explosive ? 1 : 3, 24 - used, 76 - combatParticleEffects.length);
  for (let i = 0; i < count; i++) {
    const angle = rand(0, Math.PI * 2),
      size = rand(0.095, 0.18),
      spread = explosive ? 2.6 : 1.7;
    const q = [p[0] + rand(-0.13, 0.13), p[1] + rand(-0.12, 0.16), p[2] + rand(-0.13, 0.13)];
    const dx = origin ? p[0] - origin[0] : 0,
      dz = origin ? p[2] - origin[2] : 0,
      n = Math.hypot(dx, dz) || 1;
    const f = fxPart(
      ...q,
      size,
      size * rand(0.7, 1),
      size * rand(0.72, 1),
      color,
      Math.cos(angle) * spread + dx / n,
      rand(1.4, 3.1),
      Math.sin(angle) * spread + dz / n
    );
    f.terrainChunk305 = true;
    f.terrainSurface = surface;
    f.life = rand(1.25, 2.1);
    f.omega237 = [rand(-5, 5), rand(-6, 6), rand(-5, 5)];
  }
}
function addParticle(p) {
  if (particles.length < cosmeticParticleLimit()) particles.push(p);
}
function blastParticles(g) {
  if (cfg.effects === false || ![g.x, g.y, g.z].every(Number.isFinite)) return;
  const spec = heavyTypes[g.kind] || mineTypes[g.kind] || grenadeTypes[g.kind],
    scale = clamp((spec?.terrain || 3.4) / 3.6, 0.72, 1.35),
    pulse = g.kind === 'qx03' || g.kind === 'gx03';

  if (typeof blastCloud === 'function') blastCloud(g, scale, pulse);
}
function blastDebris(x, y, z, t, origin) {
  recordBlastBlock(x, y, z, origin);
  if (cfg.effects === false || !diggable(t)) return;
  terrainBreakFx(x, y, z, t, true, origin);
  const color = terrainFxColor(t, y), surface = terrainChipSurface(t, y),
    dx = x + 0.5 - (origin?.[0] ?? x + 0.5),
    dy = y + 0.5 - (origin?.[1] ?? y + 0.5),
    dz = z + 0.5 - (origin?.[2] ?? z + 0.5),
    d = Math.hypot(dx, dy, dz) || 1;

  for (let i = 0; i < 4; i++)
    addParticle({
      x: x + 0.5 + rand(-0.26, 0.26),
      y: y + 0.5 + rand(-0.26, 0.26),
      z: z + 0.5 + rand(-0.26, 0.26),
      vx: (dx / d) * 3.2 + rand(-1.7, 1.7),
      vy: Math.max(0.25, (dy / d) * 2) + rand(1, 3.6),
      vz: (dz / d) * 3.2 + rand(-1.7, 1.7),
      life: rand(0.38, 0.85),
      size: rand(0.075, 0.19),
      c: color, surface
    });
}
function flashBurst(g) {
  if ([g.x, g.y, g.z].every(Number.isFinite)) blastCloud({ ...g, kind: 'gx02' }, 1, false);
}
function blood(e, amount, zone, source) {
  if (cfg.bloodEffects === false) return;
  if (
    cfg.effects === false ||
    !e ||
    !Number.isFinite(amount) ||
    amount <= 0 ||
    ![e.x, e.y, e.z].every(Number.isFinite)
  )
    return;
  let y =
      e.y +
      (zone === 'head' ? 1.56 : zone === 'leg' ? 0.45 : zone === 'arm' ? 1.15 : 1.13) -
      0.35 * (e.crouchAmount || 0),
    dx = (source?.x ?? player?.x ?? e.x) - e.x,
    dz = (source?.z ?? player?.z ?? e.z) - e.z,
    len = Math.hypot(dx, dz) || 1;
  dx /= len;
  dz /= len;
  let n = Math.min(22, 9 + Math.ceil(amount / 5));
  for (let i = 0; i < n; i++) {
    if (particles.length >= 420) particles.shift();
    addParticle({
      x: e.x + dx * 0.3 + rand(-0.13, 0.13),
      y: y + rand(-0.1, 0.15),
      z: e.z + dz * 0.3 + rand(-0.13, 0.13),
      vx: dx * 1.7 + rand(-1.6, 1.6),
      vy: rand(0.9, 3.1),
      vz: dz * 1.7 + rand(-1.6, 1.6),
      life: rand(0.38, 0.72),
      size: rand(0.055, 0.105),
      c: e.zombie ? [0.32, 0.51, 0.19] : [rand(0.66, 0.93), 0.035, 0.045],
      hitFx: true
    });
  }
}
function friendlyImpact(
  target,
  source,
  zone,
  melee = false,
  helmet = !!target?.helmet && zone === 'head',
  armor = !!target?.armor && ['chest', 'abdomen'].includes(zone)
) {
  if (!target || ![target.x, target.y, target.z].every(Number.isFinite)) return;
  playCharacterImpact(target, source, zone, helmet, false, armor, melee);

  blood(target, melee ? 35 : 30, zone, source);
}
function receivedHit(hp, armor) {
  if (hp > 0) {
    damageFlash = Math.max(damageFlash, 0.65);
    if (cfg.effects !== false) {
      const el = $('damage');
      el.classList.add('hpHit');
      el.style.opacity = '.95';
    }
  } else if (armor > 0) {
    damageFlash = Math.max(damageFlash, 0.22);
    $('damage').classList.remove('hpHit');
  }
}
registerDamageLayer(
  'combat-particles',
  (hurtCombatParticles) =>
    function (e, d, a) {
      let hp = e?.hp,
        armor = e?.armor,
        helmet = e?.helmet,
        charges = e?.helmetCharges,
        live = e && !e.dead,
        ctx = hitContext;
      let r = hurtCombatParticles(e, d, a);
      if (!netActive && live) {
        let loss = Math.max(0, hp - e.hp) || 0,
          absorbed = Math.max(0, armor - e.armor) || 0;
        const helmetHit =
            !!helmet &&
            (ctx?.zone === 'head' || ctx?.head === true) &&
            (!e.helmet ||
              (Number.isFinite(e.helmetCharges) &&
                e.helmetCharges < (Number.isFinite(charges) ? charges : Infinity))),
          broken = helmetHit && !e.helmet;
        if (helmetHit) absorbed = Math.max(1, absorbed);
        if ((loss > 0 || absorbed > 0) && ctx?.gun !== 'blast' && ctx?.gun !== 'FALL')
          playCharacterImpact(
            e,
            a,
            ctx?.zone,
            helmetHit,
            broken,
            absorbed > 0,
            ['KNIFE', 'SHOVEL'].includes(ctx?.gun)
          );
        if (e === player) receivedHit(loss, absorbed);
        else if (loss > 0 || absorbed > 0) {
          blood(e, Math.max(loss, absorbed), ctx?.zone, a);
        }
      }
      return r;
    }
);
const eventCombatParticles = netEvent;
netEvent = function (e) {
  if (e.type === 'friendlyHit') {
    const t = e.target === myId ? player : findRemoteActor(e.target) || { x: e.x149, y: e.y149, z: e.z149 },
      a = e.source === myId ? player : findRemoteActor(e.source);
    friendlyImpact(t, a, e.zone, e.melee1167, !!e.helmetHit, !!e.armorHit135);
    return;
  }
  if (e.type === 'hit') {
    let target = e.target === myId ? player : findRemoteActor(e.target) || { x: e.x149, y: e.y149, z: e.z149 },
      a = e.source === myId ? player : findRemoteActor(e.source),
      hp = Math.max(0, Number(e.hpDamage149) || 0),
      armor = e.armorHit135 || e.helmetHit ? 1 : 0;
    if (e.target === myId) receivedHit(hp, armor);
    else if (hp > 0 || armor) {
      blood(target, Math.max(hp, armor ? 12 : 0), e.zone, a);
    }
  }
  if (e.type === 'kill' && e.target === myId && e.source === myId) {
    const a = { ...e, source: null };
    return eventCombatParticles(a);
  }
  let flash = damageFlash,
    r = eventCombatParticles(e);
  if (e.type === 'hit' && e.target === myId) damageFlash = Math.max(flash, damageFlash);
  return r;
};
