// Ігровий Event Sheet: порядок відображення світу, об’єктів, HUD-ефектів і тіней.

'use strict';

function segment(m, a, b, col, width = 0.009, eye = null, midpoint = null) {
  const d = vsub(b, a),
    length = Math.hypot(...d);
  if (length < 0.0001) return;
  const axis = vmul(d, 1 / length),
    mid = midpoint || rigMid(a, b),
    to = eye ? vsub(eye, mid) : [0, 1, 0];
  let n = vcross(axis, to);
  if (Math.hypot(...n) < 0.0001) n = vcross(axis, Math.abs(axis[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]);
  n = vnorm(n);
  const normal = vnorm(vcross(n, axis));
  emitWorldProp(m, mid, [width * 2, length, 1], col, "worldFXPanel95", [n, axis, normal]);
}
function getRenderViewDistance() {
  return Math.max(24, Math.min(120, Number(cfg.viewDistance) || 68)) * (sceneIsNight() ? 0.78 : 1);
}

const actorProjection = createPerspectiveVisibility();
function actorVisible(b, eye, yaw, pitch, zoom) {
  const x = b.x - eye[0], y = b.y + 1 - eye[1], z = b.z - eye[2];
  const d2 = x*x + y*y + z*z;
  if (d2 < 9) return true;
  if (state !== 'teamselect' || battleRedeploy) {
    const range = getRenderViewDistance() + 4;
    if (d2 > range*range) return false;
  }
  return actorProjection(x,y,z,yaw,pitch,zoom,
    typeof worldFov === 'function' ? worldFov() : 70, canvas.width, canvas.height, 1.7, .8);
}
// Локальна нетривала мітка цілі: один плаский хрест на видиму грань влученого блока.
let breakMarkerMesh = null, breakMarkerKey = '';
// Водяні та прозорі клітинки не закривають грань непрозорого блока.
// Використовуємо ті самі матеріали, які пропускає рендер секцій рельєфу;
// суцільні сусіди й буфер глибини продовжують приховувати невидимі мітки.
function meleeBreakMarkerMask(eye, target, sample = get, resolve = resolvedBlockId, faceDefs = faces) {
  let mask = 0;
  for (let f = 0; f < faceDefs.length; f++) {
    const n = faceDefs[f][0], axis = n.findIndex(Boolean);
    if (n[axis] * (eye[axis] - target[axis] - (n[axis] > 0 ? 1 : 0)) <= 0) continue;
    const neighbor = resolve(sample(target[0] + n[0], target[1] + n[1], target[2] + n[2]));
    if (neighbor && neighbor !== 24 && neighbor !== 47) continue;
    mask |= 1 << f;
  }
  return mask;
}
function drawMeleeBreakMarker(eye) {
  if (state !== 'play' || !player || player.dead || player.awaitingDeployment || player.zombie ||
      !isMelee(slot) || throwAction || (netActive && netEnded)) return;
  const p = player, o = [p.x, p.y + eyeHeight(p), p.z], d = dir(p.yaw, p.pitch);
  const target = meleeBreakTarget(get, o, d, slot, knifeChoice,
    netActive && modeIndex === TRAINING_MODE_ID ? [] : bots.filter(b => b !== p),
    grenadesVisual.filter(g => isMine(g.kind)), canDamageTerrainAt);
  if (!target) return;
  const mask = meleeBreakMarkerMask(eye, target);
  if (!mask) return;
  const key = target.join(',') + ':' + mask;
  const m = (breakMarkerMesh ??= mesh(true));
  if (key !== breakMarkerKey) {
    m.data.length = 0;
    for (let f = 0; f < faces.length; f++) {
      if (!(mask & (1 << f))) continue;
      const n = faces[f][0], axis = n.findIndex(Boolean),
        u = axis === 0 ? 2 : 0, v = axis === 1 ? 2 : 1;
      const center = target.map(x => x + 0.5);
      center[axis] += n[axis] * 0.506;
      // Форма хрестика і його два матеріали належать GLB, а не ігровому коду.
      emitWorldProp(m, center, [1, 1, 1], null, 'block-break-marker', worldSurfaceFrame(n, u, v));
    }
    upload(m);
    breakMarkerKey = key;
  }
  setGameFlat(1);
  try {
    draw(m);
  } finally {
    setGameFlat(0);
  }
}

// Геометрія лише для карти глибини не створює бойових візуальних ефектів.
let actorShadowOnly = false;

// Рендер одного кадру світу: видимі бійці та ефекти потрапляють у динамічний буфер, далі малюються тіні,
// геометрія карти і прозорі об’єкти.
function prepareWorldMeshes(eye,yaw,pitch,zoom,roll=0) {
  view.visibleThisFrame = false;
  beginTracerFrame();
  if (dirty) rebuild();
  const shadow = nativeGameFrame.sceneSource.shadowPlan(eye, plan => nativeGameFrame.refreshShadow(plan),
    nativeGameFrame.shadowCache?.light ?? null);
  beginDynamicRuns();
  dynamic.noShadowStart = dynamic.noShadowEnd = 0;
  dynamic.shadowOnlyStart = 0;
  beginShieldFrame(eye);
  lootEye = eye;
  const shadowOnlyActors = [];
  if (state !== 'menu' && !(state === 'teamselect' && !battleRedeploy)) {
    for (const b of bots) {
      if (!b || b === player || b.dead || b.awaitingDeployment) continue;
      if (b !== spectatorCombatModels && actorVisible(b, eye, yaw, pitch, zoom)) {
        const shieldData = dynamic.data, shieldStart = shieldData.length;
        drawCrowdActor(b);
        captureShieldActor(b, shieldData, shieldStart, shieldData.length);
      } else if (shadowActorVisible(b, shadow)) {
        shadowOnlyActors.push(b);
      }
    }
    // Власна модель відкидає тінь, але не перекриває огляд від першої особи.
    if (shadowActorVisible(player, shadow)) shadowOnlyActors.push(player);
    if (typeof drawBodies === 'function') drawBodies();
    dynamic.noShadowStart = dynamicVertexCount();
    if (typeof drawSurvivalSupplies === 'function') drawSurvivalSupplies(eye);
    if (typeof drawGrenadeZone === 'function') drawGrenadeZone(eye);
    let remainingDebris = cosmeticParticleLimit();
    for (let i = particles.length - 1; i >= 0 && remainingDebris > 0; i--) {
      const a = particles[i];
      if (
        cfg.effects !== false &&
        hypot(a.x - eye[0], a.z - eye[2]) <
          (typeof perfPerformance !== 'undefined' && perfPerformance.level >= 2 ? 18 : 45)
      )
        {
          remainingDebris--;
          emitTerrainChip(dynamic, [a.x + a.size / 2, a.y + a.size / 2, a.z + a.size / 2], [a.size, a.size, a.size], a.c, "worldDebris93", a.surface);
        }
    }
    if (typeof drawSnow === 'function') drawSnow(eye, yaw, pitch, zoom, roll);
    dynamic.noShadowEnd = dynamicVertexCount();
  }
  buildShield(eye);
  buildTracerTrails(eye, yaw, pitch, zoom, roll);
  // Завершення видимої геометрії відкладено до базового upload:
  // обгортки ще додадуть падаючі конструкції та інші видимі об'єкти.
  dynamic.appendShadowOnly = () => {
    dynamic.shadowOnlyStart = dynamicVertexCount();
    actorShadowOnly = true;
    try {
      // Локальна повна модель оновлюється кожен кадр. Віддалені тіньові
      // пози кешуються окремо від видимих; переміщення застосовується щокадру.
      for (const actor of shadowOnlyActors) {
        if (actor === player) soldier(actor);
        else drawCrowdActor(actor);
      }
    } finally {
      actorShadowOnly = false;
    }
  };
  try {
    upload(dynamic);
  } finally {
    dynamic.appendShadowOnly = null;
  }
  return shadow;
}

function drawWorld(eye, yaw, pitch, zoom, roll = 0) {
  const vp=battleCamera(...eye,yaw,pitch,zoom,roll);
  // Тіла й ефекти використовують поточну камеру, а не камеру попереднього кадру.
  battleViewProjection=vp;battleEye=eye;
  const shadow=prepareWorldMeshes(eye,yaw,pitch,zoom,roll);
  const frame=nativeGameFrame.sceneSource.prepare(eye,yaw,pitch,zoom,roll,shadow,vp);
  frame.peripheralMotionBlur=state === "play" ? (window.sprintPeripheralBlurStrength || 0) : 0;
  nativeGameFrame.begin(frame,dynamic);
  draw(terrain);
  draw(dynamic);
  if(state!=='menu'&&!(state==='teamselect'&&!battleRedeploy))drawCollectionSprayTextures(eye,frame.scene.vp,frame.scene.fog);
  drawMeleeBreakMarker(eye);
  nativeGameFrame.drawWater();
  if(typeof drawSurvivalBeams==='function')drawSurvivalBeams(eye);
  if(typeof drawClassAbilityFX==='function')drawClassAbilityFX(eye);
  if(typeof drawMinePlacementGhost==='function')drawMinePlacementGhost();
  drawTracerTrails();
  nativeGameFrame.drawSnow();
  if(state!=='menu'&&state!=='teamselect'&&player){drawShield();drawLootOutline();}
}

// Модель поза камерою теж може створити видиму тінь. Вибираємо саме межі
// світла, а не довільне коло біля гравця. Запас охоплює витягнуті руки та предмет.
function shadowActorVisible(actor, plan) {
  if (!plan?.light || !actor || actor.dead || actor.awaitingDeployment ||
      ![actor.x, actor.y, actor.z].every(Number.isFinite)) return false;
  return shadowBoundsIntersect(actor.x, actor.y + 1, actor.z, 2.5, 1.8, 2.5, plan.light);
}
