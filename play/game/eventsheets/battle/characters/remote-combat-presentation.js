// Відкладені постріли, звук, трасери та відображення віддалених гравців.

'use strict';

function playRemoteShotAudio(shot) {
  if (
    shot.sounded ||
    !Array.isArray(shot.audioFrom) ||
    shot.audioFrom.length !== 3 ||
    !shot.audioFrom.every(Number.isFinite)
  )
    return;
  shot.sounded = true;
  const [x, y, z] = shot.audioFrom;
  spatial('shot', { x, y: y - 0.85, z }, 0.95, shot.gun);
  audioTiming.remoteShots++;
  if (player && !player.dead && shot.audioEnd) nearPass(shot.audioFrom, shot.audioEnd);
  if (playTerrainBulletImpactAudio(shot.audioFrom, shot.audioEnd, shot.blockType)) {
    const [ix, iy, iz] = shot.audioEnd;
    burst(ix, iy, iz, terrainFxColor(shot.blockType, iy), 4, terrainChipSurface(shot.blockType, iy));
  }
}
function emitRemoteShotVisual(actor, shot, now) {
  playRemoteShotAudio(shot);
  if (!actor || actor.dead || actor.spawn !== shot.spawn) {
    remotePresentationStats.shotExpired++;
    return;
  }
  actor.shotAt152 = now;
  actor.shotSpawn152 = shot.spawn;
  actor.shotSlot152 = shot.slot;
  if (shot.from && shot.end) line(...shot.from, ...shot.end, undefined, actor, shot.slot, shot.spawn);
  remotePresentationStats.shotPresented++;
}
function presentNetworkShot(e, actor, distance) {
  if (!actor || actor.dead || (e.spawn != null && e.spawn !== actor.spawn)) {
    if (e.source !== myId)
      playRemoteShotAudio({
        source: e.source,
        audioFrom: e.start,
        audioEnd: e.end,
        gun: e.gun,
        blockType: e.blockType ? shotTerrainType(e) : 0
      });
    return;
  }
  const now = performance.now(),
    s = eventSlot(e);
  if (actor === player) {
    if (distance > 0.05) line(...e.start, ...e.end, undefined, actor, s, actor.spawn);
    return;
  }
  const shot = {
    source: e.source,
    spawn: actor.spawn,
    slot: s,
    from: distance > 0.05 ? e.start : null,
    end: distance > 0.05 ? e.end : null,
    at: now,
    deadline: now + 100,
    audioFrom: e.start,
    audioEnd: e.end,
    gun: e.gun,
    blockType: e.blockType ? shotTerrainType(e) : 0
  };
  const track = tracks.get(actor.id),
    due = track?.q?.at(-1)?.t;
  if (
    !track ||
    track.spawn !== actor.spawn ||
    !Number.isFinite(due) ||
    remoteRenderAt === null ||
    due <= remoteRenderAt
  ) {
    emitRemoteShotVisual(actor, shot, now);
    return;
  }
  shot.due = due;
  const list = track.shots || (track.shots = []);
  if (list.length >= 12) {
    list.shift();
    remotePresentationStats.shotExpired++;
  }
  list.push(shot);
  remotePresentationStats.shotQueued++;
}
function flushRemoteShots(actor, track, t, now) {
  const list = track.shots;
  if (!list?.length) return;
  while (list.length) {
    const shot = list[0];
    if (shot.spawn !== actor.spawn || actor.dead || now - shot.at > 280) {
      if (state === 'spectate') playRemoteShotAudio(shot);
      list.shift();
      remotePresentationStats.shotExpired++;
      continue;
    }
    if (t < shot.due && now < shot.deadline) break;
    list.shift();
    if (t < shot.due) remotePresentationStats.shotForced++;
    emitRemoteShotVisual(actor, shot, now);
  }
}
const effectsBattleHud = effects;
effects = function (dt) {
  if (!netActive) return effectsBattleHud(dt);
  effectsBattleHud(dt);
  if (!netActive) return;
  const now = performance.now(),
    t = (remoteRenderAt = remoteClock(remoteRenderAt, now, remoteBufferDelay(), dt)),
    // Коефіцієнт відновлення однаковий для всіх акторів одного кадру.
    decay = Math.exp(-clamp(dt, 0, 0.1) * 14);
  remotePresentationStats.frames++;
  for (const b of bots) {
    const a = tracks.get(b.id),
      q = a?.q;
    if (!q?.length || b.dead) {
      stopRemoteReload(b);
      delete b.reloadAudio140;
      delete b.reloadView;
      if (a?.shots?.length) {
        if (state === 'spectate') for (const shot of a.shots) playRemoteShotAudio(shot);
        remotePresentationStats.shotExpired += a.shots.length;
        a.shots = [];
      }
      continue;
    }
    const previous = a.presentation,
      phase = b.phase || 0;
    const sample = remotePresentation(a, t, dt, a.collision565 || (a.collision565 = getRemoteVoxelCollision()), decay),
      { pos, s0, s1 } = sample;
    remotePresentationStats.actorsSampled++;
    if (sample.late) remotePresentationStats.extrapolatedActors++;
    if (sample.recovered) remotePresentationStats.recoveries++;
    if (sample.blocked) remotePresentationStats.blockedCorrections++;
    b.audioCorrection141 = !!(sample.recovered || sample.blocked) || !previous;
    b.x = pos.x;
    b.y = pos.y;
    b.z = pos.z;
    b.pitch = sample.pitch;
    b.yaw = sample.yaw;
    b.crouchAmount = sample.crouch;
    b.vy = sample.vy;
    const poseSample = t >= s1.t ? s1 : s0,
      poseSlot = poseSample.equipmentSlot || 1;
    b.renderLoadout86 = poseSample.loadout86;
    if (b.renderSlot147 !== undefined && b.renderSlot147 !== poseSlot) {
      b.renderEquipAt147 = now;
      stopRemoteReload(b);
      spatial('draw157', b, 0.65, equipmentKind({ ...b, ...poseSample.loadout86 }, poseSlot));
    }
    b.renderSlot147 = poseSlot;
    const reloadView = b.reloadView || (b.reloadView = {});
    reloadView.value = sampleReload(t >= s1.t ? s1 : s0, s1, t, poseSlot);
    reloadView.slot = poseSlot;
    reloadView.spawn = b.spawn;
    if (!b.reloadView.value) stopRemoteReload(b);
    const reloadAudio = b.reloadAudio140;
    if (reloadAudio) {
      if (reloadAudio.spawn !== b.spawn || now - reloadAudio.at > 500) delete b.reloadAudio140;
      else if (b.reloadView.value?.left > 0.02) {
        stopRemoteReload(b);
        b.reloadVoice238 = spatial('reload', b, 0.8, reloadAudio.gun, 0, b.reloadView.value.left);
        delete b.reloadAudio140;
      }
    }

    const interval = Math.max(0.001, dt),
      vx = previous ? (b.x - previous.x) / interval : 0,
      vz = previous ? (b.z - previous.z) / interval : 0;
    const speed = Math.hypot(vx, vz);
    const gait = b.gaitSample87 || (b.gaitSample87 = {});
    gait.vx = speed < 16 ? vx : 0;
    gait.vz = speed < 16 ? vz : 0;
    gait.spawn = b.spawn;
    gait.at = now;
    b.moving = speed > 0.12 && speed < 16;
    b.phase = b.moving ? phase + Math.min(14, speed * 2.4) * dt : phase;
    flushRemoteShots(b, a, t, now);
  }
};
