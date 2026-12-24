// Підбирання запасів і статистика матчу.
'use strict';

const localMatchStatistics = {
  player: null,
  packs: [],
  shots: 0,
  hits: 0,
  damage: 0,
  ammoPicked: 0,
  healthPicked: 0,
  startXP: 0,
  done: false,
  hitShot: false,
  inShot: false
};
function matchStatsText(uk, en) {
  return gameText(en, uk);
}
function packFloor(x, z) {
  x = Math.floor(x) + 0.5;
  z = Math.floor(z) + 0.5;
  for (let y = TERRAIN_SURFACE_HEIGHT; y < H - 2; y++)
    if (get(Math.floor(x), y - 1, Math.floor(z)) && !collides(x, y, z, 0.31, 1.05)) return { x, y, z };
  return null;
}
function placePack(x, z, kind, team = null) {
  for (let r = 0; r <= 3; r++) {
    for (let dz = -r; dz <= r; dz++)
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        let p = packFloor(x + dx, z + dz);
        if (!p || p.y > 3 || localMatchStatistics.packs.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 1.1)) continue;
        localMatchStatistics.packs.push({ ...p, kind, team, ready: 0, period: kind === 'ammo' ? 15 : 20 });
        return true;
      }
  }
  return false;
}
function resetMatch() {
  resetBattleExperience();
  Object.assign(localMatchStatistics, {
    player,
    packs: [],
    shots: 0,
    hits: 0,
    damage: 0,
    ammoPicked: 0,
    healthPicked: 0,
    startXP: xp,
    done: false,
    hitShot: false,
    inShot: false
  });
  if (netActive || modeIndex === TRAINING_MODE_ID) return;
  for (let t = 0; t < (modeIndex === 3 ? 1 : modes[modeIndex].teams); t++) {
    let [x, z] = bases[t];
    placePack(x + 2, z, 'ammo', t);
    placePack(x - 2, z, 'health', t);
  }
  if (modeIndex !== 3) {
    for (let [x, z] of [
      [N / 2 - 10, N / 2],
      [N / 2 + 10, N / 2]
    ])
      placePack(x, z, 'ammo');
    for (let [x, z] of [
      [N / 2, N / 2 - 10],
      [N / 2, N / 2 + 10]
    ])
      placePack(x, z, 'health');
  }
}
const startBeforeMatchStats = start;
start = function () {
  startBeforeMatchStats();
  resetMatch();
};
const startNet = startOnline;
startOnline = function (m) {
  const result = startNet(m);
  resetMatch();
  return result;
};
function collect(p, e) {
  if (
    e.dead ||
    Math.abs(e.y - p.y) > 0.75 ||
    Math.hypot(e.x - p.x, e.z - p.z) > 1.2 ||
    p.ready > matchElapsed ||
    (p.team !== null && e.team !== p.team)
  )
    return false;
  if (p.kind === 'ammo') {
    if (e === player) {
      let old = reserve[0] + reserve[1];
      reserve[0] = Math.min(getLocalMagazineCapacity(0) * 4, reserve[0] + getLocalMagazineCapacity(0) * 2);
      reserve[1] = Math.min(sideAmmo(ownedEquipmentState.side).reserve, reserve[1] + getLocalMagazineCapacity(1) * 2);
      let n = reserve[0] + reserve[1] - old;
      if (n <= 0) return false;
      localMatchStatistics.ammoPicked += n;
      notice(matchStatsText('БОЄПРИПАСИ +', 'AMMO +') + n, 1.1);
    } else {
      if (e.zombie || !classes[e.role]) return false;
      let cap = classes[e.role].cap * 3;
      if (e.spare >= cap) return false;
      e.spare = Math.min(cap, e.spare + classes[e.role].cap * 2);
    }
  } else {
    let cap = e === player ? classDef.hp : e.maxHp || 100;
    if (e.hp >= cap || e.zombie) return false;
    let add = Math.min(35, cap - e.hp);
    e.hp += add;
    if (e === player) {
      localMatchStatistics.healthPicked += add;
      notice(matchStatsText('ЗДОРОВ’Я +', 'HEALTH +') + Math.round(add), 1.1);
    }
  }
  p.ready = matchElapsed + p.period;
  if (e === player) sound(p.kind === 'ammo' ? 'equip' : 'heal', 0.8);
  else spatial(p.kind === 'ammo' ? 'equip' : 'heal', e, 0.4);
  return true;
}
function updateMatchPickupPacks() {
  for (let p of localMatchStatistics.packs) {
    if (p.ready > matchElapsed) continue;
    if (!get(Math.floor(p.x), p.y - 1, Math.floor(p.z)) || collides(p.x, p.y, p.z, 0.26, 0.5)) {
      let f = packFloor(p.x, p.z);
      if (!f || f.y > 3) continue;
      Object.assign(p, f);
    }
    for (let e of [player, ...bots]) if (collect(p, e)) break;
  }
}

const fireBeforeMatchStats = fire;
fire = function () {
  if (netActive || !player || player.dead || slot > 2) return fireBeforeMatchStats();
  let old = mag[slot - 1];
  localMatchStatistics.hitShot = false;
  localMatchStatistics.inShot = true;
  try {
    return fireBeforeMatchStats();
  } finally {
    localMatchStatistics.inShot = false;
    if (mag[slot - 1] < old) {
      localMatchStatistics.shots++;
      if (localMatchStatistics.hitShot) localMatchStatistics.hits++;
    }
  }
};
registerDamageLayer(
  'battle-tactics-stats',
  (hurtBeforeMatchStats) =>
    function (e, d, a) {
      let before = e.hp,
        valid = !netActive && a === player && e !== player && !e.dead;
      let v = hurtBeforeMatchStats(e, d, a);
      if (valid && e.hp < before) {
        localMatchStatistics.damage += Math.max(0, before - Math.max(0, e.hp));
        if (localMatchStatistics.inShot) localMatchStatistics.hitShot = true;
      }
      return v;
    }
);
const updateBeforeMatchStats = update;
update = function (dt) {
  if (state === 'end' && !netActive) return;
  updateBeforeMatchStats(dt);
  if (netActive || !player || state === 'end') {
    return;
  }
  if (localMatchStatistics.player !== player) resetMatch();
  updateMatchPickupPacks();
};

const uploadBeforeMatchStats = upload;
upload = function (m) {
  if (m === dynamic && !netActive && ['play', 'chat', 'pause', 'end'].includes(state) && player) {
    for (let p of localMatchStatistics.packs) {
      if (
        p.ready > matchElapsed ||
        dist(p, player) > 32 ||
        !get(Math.floor(p.x), p.y - 1, Math.floor(p.z)) ||
        collides(p.x, p.y, p.z, 0.26, 0.5)
      )
        continue;
      appendBattleItemModel(m, p.kind, p.x, p.y, p.z);
    }
  }
  return uploadBeforeMatchStats(m);
};
