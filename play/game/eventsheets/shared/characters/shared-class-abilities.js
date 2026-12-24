// Параметри здібностей класів і правила їх застосування.
'use strict';

const classAbility = Object.fromEntries(Object.entries(classDefinitions).map(([id, c]) => [id, c.ability]));
function survivalClass() {
  return {cls: combatClasses.assault.weapons[0], helmet: false, vest: false, armor: 0};
}
function roleKey(k) {
  return Object.hasOwn(combatClasses, k) ? k : weaponRole.get(k) || 'assault';
}
function classTarget(p, actors, range, enemy, valid, see) {
  let best = null,
    score = Infinity;
  for (const q of actors) {
    if (!q || q === p || q.dead || q.awaitingDeployment || q.zombie || (q.team !== p.team) !== enemy || !valid(q))
      continue;
    let dx = q.x - p.x,
      dz = q.z - p.z,
      dy = q.y - p.y,
      d = Math.hypot(dx, dy, dz);
    if (d > range || d < 0.05 || !see(p, q)) continue;
    let dot = (dx * Math.sin(p.yaw || 0) - dz * Math.cos(p.yaw || 0)) / Math.max(0.01, Math.hypot(dx, dz));
    if (dot < (enemy ? 0.94 : 0.3)) continue;
    let k = d + (1 - dot) * range;
    if (k < score) {
      score = k;
      best = q;
    }
  }
  return best;
}

function abilityRefill(current, maximum, amount) {
  return Math.max(current, Math.min(maximum, current + amount));
}
// Маршрутизація вводу та подій; правила цілі й дії визначені у власному файлі класу.
function classPlan(p, role, actors, see, gear) {
  if (!p || p.dead || p.awaitingDeployment || p.zombie || !Object.hasOwn(classDefinitions, role)) return null;
  return classDefinitions[role].plan(p, actors, see, gear);
}
function classAction(p, role, actors, see, gear) {
  if (!p || p.ability95 > 0 || !Object.hasOwn(classDefinitions, role)) return null;
  const q = classPlan(p, role, actors, see, gear);
  if (!q) return null;
  const def = classDefinitions[role], amount = def.apply(p, q, gear);
  p.ability95 = def.ability.cool;
  return { kind: role, target: q, amount };
}
function decaySpots(a, dt) {
  if (Array.isArray(a.teamSpotTimers))
    for (let i = 0; i < 4; i++) a.teamSpotTimers[i] = Math.max(0, (a.teamSpotTimers[i] || 0) - dt);
}
function spotted(a, team) {
  return Array.isArray(a.teamSpotTimers) ? a.teamSpotTimers[team] > 0 : a.spottingTeam === team && a.spotTimeRemaining > 0;
}
