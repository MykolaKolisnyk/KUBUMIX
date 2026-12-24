// Синхронізація перезарядження і поз спорядження, встановлення точок хвату та моделей.

'use strict';

// Локальна візуальна фаза рухається безперервно між пакетами сервера.
// Пакети лише коригують швидкість, не переставляють руку на інший ключ.
let reloadClock = null;
function reloadClockElapsed(clock,now) {
  return Math.min(clock.total,clock.elapsed+Math.max(0,now-clock.at)/1000*clock.rate);
}
const ownBase = applyOwn;
applyOwn = function (o) {
  let r = ownBase(o);
  if (!netActive || !o || reload <= 0 || slot > 2) {
    reloadClock = null;
    return r;
  }
  const type=slot===1?classDef.gun:ownedEquipmentState.side,
    total=netReloadDuration||reloadDurationSeconds(type,mag[slot-1]===0),
    now=performance.now(), key=slot+':'+type+':'+(player?.spawn||0)+':'+total,
    target=clamp(total-reload,0,total);
  let elapsed=target,rate=1;
  if(reloadClock?.key===key){
    const predicted=reloadClockElapsed(reloadClock,now);
    if(!(predicted>total*.85 && target<total*.15)){
      elapsed=predicted;
      // Наздоганяємо або сповільнюємося поступово. Ніколи не відмотуємо назад.
      rate=clamp(1+(target-predicted)/.22,.78,1.45);
    }
  }
  reloadClock={key,elapsed,at:now,total,rate};
  return r;
};
const poseBase = reloadPose;
reloadPose = function () {
  if (!netActive || !reloadClock || reload <= 0 || slot > 2 || player?.dead) return poseBase();
  const type=slot===1?classDef.gun:ownedEquipmentState.side;
  return reloadVisualPose(reloadClockElapsed(reloadClock,performance.now())/reloadClock.total,type);
};
function actorReload(a, info) {
  if (!a || a.zombie || a.dead || !['primary', 'side'].includes(info.kind)) return null;
  // Не читаємо мережевий таймер власного гравця: тінь і видимі руки
  // використовують одну локальну візуальну фазу перезарядження.
  if (a === player) {
    if (reload <= 0 || slot !== (info.kind === 'side' ? 2 : 1)) return null;
    const pose = reloadPose();
    return pose?.active ? pose : null;
  }
  let type = info.kind === 'primary' ? info.type : info.variant || a.side110 || 'px05',
    total,
    left;
  if (netActive) {
    let view = a.reloadView;
    const shownSlot = info.kind === 'side' ? 2 : 1;
    if (view && view.slot === shownSlot && view.spawn === a.spawn) {
      if (!view.value) return null;
      ({ total, left } = view.value);
    } else {
      total = a.reloadDurationSeconds;
      left = a.reloadSlot === shownSlot - 1 ? a.reload : 0;
    }
  } else {
    total = reloadDurationSeconds(type, a.ammo === 0);
    left = Math.max(0, (a.reloading || 0) - matchElapsed);
  }
  if (!(total > 0) || !(left > 0)) return null;
  return reloadVisualPose(1 - left / total, type);
}

gripEquipmentRuntime = function (p, info, pitch = 0) {
  let r = actorReload(actorEquipment, info),
    a = actorEquipment,
    raise =
      netActive && a && a !== player
        ? Math.max(0, 1 - (performance.now() - (a.renderEquipAt147 ?? -10000)) / 220)
        : 0;
  return solveGrip(p, info, pitch - (r?.dip || 0) * 0.24 - 0.32 * raise * raise, r);
};
const meshBase = meshEquipmentRuntime;
meshEquipmentRuntime = function (info, g, emit, low = false) {
  const source = low ? equipmentRenderMesh(info.mesh) : info.mesh;
  let model = source;
  const age = g.shotAgeCharacterDetail,
    r = g.reloadPhysicalGameplay;
  if (r?.active || (age >= 0 && age < 435)) {
    const motion = shotPartMotion(age);
    if (r?.active && reloadMagazinePhase(r) === 'old' && actorEquipment && actorEquipment !== player &&
        !actorShadowOnly && typeof rememberWorldMagazinePose === 'function') {
      const parts = info.mesh.filter(m => m.motionPart === 'mag');
      if (parts.length) {
        const lo = ['x','y','z'].map(k => Math.min(...parts.map(m => m[k]))),
          hi = ['x','y','z'].map((k,i) => Math.max(...parts.map(m => m[k] + m[['w','h','d'][i]]))),
          center = lo.map((v,i) => (v + hi[i]) / 2),
          type = info.kind === 'side' ? info.variant : info.type,
          point = animatedPartPoint(info.mesh, 'mag', center, r, motion, type),
          world = g.origin.map((v,i) => v + g.scale * point.reduce((sum,n,j) => sum + n*g.G[j][i],0));
        rememberWorldMagazinePose(actorEquipment, world, info.mesh, type, info.kind === 'side' ? 2 : 1);
      }
    }
    model = model.filter((m) => visibleReloadPart(m.motionPart, r)).map((m) => {
      if (!m.motionPart) return m;
      const p = animatedPartPoint(
          info.mesh,
          m.motionPart,
          [m.x + m.w / 2, m.y + m.h / 2, m.z + m.d / 2],
          r,
          motion,
          info.kind === 'side' ? info.variant : info.type
        ),
        angle = reloadPartAngle(m.motionPart, r);
      return { ...m, x: p[0] - m.w / 2, y: p[1] - m.h / 2, z: p[2] - m.d / 2, motionRotation84: angle };
    });
  }
  return meshBase(info, g, emit, low, model);
};
