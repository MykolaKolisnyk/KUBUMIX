// Фізика уламків, викинуті магазини, їх зіткнення, відображення та очищення при зміні карти.

'use strict';

// Локальні косметичні тверді тіла: фіксовані підкроки, орієнтовані межі, згасаючі імпульси контакту.

function debrisAxes(a) {
  const [x, y, z] = a,
    cx = Math.cos(x),
    sx = Math.sin(x),
    cy = Math.cos(y),
    sy = Math.sin(y),
    cz = Math.cos(z),
    sz = Math.sin(z);
  return [
    [cy * cz, cy * sz, -sy],
    [sx * sy * cz - cx * sz, sx * sy * sz + cx * cz, sx * cy],
    [cx * sy * cz + sx * sz, cx * sy * sz - sx * cz, cx * cy]
  ];
}
function debrisExtent(half, a) {
  const A = debrisAxes(a);
  return [0, 1, 2].map((i) => A.reduce((n, v, j) => n + Math.abs(v[i]) * half[j], 0));
}
function debrisBlocked(p, e, solid) {
  const eps = 0.0005;
  if (p[1] - e[1] < -eps) return true;
  for (let x = Math.floor(p[0] - e[0] + eps); x <= Math.floor(p[0] + e[0] - eps); x++)
    for (let y = Math.floor(p[1] - e[1] + eps); y <= Math.floor(p[1] + e[1] - eps); y++)
      for (let z = Math.floor(p[2] - e[2] + eps); z <= Math.floor(p[2] + e[2] - eps); z++)
        if (solid(x, y, z)) return true;
  return false;
}
function debrisBounds(b, a) {
  const hull = b.bodyCollisionHull;
  if (!hull?.length) return { offset: [0, 0, 0], half: debrisExtent(b.half, a) };
  const A = debrisAxes(a),
    lo = [Infinity, Infinity, Infinity],
    hi = [-Infinity, -Infinity, -Infinity],
    magazineDebrisPoints = [];
  for (const v of hull) {
    const q = [0, 1, 2].map((i) => A[0][i] * v[0] + A[1][i] * v[1] + A[2][i] * v[2]);
    magazineDebrisPoints.push(q);
    for (let i = 0; i < 3; i++) {
      lo[i] = Math.min(lo[i], q[i]);
      hi[i] = Math.max(hi[i], q[i]);
    }
  }
  return {
    offset: lo.map((v, i) => (v + hi[i]) / 2),
    half: lo.map((v, i) => Math.max(0.001, (hi[i] - v) / 2)),
    magazineDebrisPoints
  };
}
// Нерухомий уламок із підтвердженою опорою не потребує повторної
// перевірки тих самих вокселів до зміни геометрії світу або його пози.
const debrisSleep = new WeakMap();
function stepDebris(b, dt, solid, world = null, revision = -1, water = null) {
  const h = 1 / 120;
  b.acc237 = (b.acc237 || 0) + Math.min(0.25, Math.max(0, dt));
  b.life -= Math.max(0, dt);
  if (b.acc237 + 1e-9 < h) return 0;
  const consumeRest = () => {
    while (b.acc237 + 1e-9 >= h) b.acc237 = Math.max(0, b.acc237 - h);
  };
  const sleep = world !== null && debrisSleep.get(b);
  if (sleep && b.rest && sleep.world === world && sleep.revision === revision &&
      sleep.hull === b.bodyCollisionHull && sleep.p.every((v, i) => v === b.p[i]) &&
      sleep.rotation.every((v, i) => v === b.rotation237[i]) &&
      sleep.half.every((v, i) => v === b.half[i])) {
    consumeRest();
    return 0;
  }
  debrisSleep.delete(b);
  let e = debrisBounds(b, b.rotation237),
    landed = 0;
  // Спочатку широка фаза; порожній кут обмежувального паралелепіпеда не може підтримувати тіло.
  const blocked = (p, extent = e) => {
    if (
      !debrisBlocked(
        p.map((v, i) => v + extent.offset[i]),
        extent.half,
        solid
      )
    )
      return false;
    if (!extent.magazineDebrisPoints?.length) return true;
    for (const q of extent.magazineDebrisPoints) {
      const x = p[0] + q[0] * 0.9995,
        y = p[1] + q[1] * 0.9995,
        z = p[2] + q[2] * 0.9995;
      if (y < -0.0005 || solid(Math.floor(x), Math.floor(y + 0.0005), Math.floor(z))) return true;
    }
    return false;
  };
  while (b.acc237 + 1e-9 >= h) {
    b.acc237 = Math.max(0, b.acc237 - h);
    const supported = blocked([b.p[0], b.p[1] - 0.018, b.p[2]]);
    if (b.rest) {
      if (supported) {
        let lo = 0,
          hi = 0.018;
        for (let k = 0; k < 8; k++) {
          const d = (lo + hi) / 2;
          if (blocked([b.p[0], b.p[1] - d, b.p[2]])) hi = d;
          else lo = d;
        }
        b.p[1] -= lo;
        if (world !== null && lo === 0) {
          debrisSleep.set(b, { world, revision, hull: b.bodyCollisionHull,
            p: b.p.slice(), rotation: b.rotation237.slice(), half: b.half.slice() });
          consumeRest();
          return landed;
        }
        continue;
      }
      b.rest = false;
    }
    if (blocked(b.p)) {
      let found = false;
      for (let i = 1; i <= 15; i++) {
        const p = [b.p[0], b.p[1] + i * 0.045, b.p[2]];
        if (!blocked(p)) {
          b.p = p;
          found = true;
          break;
        }
      }
      if (!found) {
        b.life = 0;
        break;
      }
    }
    // Вода не є твердою опорою. Локальна косметична деталь поступово
    // занурюється, сповільнює обертання та осідає лише на твердому дні.
    const submerged = water && (b.magazine241 || b.casingVisual) && (
      water(Math.floor(b.p[0]), Math.floor(b.p[1]), Math.floor(b.p[2])) ||
      water(Math.floor(b.p[0]), Math.floor(b.p[1] - e.half[1]), Math.floor(b.p[2]))
    );
    if (submerged) {
      b.v[1] = Math.max(-.68, b.v[1] - 2.2 * h);
      b.v[1] *= Math.exp(-1.2 * h);
      b.omega237 = b.omega237.map(v => v * Math.exp(-3.8 * h));
    } else b.v[1] -= 12 * h;
    const drag = Math.exp(-(submerged ? 4.1 : 0.24) * h);
    b.v[0] *= drag;
    b.v[2] *= drag;
    let ground = false;
    for (const i of [0, 2, 1]) {
      const d = b.v[i] * h;
      if (!d) continue;
      const start = b.p[i],
        p = b.p.slice();
      p[i] += d;
      if (!blocked(p)) {
        b.p = p;
        continue;
      }
      let lo = 0,
        hi = 1;
      for (let n = 0; n < 9; n++) {
        const t = (lo + hi) / 2;
        p[i] = start + d * t;
        if (blocked(p)) hi = t;
        else lo = t;
      }
      b.p[i] = start + d * lo;
      const speed = Math.abs(b.v[i]),
        floor = i === 1 && d < 0;
      ground ||= floor;
      if (floor) {
        landed = Math.max(landed, speed);
        if (speed > 1.0) {
          b.settle241 = 0;
          b.flat241 = null;
        }
      }
      b.v[i] = speed < (floor ? 0.7 : 0.22) ? 0 : -b.v[i] * (floor ? 0.28 : 0.36);
      const damp = floor ? 0.78 : 0.88;
      for (let j = 0; j < 3; j++) if (j !== i) b.v[j] *= damp;
      b.omega237 = b.omega237.map((v) => v * (floor ? 0.65 : 0.75));
    }
    const rotation = b.rotation237.map((v, i) => v + b.omega237[i] * h),
      next = debrisBounds(b, rotation);
    if (!blocked(b.p, next)) {
      b.rotation237 = rotation;
      e = next;
    } else if (supported || ground) {
      const p = b.p.slice();
      p[1] += next.half[1] - next.offset[1] - (e.half[1] - e.offset[1]);
      if (Math.abs(p[1] - b.p[1]) < 0.06 && !blocked(p, next)) {
        b.p = p;
        b.rotation237 = rotation;
        e = next;
      } else b.omega237 = b.omega237.map((v) => v * 0.65);
    } else b.omega237 = b.omega237.map((v) => v * 0.65);
    const damping = Math.exp(-(ground || supported ? 7 : 0.9) * h);
    b.omega237 = b.omega237.map((v) => v * damping);
    if ((ground || supported) && Math.abs(b.v[1]) < 0.35) {
      b.v[0] *= Math.exp(-7 * h);
      b.v[2] *= Math.exp(-7 * h);
    }
    if (
      (ground || supported) &&
      Math.hypot(...b.v) < 0.32 &&
      Math.hypot(...b.omega237) < 0.6 &&
      (b.magazine241 || b.fragment241 || b.helmetDebris || b.casingVisual)
    ) {
      b.settle241 = (b.settle241 || 0) + h;
      if (!b.flat241) {
        const axis = b.half.indexOf(Math.min(...b.half)),
          yaw = b.rotation237[1];
        b.flat241 = axis === 0 ? [0, 0, Math.PI / 2] : axis === 1 ? [0, yaw, 0] : [Math.PI / 2, yaw, 0];
      }
      const toward = (v, target) => {
        const d = Math.atan2(Math.sin(target - v), Math.cos(target - v));
        return v + Math.max(-h * 7, Math.min(h * 7, d));
      };
      const a = b.rotation237.map((v, i) => toward(v, b.flat241[i])),
        bounds = debrisBounds(b, a),
        p = b.p.slice();
      p[1] += bounds.half[1] - bounds.offset[1] - (e.half[1] - e.offset[1]);
      if (blocked(p, bounds)) p[1] += 0.004;
      if (!blocked(p, bounds)) {
        b.rotation237 = a;
        b.p = p;
        e = bounds;
      }
      const flat = b.rotation237.every(
        (v, i) => Math.abs(Math.atan2(Math.sin(v - b.flat241[i]), Math.cos(v - b.flat241[i]))) < 0.025
      );
      if (!flat && b.settle241 < 1.0) continue;
    }
    if ((ground || supported) && Math.hypot(...b.v) < 0.14 && Math.hypot(...b.omega237) < 0.25) {
      b.v = [0, 0, 0];
      b.omega237 = [0, 0, 0];
      b.rest = true;
    }
  }
  return landed;
}
let droppedMags = [],
  reloadSeen = false,
  magOwner = null,
  magVisualPose = null;
const magWorldVisuals = new WeakMap();
function rememberWorldMagazinePose(a, q, model, type, shownSlot) {
  if (!a || a.dead) return;
  magWorldVisuals.set(a, { owner: a, slot: shownSlot, type, model, p: q, at: performance.now() });
}
function rememberMagazinePose(q, model, type) {
  if (!player || player.dead) return;
  const a = player.yaw,
    b = player.pitch || 0,
    sy = Math.sin(a),
    cy = Math.cos(a),
    sp = Math.sin(b),
    cp = Math.cos(b),
    right = [cy, 0, sy],
    up = [-sy * sp, cp, cy * sp],
    forward = [sy * cp, sp, -cy * cp],
    eye = [player.x, player.y + eyeHeight(player), player.z];
  magVisualPose = {
    owner: player,
    slot,
    type,
    model,
    at: performance.now(),
    p: eye.map((v, i) => v + right[i] * q[0] + up[i] * q[1] - forward[i] * q[2])
  };
}

function droppedMagMesh(
  type = slot === 2 ? ownedEquipmentState.side : classDef.gun,
  side = slot === 2,
  finish = side ? sideFinishSelection : primaryFinishSelection,
  exact = null
) {
  // Деталь видимої GLB збірки, з усіма її матеріалами й камуфляжем.
  // Не використовуємо спрощену сітку LOD або запасну форму каталогу.
  const info = combatFirearm(side ? 'PISTOL' : type, side ? type : ownedEquipmentState.side,
    finish, side ? 'iron' : activeOptic(type));
  const model = exact || info.mesh;
  const parts = model.filter((g) => g.motionPart === 'mag' && g.w > 0 && g.h > 0 && g.d > 0);
  if (!parts.length) return null;
  const keys = ['x', 'y', 'z'],
    sizes = ['w', 'h', 'd'],
    lo = keys.map((k) => Math.min(...parts.map((g) => g[k]))),
    hi = keys.map((k, i) => Math.max(...parts.map((g) => g[k] + g[sizes[i]]))),
    c = lo.map((v, i) => (v + hi[i]) / 2);
  const sc = getWeaponModelScale(side ? 'PISTOL' : type, model, side ? type : undefined),
    half = hi.map((v, i) => ((v - lo[i]) * sc) / 2);
  const localParts = parts.map((g) => ({
    ...g,
    x: (g.x - c[0]) * sc,
    y: (g.y - c[1]) * sc,
    z: (g.z - c[2]) * sc,
    w: g.w * sc,
    h: g.h * sc,
    d: g.d * sc
  }));
  const bodyCollisionHull = localParts.flatMap(partCorners);
  return { parts: localParts, half, bodyCollisionHull, center237: c.map((v) => v * sc), magazine241: true };
}
function ejectMagazine(a, mesh) {
  const yaw = a.yaw || 0,
    side = [Math.cos(yaw), 0, Math.sin(yaw)],
    forward = [Math.sin(yaw), 0, -Math.cos(yaw)],
    p = [a.x, a.y + eyeHeight(a) - 0.55, a.z].map((v, i) => v + side[i] * 0.22 + forward[i] * 0.49),
    motion = a.actorMotionState || {};
  const shown = a === player ? slot : displaySlot(a), visual = a === player ? magVisualPose : magWorldVisuals.get(a);
  if (visual?.owner === a && visual.slot === shown && performance.now() - visual.at < 180) {
    const q = visual.p;
    if (!debrisBlocked(q, mesh.half, (x, y, z) => {
      const t = resolvedBlockId(get(x, y, z));
      return !!t && t !== 24;
    })) p.splice(0, 3, ...q);
  }
  droppedMags.push({
    ...mesh,
    p,
    v: [
      side[0] * 0.75 + forward[0] * 0.25 + (motion.vx || 0) * 0.65,
      -0.95,
      side[2] * 0.75 + forward[2] * 0.25 + (motion.vz || 0) * 0.65
    ],
    rotation237: [0.45, yaw, 0.2],
    omega237: [3.5, 1.7, -3.1],
    life: 9,
    rest: false
  });
}
const magSeenRemote = new Map();
const updateTacticalHud = update;
update = function (dt) {
  let r = updateTacticalHud(dt);
  if (!player || state === 'menu') {
    droppedMags = [];
    reloadSeen = false;
    magVisualPose = null;
    magSeenRemote.clear();
    return r;
  }
  if (player !== magOwner) {
    magOwner = player;
    droppedMags = [];
    reloadSeen = false;
    magVisualPose = null;
    magSeenRemote.clear();
  }
  const pose = reloadPose(), phase = reloadMagazinePhase(pose);
  if (!pose.active) reloadSeen = false;
  else {
    const key = slot + ':' + pose.type + ':' + (player.spawn || 0);
    if (!reloadSeen || reloadSeen.key !== key || pose.t < reloadSeen.t - .15)
      reloadSeen = { key, t: pose.t, done: false };
    reloadSeen.t = pose.t;
    if (!reloadSeen.done && phase !== 'fixed' && pose.t >= MAGAZINE_RELEASE_PHASE) {
      reloadSeen.done = true;
      const source = magVisualPose?.owner === player && magVisualPose.slot === slot &&
        magVisualPose.type === pose.type && performance.now() - magVisualPose.at < 180 ? magVisualPose.model : null;
      const mesh = droppedMagMesh(undefined, undefined, undefined, source);
      if (mesh) ejectMagazine(player, mesh);
    }
  }
  const activeKeys = new Set();
  for (const a of bots) {
    const key = a.id || a;
    activeKeys.add(key);
    const shown = displaySlot(a), loadout = visualLoadout(a), side = shown === 2,
      type = side ? loadout.side110 : classes[loadout.primaryWeaponClass]?.gun || 'KX12',
      info = { kind: side ? 'side' : 'primary', type: side ? 'PISTOL' : type, variant: side ? type : null },
      r = actorReload(a, info);
    let old = magSeenRemote.get(key);
    if (!r?.active || a.dead || shown > 2) {
      magSeenRemote.delete(key);
      continue;
    }
    if (!old || old.life !== a.spawn || old.slot !== shown || old.type !== type || r.t < old.t - .15) {
      old = { life: a.spawn, slot: shown, type, t: r.t, done: false };
      magSeenRemote.set(key, old);
    }
    old.t = r.t;
    if (!old.done && reloadMagazinePhase(r) !== 'fixed' && r.t >= MAGAZINE_RELEASE_PHASE) {
      old.done = true;
      const exact = equipmentEquipmentRuntime(a, shown).mesh;
      const mesh = droppedMagMesh(type, side, side ? loadout.sideFinish110 || 0 : loadout.finish110 || 0, exact);
      if (mesh) ejectMagazine(a, mesh);
    }
  }
  for (const k of magSeenRemote.keys()) if (!activeKeys.has(k)) magSeenRemote.delete(k);
  const solid = (x, y, z) => {
    const t = resolvedBlockId(get(x, y, z));
    return !!t && t !== 24;
  };
  const water = (x, y, z) => resolvedBlockId(get(x, y, z)) === 24;
  for (const m of droppedMags) {
    const impact = stepDebris(m, dt, solid, blocks, voxelMutation, water);
    if (impact > 1.2 && performance.now() - (m.lastHit237 || -1000) > 120) {
      m.lastHit237 = performance.now();
      const material = get(
        Math.floor(m.p[0]),
        Math.floor(m.p[1] - debrisExtent(m.half, m.rotation237)[1] - 0.035),
        Math.floor(m.p[2])
      );
      spatial(
        'grenadeBounce136',
        { x: m.p[0], y: m.p[1] - 0.85, z: m.p[2] },
        Math.min(0.3, 0.06 + impact * 0.03),
        impactMaterial(material || 1, m.p[1])
      );
    }
  }
  // Той самий порядок і ліміт 36, без filter().slice() кожного кадру.
  let magWrite = 0;
  for (const m of droppedMags)
    if (m.life > 0 && m.p[1] > 0) droppedMags[magWrite++] = m;
  if (magWrite > 36) {
    droppedMags.copyWithin(0, magWrite - 36, magWrite);
    magWrite = 36;
  }
  droppedMags.length = magWrite;
  return r;
};
function drawDroppedMag(mesh, m) {
  const A = debrisAxes(m.rotation237);
  for (const g of m.parts) {
    const x = g.x + g.w / 2,
      y = g.y + g.h / 2,
      z = g.z + g.d / 2,
      p = m.p.map((v, i) => v + x * A[0][i] + y * A[1][i] + z * A[2][i]);
    emitMeshPrimitives(mesh.data, p, A, [g.w, g.h, g.d], g.c, g.shape);
  }
}
const magUpload = upload;
upload = function (m) {
  if (m === dynamic && state !== 'menu')
    for (const d of droppedMags) drawDroppedMag(m, d);
  return magUpload(m);
};
const mapReset = start;
start = function () {
  territory.clear();
  ownerTacticalHud = null;
  return mapReset();
};
