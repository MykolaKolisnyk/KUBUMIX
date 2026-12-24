// Вибір безпечної точки появи персонажа.

'use strict';

function beginLocalSpawnDrop(a) {
  return beginSpawnDrop(a, (x, y, z, h) => collides(x, y, z, 0.29, h));
}
function activeLocalSpawnDrop(a) {
  return !!a?.spawnFallActive && !collides(a.x, a.y, a.z, 0.29, 1.72);
}
function safePosition(a) {
  if (!a || !Number.isFinite(a.x) || !Number.isFinite(a.y) || !Number.isFinite(a.z)) return false;
  return !collides(a.x, a.y, a.z, 0.3, 1.72) && collides(a.x, a.y - 0.09, a.z, 0.3, 1.72);
}
function spawnPoint(team, actor) {
  return localSpawnPosition(team, actor);
}
function resetSpawnPose(a, pos, yaw = spawnYaw(a.team)) {
  Object.assign(a, pos, { vy: 0, pitch: 0, yaw, actorMotionState: null, crouchAmount: 0,
    spawnFallActive: false, escapeMove119: null, fallStartHeight: null, fallDamage104: 0,
    moveVX295: 0, moveVZ295: 0, jumpHeld107: false });
}
function fixSpawn(a, force = false) {
  if (!a || (!force && (safePosition(a) || activeLocalSpawnDrop(a)))) return false;
  let pos = spawnPoint(a.team, a);
  if (!pos) return false;
  resetSpawnPose(a, pos);
  return true;
}
const spawnSafeSpawn = selectTeam;
selectTeam = function (t) {
  let r = spawnSafeSpawn(t);
  if (!netActive && state === 'play') {
    fixSpawn(player);
    for (let b of bots) fixSpawn(b);
  }
  return r;
};
const respawnSafeSpawn = respawn;
respawn = function () {
  let r = respawnSafeSpawn();
  if (!netActive) {
    fixSpawn(player);
    beginLocalSpawnDrop(player);
  }
  return r;
};
const updateSafeSpawn = update;
update = function (dt) {
  const before = firstPersonMotionState.phase,
    actor = player,
    x = actor?.x,
    z = actor?.z;
  let r = updateSafeSpawn(dt);
  if (actor && actor === player && !actor.dead && state === 'play') {
    const distance = Math.hypot(actor.x - x, actor.z - z);
    if (distance < 2.5) firstPersonMotionState.phase = before + distance * (Math.PI / 1.32);
    else firstPersonMotionState.phase = before;
  }
  return r;
};

let equipGuard = false;
const soundSafeSpawn = sound;
sound = function (type, ...args) {
  if (type === 'equip' && equipGuard) return;
  if (state === 'menu' || state === 'loading' || state === 'teamselect') return;
  return soundSafeSpawn(type, ...args);
};
const equipSafeSpawn = equip;
equip = function (n, ...args) {
  let old = slot;
  equipGuard = true;
  let r;
  try {
    r = equipSafeSpawn(n, ...args);
  } finally {
    equipGuard = false;
  }
  if (slot !== old && state === 'play' && player && !player.dead) {
    const kind =
      slot === 1
        ? classDef.gun
        : slot === 2
          ? ownedEquipmentState.side
          : slot === 3
            ? 'BLOCKS'
            : slot === 4
              ? String(knifeChoice || 'KNIFE').toUpperCase()
              : slot === 7
                ? 'BX06'
                : slot === 6
                  ? selectedGrenadeKind || 'GX01'
                  : slot === 8
                    ? selectedSpecialKind || 'SPECIAL'
                    : 'MEDKIT';
    sound('draw157', 0.77, kind);
  }
  return r;
};

const rootSafeSpawn = $('menu');
rootSafeSpawn.classList.add('simple');
const footerSafeSpawn = syncFooter;
syncFooter = function () {
  const r = footerSafeSpawn();
  if (page === 'servers') {
    const uk = gameLanguage === 'uk';
    if (chosen) $('start').textContent = uk ? 'ПРИЄДНАТИСЬ' : 'JOIN GAME';
  }
  return r;
};
syncFooter();
