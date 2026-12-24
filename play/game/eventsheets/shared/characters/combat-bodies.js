// Фізика тіл, камера смерті та обробка бойових подій.
'use strict';

const partCorners = (g) =>
  [0, 1].flatMap((x) =>
    [0, 1].flatMap((y) => [0, 1].map((z) => [g.x + x * g.w, g.y + y * g.h, g.z + z * g.d]))
  );
let hitContext = null,
  knifeAt = -10000,
  blockAt = -10000,
  combatParticleEffects = [],
  spectatorCombatModels = null;

Object.assign(grips, weaponGripStage('combat'));

// Камера спостерігача від першої особи: точка огляду відповідає очам вибраного бійця.
function chaseCombatModels(k) {
  // Враховує поточну висоту очей, присідання та напрямок погляду.
  const v = visualLoadout(k),
    s = displaySlot(k),
    m = actorMotion(k); // Дані саме спостережуваного бійця.
  const type = s === 2 ? 'PISTOL' : classes[v.primaryWeaponClass]?.gun || 'KX12'; // Тип активної зброї.
  const zoom =
    s <= 2 && !k.zombie ? opticCatalog[allowedOptic(type, s === 2 ? v.sideOptic116 : v.optic116)]?.zoom || 1 : 1; // Збільшення відповідно до прицілу.
  return {
    eye: [k.x, k.y + eyeHeight(k), k.z],
    yaw: k.yaw || 0,
    pitch: clamp(k.pitch || 0, -1.42, 1.42),
    roll: 0,
    zoom: 1 + (zoom - 1) * (m.aimBlend || 0)
  };
}
function livingKiller() {
  const info = player?.killerInfo || lastKillerInfo,
    id = player?.killer102 || info?.id;
  return (
    bots.find(
      (b) =>
        !b.dead &&
        !b.awaitingDeployment &&
        [b.x, b.y, b.z].every(Number.isFinite) &&
        (id != null ? b.id === id : !!info?.name && b.name === info.name)
    ) || null
  );
}
fallenView = function () {
  spectatorCombatModels = null;
  if (!deathAt || performance.now() - deathAt < DEATH_CAMERA_SWITCH_MS) return fallBase();
  const limited = [3, 5].includes(modeIndex) && !onlineWarmup();
  const k = limited ? cycleWatch() : livingKiller() || cycleWatch();
  if (k && !k.dead && [k.x, k.y, k.z].every(Number.isFinite)) {
    spectatorCombatModels = k;
    return chaseCombatModels(k);
  }
  return fallBase();
};
function fxPart(x, y, z, w, h, d, c, vx, vy, vz) {
  const f = {
    p: [x, y, z],
    half: [w / 2, h / 2, d / 2],
    c,
    v: [vx, vy, vz],
    life: 9,
    rotation237: [0.1, 0, 0.1],
    omega237: [4, -3, 2.5],
    rest: false
  };
  combatParticleEffects.push(f);
  if (combatParticleEffects.length > 100) combatParticleEffects.shift();
  return f;
}
function helmetFly(x, y, z, dx, dz, type = 'standard') {
  const f = fxPart(x, y, z, 0.62, 0.4, 0.62, [0.2, 0.3, 0.4], dx * 3, 4, dz * 3);
  f.helmetDebris = true;
  const parts = protectionMesh('helmet', type === 'none' ? 'standard' : type);
  if (parts.length) {
    const lo = ['x', 'y', 'z'].map((k) => Math.min(...parts.map((g) => g[k]))),
      hi = ['x', 'y', 'z'].map((k, i) => Math.max(...parts.map((g) => g[k] + g[['w', 'h', 'd'][i]]))),
      c = lo.map((v, i) => (v + hi[i]) / 2);
    f.half = hi.map((v, i) => (v - lo[i]) / 2);
    f.parts = parts.map((g) => ({ ...g, x: g.x - c[0], y: g.y - c[1], z: g.z - c[2] }));
    f.bodyCollisionHull = f.parts.flatMap(partCorners);
    f.p[1] += c[1];
  }
  return f;
}
registerDamageLayer(
  'combat-models',
  (hurtCombatModels) =>
    function (e, d, a) {
      if (e.dead) return;
      let ctx = hitContext,
        gun = ctx?.gun || classes[a?.role || a?.cls]?.gun || 'KX12';
      if (e.helmet && ctx?.head) {
        const result = absorbHelmetHit(e, d);
        if (result.broken) helmetFly(e.x, e.y + 1.8, e.z, Math.sin(a?.yaw || 0), -Math.cos(a?.yaw || 0));
        d = result.damage;
        if (d <= 0) return;
      }
      if (ctx?.zone) {
        let abs = armorAbsorb(e, d, ctx.zone);
        e.armor = Math.max(0, (e.armor || 0) - abs);
        d -= abs;
      }
      let out = hurtCombatModels(e, d, a);
      if (e.dead) {
        let x = ctx?.x ?? a?.x ?? e.x - 1,
          z = ctx?.z ?? a?.z ?? e.z;
        let force =
          gun === 'FALL'
            ? 0
            : gun === 'blast'
              ? 8
              : gun === 'VX90'
                ? 9
                : gun === 'EX08' || gun === 'EX16'
                  ? 5
                  : gun === 'SIDEARM'
                    ? 1.6
                    : 2.6;
        e.deathImpact = { x, y: ctx?.y ?? e.y + 0.8, z, kind: gun, force };
      }
      return out;
    }
);

const createCombatModels = createBody;
createBody = function (actor) {
  const b = createCombatModels(actor),
    f = actor.deathImpact;
  if (f) {
    let dx = actor.x - f.x,
      dz = actor.z - f.z,
      len = Math.hypot(dx, dz);
    if (len < 0.001) {
      dx = Math.sin(actor.yaw || 0);
      dz = -Math.cos(actor.yaw || 0);
    } else {
      dx /= len;
      dz /= len;
    }
    const blast = f.kind === 'blast',
      force = blast ? Math.max(2, 9 - len * 1.25) : f.force;
    for (let q of b.points) {
      q.old[0] = q.p[0] - (dx * force) / 60;
      q.old[1] = q.p[1] - (blast ? Math.max(1.2, 4.6 - len * 0.5) : 1.1) / 60;
      q.old[2] = q.p[2] - (dz * force) / 60;
    }
    if (f.kind === 'blast') {
      const origin = [f.x, f.y ?? actor.y + 0.8, f.z];
      setBlastParts(b, origin);
    }
  }
  return b;
};

function fragmentCenters(p) {
  return [
    rigMid(p[0], p[1]),
    p[2],
    rigMid(p[4], p[5]),
    rigMid(p[7], p[8]),
    rigMid(p[10], p[11]),
    rigMid(p[13], p[14])
  ];
}
function blastBodyDistance(p, origin) {
  return Math.min(...p.map((q) => Math.hypot(...vsub(q, origin))));
}
function blastParts(p, origin) {
  const centers = fragmentCenters(p),
    dist = blastBodyDistance(p, origin);
  if (dist <= 1.65) return [0, 1, 2, 3, 4, 5];
  if (dist > 2.8) return [];
  const count = dist <= 2.05 ? 3 : dist <= 2.45 ? 2 : 1;
  return [1, 2, 3, 4, 5]
    .sort((a, b) => Math.hypot(...vsub(centers[a], origin)) - Math.hypot(...vsub(centers[b], origin)))
    .slice(0, count);
}
function blastFragmentVelocity(p, center, origin, i) {
  const dist = blastBodyDistance(p, origin),
    delta = vsub(center, origin),
    spread = (i + 1) * 2.399963;
  const radial = vnorm(vadd(delta, [Math.cos(spread) * 0.26, 0.22, Math.sin(spread) * 0.26]));
  const strength = Math.max(2.4, 9.2 - dist * 2.0);
  return [
    radial[0] * strength + Math.cos(spread) * 0.8,
    Math.max(1.5, radial[1] * strength + 1.5),
    radial[2] * strength + Math.sin(spread) * 0.8
  ];
}
function setBlastParts(b, origin) {
  if (b.fragmentPose) return;
  const p = b.points.map((q) => q.p.slice()),
    ids = blastParts(p, origin);
  if (!ids.length) return;
  b.detachedCombatModels = new Set(ids);
  b.fragmentCombatModels = ids.length === 6;
  b.fragmentOrigin = origin.slice();
  b.fragmentPose = p;
  b.sleeping = false;
  if (ids.includes(1) && b.equipment92?.helmet) {
    const q = p[2],
      d = vnorm(vadd(vsub(q, origin), [0, 0.4, 0]));
    helmetFly(...q, d[0], d[2], b.equipment92.helmetType);
    b.equipment92 = { ...b.equipment92, helmet: false };
    b.localActorAppearance = { ...b.localActorAppearance, helmetOn: false };
  }
  deadMesh.delete(b);
}
function bodyGroup(
  p,
  q,
  shape,
  centers = fragmentCenters(p),
  A = rigAxes(vsub(p[1], p[0]), vsub(p[6], p[3]))
) {
  const rel = vsub(q, centers[0]),
    y = vdot(rel, A[1]),
    x = vdot(rel, A[0]);
  const seg = (a, c) => {
    const d = vsub(c, a),
      t = clamp(vdot(vsub(q, a), d) / Math.max(0.00001, vdot(d, d)), 0, 1);
    return Math.hypot(...vsub(q, vadd(a, vmul(d, t))));
  };
  if (['armSleeveContinuous', 'armEndContinuous', 'armSkinContinuous'].includes(shape))
    return Math.hypot(...vsub(q, p[5])) <= Math.hypot(...vsub(q, p[8])) ? 2 : 3;
  if (Math.hypot(...vsub(q, p[2])) < 0.34 || y > 0.53) return 1;
  if (shape === 'joinedCombatLoadout')
    return [2, 3, 4, 5].sort(
      (i, j) => Math.hypot(...vsub(q, centers[i])) - Math.hypot(...vsub(q, centers[j]))
    )[0];
  if (y < -0.22) return x < 0 ? 4 : 5;
  if (Math.abs(x) > 0.3) {
    const i = x < 0 ? 2 : 3,
      j = i === 2 ? 3 : 6;
    return Math.min(seg(p[j], p[j + 1]), seg(p[j + 1], p[j + 2])) < 0.22 ? i : 0;
  }
  return 0;
}
function makeFragments(b) {
  const p = b.fragmentPose;
  if (!p) return [];
  const centers = fragmentCenters(p),
    groups = centers.map(() => startMaterialCapture([])),
    A = rigAxes(vsub(p[1], p[0]), vsub(p[6], p[3]));
  const original = b.points;
  b.points = p.map((q) => ({ p: q }));
  try {
    bodyRig(b, (q, axes, size, col, shape) => {
      const id = bodyGroup(p, q, shape, centers, A);
      if (b.detachedCombatModels.has(id)) emitMeshPrimitives(groups[id], q, axes, size, col, shape);
    });
  } finally {
    b.points = original;
  }
  return groups
    .map((data, i) => {
      if (!data.length) {
        finishMaterialCapture(data);
        return null;
      }
      const lo = [Infinity, Infinity, Infinity],
        hi = [-Infinity, -Infinity, -Infinity];
      for (let j = 0; j < data.length; j += 9)
        for (let k = 0; k < 3; k++) {
          lo[k] = Math.min(lo[k], data[j + k]);
          hi[k] = Math.max(hi[k], data[j + k]);
        }
      const center = lo.map((v, k) => (v + hi[k]) / 2),
        half = hi.map((v, k) => Math.max(0.025, (v - lo[k]) / 2)),
        velocity = blastFragmentVelocity(p, center, b.fragmentOrigin, i);
      for (let j = 0; j < data.length; j += 9) for (let k = 0; k < 3; k++) data[j + k] -= center[k];
      const bodyCollisionHull = [],
        seenCombatBodyEdges = new Set();
      for (let j = 0; j < data.length; j += 9) {
        const v = data.slice(j, j + 3),
          key = v.map((x) => Math.round(x * 10000)).join(':');
        if (!seenCombatBodyEdges.has(key)) {
          seenCombatBodyEdges.add(key);
          bodyCollisionHull.push(v);
        }
      }
      const cached = finishMaterialCapture(data);
      return {
        bodyCollisionHull,
        fragment241: true,
        data: cached.vertices,
        uv: cached.uv,
        p: center,
        v: velocity,
        half,
        rotation237: [0, 0, 0],
        omega237: [(i % 2 ? 1 : -1) * (4 + i * 0.4), 2 + i * 0.45, -3 + i * 0.2],
        life: 9,
        rest: false
      };
    })
    .filter(Boolean);
}
function findCombatBodyHit(o, d, max) {
  let best = null;
  for (const body of bodies) {
    if (body.age >= 8 || body.fragmentCombatModels) continue;
    for (const point of body.points) {
      let v = vsub(point.p, o),
        t = vdot(v, d),
        rad = Math.max(0.13, point.r || 0.13);
      if (t <= 0 || t > max + rad) continue;
      let ds = vdot(v, v) - t * t;
      if (ds > rad * rad) continue;
      let near = Math.max(0, t - Math.sqrt(Math.max(0, rad * rad - ds)));
      if (near < max && (!best || near < best.t)) best = { body, point, t: near };
    }
  }
  return best;
}
function reactBody(body, point, d, strength) {
  if (!body || !point || !point.old) return;
  for (const q of body.points) {
    let distance = Math.hypot(...vsub(q.p, point.p)),
      scale = strength * Math.max(0.18, 1 - distance * 0.65);
    q.old = vsub(q.old, vmul(d, scale));
  }
}
function blastBodies(g) {
  for (const body of bodies) {
    let point = body.points[0],
      delta = vsub(point.p, [g.x, g.y, g.z]),
      dist = Math.hypot(...delta);
    if (
      dist > 7 ||
      !blastVisible(g, { x: point.p[0], y: point.p[1] - 0.6, z: point.p[2] }, (x, y, z) =>
        get(Math.floor(x), Math.floor(y), Math.floor(z))
      )
    )
      continue;
    let d = vnorm(vadd(delta, [0, 1.4, 0]));
    if (body.fragments) {
      for (let f of body.fragments) {
        f.v = vadd(f.v, vmul(d, Math.max(0, 7 - dist) * 0.55));
        f.rest = false;
        f.flat241 = null;
        f.settle241 = 0;
        f.omega237 = f.omega237.map((v, i) => v + (i === 1 ? 2 : -1) * Math.max(0, 7 - dist) * 0.4);
      }
    } else {
      setBlastParts(body, [g.x, g.y, g.z]);
      reactBody(body, point, d, 0.12 * (1 - dist / 7));
    }
  }
}
const tickCombatModels = updateBodies;
updateBodies = function (dt) {
  tickCombatModels(dt);
  const solid = (x, y, z) => get(x, y, z);
  for (const b of bodies) {
    if (!b.fragmentPose) continue;
    if (!b.fragments) b.fragments = makeFragments(b);
    for (const f of b.fragments) {
      if (f.life > 0) {
        const impact = stepDebris(f, dt, solid, blocks, voxelMutation);
        if (impact > 1.8 && !f.hit238) {
          f.hit238 = true;
          spatial('body', { x: f.p[0], y: f.p[1] - 0.85, z: f.p[2] }, Math.min(0.3, impact * 0.035));
        }
      }
    }
    b.fragments = b.fragments.filter((f) => f.life > 0);
  }
  for (const f of combatParticleEffects) {
    const impact = stepDebris(f, dt, solid, blocks, voxelMutation);
    if (f.helmetDebris && impact > 1.0 && performance.now() - (f.lastHit237 || -1000) > 135) {
      f.lastHit237 = performance.now();
      spatial(
        'helmetLand',
        { x: f.p[0], y: f.p[1] - 0.85, z: f.p[2] },
        Math.min(0.46, 0.1 + impact * 0.045),
        'metal'
      );
    }
  }
  combatParticleEffects = combatParticleEffects.filter((f) => f.life > 0);
};
const drawUpload = upload;
upload = function (m) {
  if (m === dynamic && state !== 'menu') {
    for (const f of combatParticleEffects) {
      if (f.terrainChunk305 && cfg.effects === false) continue;
      const A = debrisAxes(f.rotation237);
      if (f.parts) {
        for (const g of f.parts) {
          const v = [g.x + g.w / 2, g.y + g.h / 2, g.z + g.d / 2],
            p = f.p.map((q, i) => q + A.reduce((n, a, j) => n + a[i] * v[j], 0));
          emitMeshPrimitives(m.data, p, A, [g.w, g.h, g.d], g.c, g.shape);
        }
      } else
        emitTerrainChip(m, f.p, f.half.map(x => x * 2*(f.terrainChunk305?clamp(f.life / .3, 0, 1): 1)), f.c, "worldFragment94", f.terrainSurface, A);
    }
    for (const b of bodies) {
      if (!b.fragments) continue;
      for (const f of b.fragments) {
        if (player && Math.hypot(f.p[0] - player.x, f.p[2] - player.z) > 48) continue;
        const A = debrisAxes(f.rotation237),
          d = f.data,
          start = m.data.length;
        for (let j = 0; j < d.length; j += 9) {
          const p = f.p.map((v, i) => v + A.reduce((n, a, k) => n + a[i] * d[j + k], 0)),
            n = [0, 1, 2].map((i) => A.reduce((v, a, k) => v + a[i] * d[j + 3 + k], 0));
          m.data.push(...p, ...n, d[j + 6], d[j + 7], d[j + 8]);
        }
        appendMaterialUV(m.data, start, f.uv);
      }
    }
  }
  return drawUpload(m);
};
const eventCombatModels = netEvent;
netEvent = function (e) {
  if (e.type === 'helmet103') {
    helmetFly(e.x, e.y, e.z, e.dx, e.dz);
    return;
  }
  return eventCombatModels(e);
};
const respCombatModels = respawn;
respawn = function () {
  respCombatModels();
  equipProtection(
    player,
    protectionId('helmet', ownedEquipmentState.helmetType, ownedEquipmentState.helmet),
    protectionId('vest', ownedEquipmentState.vestType, ownedEquipmentState.vest),
    classDef.armor
  );
  player.deathImpact = null;
  spectatorCombatModels = null;
};
const startCombatModels = start;
start = function () {
  combatParticleEffects = [];
  spectatorCombatModels = null;
  let r = startCombatModels();
  if (player) {
    equipProtection(
      player,
      protectionId('helmet', ownedEquipmentState.helmetType, ownedEquipmentState.helmet),
      protectionId('vest', ownedEquipmentState.vestType, ownedEquipmentState.vest),
      classDef.armor
    );
  }
  return r;
};
