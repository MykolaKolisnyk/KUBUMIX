// Безпечна поява і вибір команди; відбір секторів світу та показ спорядження на тілі бійця.

'use strict';

// Безпечна точка появи: перевірка поверхні та корекція позиції.
function safeSurface(a) {
  if (!a || ![a.x, a.y, a.z].every(Number.isFinite) || a.y < TERRAIN_SURFACE_HEIGHT - 0.05 || a.y > H - 1) return false;
  return (
    !collides(a.x, a.y, a.z, 0.3, 1.76) && !!get(Math.floor(a.x), Math.floor(a.y - 0.08), Math.floor(a.z))
  );
}
fixSpawn = function (a, force = false) {
  if (!a) return false;
  if (!force && (safeSurface(a) || activeLocalSpawnDrop(a))) return false;
  let p = spawnPoint(a.team, a);
  if (!p || !safeSurface(p)) {
    let base = bases[a.team % 4] || bases[0],
      best = Infinity;
    p = null;
    for (let y = TERRAIN_SURFACE_HEIGHT; y < H - 1; y++)
      for (let x = 2; x < N - 2; x++)
        for (let z = 2; z < N - 2; z++) {
          let q = { x: x + 0.5, y, z: z + 0.5 };
          if (!safeSurface(q)) continue;
          let cost = Math.hypot(q.x - base[0], q.z - base[1]) + (y - TERRAIN_SURFACE_HEIGHT) * 8;
          if (cost < best) {
            best = cost;
            p = q;
          }
        }
  }
  if (!p) return false;
  resetSpawnPose(a, p);
  return true;
};
// Підключення вибору команди до попереднього механізму розгортання.
const selectDeploymentMenu = selectTeam;
selectTeam = function (t) {
  const r = selectDeploymentMenu(t);
  if (!netActive && state === 'play' && player) {
    fixSpawn(player, true);
    beginLocalSpawnDrop(player);
    for (let b of bots) if (!safeSurface(b)) {
      fixSpawn(b);
      beginLocalSpawnDrop(b);
    }
    last = performance.now();
  }
  return r;
};

// Спорядження персонажа: кеш моделей, розташування та показ на тілі.
// Кеш нормалізованих авторських деталей. Жодна дрібна GLB-деталь не відкидається.
const stowCache = new Map();
function stowMesh(key, make) {
  let m = stowCache.get(key);
  if (m) return m;
  let source = make();
  if (!source?.length) return [];
  let lo = [Infinity, Infinity, Infinity],
    hi = [-Infinity, -Infinity, -Infinity];
  for (let g of source) {
    for (let [i, k, d] of [
      [0, 'x', 'w'],
      [1, 'y', 'h'],
      [2, 'z', 'd']
    ]) {
      lo[i] = Math.min(lo[i], g[k]);
      hi[i] = Math.max(hi[i], g[k] + g[d]);
    }
  }
  let center = lo.map((n, i) => (n + hi[i]) / 2),
    span = Math.max(...hi.map((n, i) => n - lo[i]));
  if (!(span > 0)) return [];
  const parts = source
    .map((g) => ({
      x: (g.x - center[0]) / span,
      y: (g.y - center[1]) / span,
      z: (g.z - center[2]) / span,
      w: g.w / span,
      h: g.h / span,
      d: g.d / span,
      c: g.c,
      shape: g.shape
    }));
  if (stowCache.size > 200) stowCache.clear();
  stowCache.set(key, parts);
  return parts;
}
function carriedDeploymentMenu(a) {
  const own = a === player || a.own,
    v = own ? a : visualLoadout(a),
    active = own
      ? slot
      : !a.dead &&
          performance.now() - (a.throwAt ?? -1e9) < 640 &&
          !isMine(a.throwKind) &&
          !isLauncher(a.throwKind)
        ? 6
        : !netActive && performance.now() < (a.digUntil || 0)
          ? 7
          : displaySlot(a),
    gun = classes[own ? equipped : v.primaryWeaponClass]?.gun || 'KX12',
    side = own ? ownedEquipmentState.side : v.side110,
    knife = own ? knifeChoice : v.knife123 || 'bx01',
    special = own ? selectedSpecialKind : v.specialKind147 || 'qx01',
    grenade = own ? selectedGrenadeKind : v.grenadeKind147 || 'gx01',
    finish = own ? primaryFinishSelection : v.finish110 || 0,
    sideFinish = own ? sideFinishSelection : v.sideFinish110 || 0,
    grenades = own ? ownedEquipmentState.grenades : (v.snapshotGrenadeCount ?? a.snapshotGrenadeCount),
    specials = own ? selectedSpecialAmmo : (v.snapshotSpecialAmmo ?? a.snapshotSpecialAmmo);
  return [
    {
      id: 1,
      key: 'gun:' + gun + ':' + finish + ':' + (own ? primaryOpticSelection : v.optic116),
      make: () => combatFirearm(gun, side, finish, own ? primaryOpticSelection : v.optic116).mesh,
      size: Math.min(0.86, modelLength(gun)),
      pos: [-0.14, 0.22, 0],
      angle: -0.48,
      mount: 'back'
    },
    {
      id: 2,
      key: 'side:' + side + ':' + sideFinish + ':' + (own ? sideOpticSelection : v.sideOptic116),
      make: () => combatFirearm('PISTOL', side, sideFinish, own ? sideOpticSelection : v.sideOptic116).mesh,
      size: Math.min(0.28, modelLength('PISTOL', side)),
      pos: [0.3, 0.015, -0.035],
      angle: 0,
      mount: 'side'
    },
    {
      id: knife === 'bx06' ? 7 : 4,
      key: 'tool:' + knife,
      make: () => (knife === 'bx06' ? gearModel(7) : knifeMesh(knife)),
      size: knife === 'bx06' ? 0.49 : 0.28,
      pos: knife === 'bx06' ? [0.25, 0.19, 0] : [-0.3, 0.025, 0.045],
      angle: knife === 'bx06' ? 0.14 : 0,
      mount: knife === 'bx06' ? 'back' : 'side'
    },
    {
      id: 8,
      key: 'special:' + special,
      make: () => specialMesh(special),
      size: isLauncher(special) ? 1.2 : 0.19,
      pos: isLauncher(special) ? [0.13, 0.23, 0] : [0.2, 0.055, 0],
      angle: isLauncher(special) ? 0.47 : 0,
      mount: isLauncher(special) ? 'back' : 'belt'
    },
    {
      id: 6,
      key: 'grenade:' + grenade,
      make: () => grenadeModel(grenade),
      size: 0.145,
      pos: [-0.19, 0.075, -0.225],
      angle: 0,
      mount: 'front'
    }
  ].filter(
    (o) =>
      o.id !== active &&
      !(o.id === 8 && specials != null && specials <= 0) &&
      !(o.id === 6 && grenades != null && grenades <= 0) &&
      !(o.id === 7 && isLauncher(special) && active !== 8 && specials !== 0)
  );
}
// Притискаємо лопату до фактичної задньої поверхні форми/спорядження.
// Розміри та положення деталей беруться з тих самих авторських GLB,
// які малює classGear; не припускаємо наявність сумки лише за роллю.
const shovelProjectionCache = new WeakMap();
function shovelLocalProjection(model, scale, angle) {
  const key = scale + ':' + angle;
  let cache = shovelProjectionCache.get(model);
  if (!cache) shovelProjectionCache.set(model, cache = new Map());
  if (cache.has(key)) return cache.get(key);
  const co = Math.cos(angle), si = Math.sin(angle),
    projection = [[si,0,-co],[-co,0,-si],[0,1,0]];
  const bounds = model.map(g => {
    const center = [g.x+g.w/2,g.y+g.h/2,g.z+g.d/2], half = [g.w/2,g.h/2,g.d/2];
    return [projection.map(row=>vdot(row,center)*scale),
      projection.map(row=>row.reduce((sum,v,i)=>sum+Math.abs(v)*half[i],0)*scale)];
  });
  cache.set(key,bounds);
  return bounds;
}
function shovelBackDepth(p, palette, role, model, coords, scale, angle, detail = true) {
  const bodyWidth = actorBodyWidth(role);
  const parts = [{ center: [0, 0.25, 0], size: [bodyWidth, 0.57, 0.415] }];
  if (palette && typeof classGearLayouts !== 'undefined' && classGearLayouts) {
    const key = [role, 0, Number(palette.helmetOn !== false), palette.helmetType ? 'asset' : 'legacy',
      Number(palette.vestOn !== false), !palette.vestType ? 'legacy' : palette.vestType === 'none' ? 'none' : 'asset',
      Number(!!detail), Number(!!compactActorGeometry)].join(':');
    const layout = classGearLayouts[classGearVariants?.[key]] || [];
    const medicKit = role === 'medic' ? medicKits?.[palette.skinVariant] : null;
    for (const original of layout) {
      const part = medicKit?.[original.sourceIndex304] || original;
      if (part.starterOnly && !classBackPouchVisible(palette.skinVariant || 0, role)) continue;
      if (part.protection === 'vest') {
        for (const m of protectionMesh('vest', palette.vestType, detail && !compactActorGeometry))
          parts.push({center:[m.x + m.w/2, actorGearY(m.y + m.h/2, p), m.z + m.d/2],size:[m.w,m.h,m.d]});
      } else if (!part.protection && part.anchor !== 'head' && part.center[2] > 0) {
        parts.push({center:[part.center[0],part.anchor === 'torso' ? actorGearY(part.center[1],p) : part.center[1],part.center[2]],size:part.size});
      }
    }
  }
  // Визначаємо перетин кожної частини лопати з кожною деталлю спини в
  // єдиній системі тулуба. Найзадніша контактна поверхня визначає кріплення.
  // Кеш лише локальних незмінних меж моделі: поза тулуба та спорядження
  // залишаються живими, тому нахил і заміна спорядження не застарівають.
  let depth = -Infinity;
  for (const [c,r] of shovelLocalProjection(model,scale,angle)) {
    for (const part of parts) {
      const [x,y,z] = part.center, [w,h,d] = part.size;
      if (Math.abs(coords[0]+c[0]-x) > r[0]+w/2 || Math.abs(coords[1]+c[1]-y) > r[1]+h/2) continue;
      depth = Math.max(depth,z+d/2-(c[2]-r[2])-.008);
    }
  }
  return Number.isFinite(depth) ? depth : .2075;
}
function mountInventory(a, p, emit, palette = null, detail = true) {
  if (!a || a.dead || a.zombie || !player) return;
  let A = rigAxes(vsub(p[1], p[0]), vsub(p[6], p[3])),
    [s, u, back] = A,
    role = roleKey(a.localClassRole || a.role || a.cls || 'assault'),
    vest = a.vest !== false && (a.armor == null || a.armor > 0),
    pack = role === 'medic' || role === 'engineer' || role === 'recon' || (role === 'support' && vest);
  for (let item of carriedDeploymentMenu(a)) {
    let model = stowMesh(item.key, item.make);
    if (!model.length) continue;
    let c = Math.cos(item.angle),
      t = Math.sin(item.angle),
      long = vadd(vmul(u, -c), vmul(s, t)),
      wide = vadd(vmul(s, c), vmul(u, t)),
      G =
        item.mount === 'belt'
          ? [s, back, vmul(u, -1)]
          : item.mount === 'front'
            ? [s, u, back]
            : [long, wide, back],
      coords = item.pos.slice();
    if (item.id === 7 && item.mount === 'back') {
      // Лезо лопати лежить пласкою стороною на спині, а не ребром.
      G = [long, back, vmul(wide, -1)];
      coords[0] = 0.18;
      coords[1] = actorGearY(coords[1], p);
      coords[2] = shovelBackDepth(p, palette, role, model, coords, item.size, item.angle, detail);
    } else if (item.mount === 'back' || item.mount === 'belt') {
      let min = Infinity;
      for (const g of model) {
        let center = [g.x + g.w / 2, g.y + g.h / 2, g.z + g.d / 2],
          sizes = [g.w, g.h, g.d];
        let z =
          center.reduce((v, n, i) => v + n * vdot(G[i], back), 0) -
          sizes.reduce((v, n, i) => v + n * 0.5 * Math.abs(vdot(G[i], back)), 0);
        min = Math.min(min, z * item.size);
      }
      coords[2] = (item.mount === 'belt' ? 0.198 : pack ? 0.315 : vest ? 0.248 : 0.195) - min - 0.012;
    }
    let pos = p[0].slice();
    for (let [i, v] of coords.entries()) pos = vadd(pos, vmul(A[i], v));
    for (let g of model) {
      let q = pos.slice();
      for (let [i, v] of [g.x + g.w / 2, g.y + g.h / 2, g.z + g.d / 2].entries())
        q = vadd(q, vmul(G[i], v * item.size));
      emit(
        q,
        G,
        [g.w * item.size, g.h * item.size, g.d * item.size],
        g.c,
        g.shape
      );
    }
  }
}
const swapStates = new WeakMap();
let swapDraw = null;
function drawVoxelBodyWithInventory(p, P, emit, armed = false, preview = false, ...rest) {
  const a = actorEquipment,
    prior = swapDraw;
  swapDraw = null;
  if (a && armed && !preview && !P.zombie) {
    let active = a === player ? slot : displaySlot(a),
      now = performance.now(),
      sw = swapStates.get(a);
    if (!sw) {
      sw = { active, at: -Infinity };
      swapStates.set(a, sw);
    } else if (sw.active !== active) {
      sw.active = active;
      sw.at = now;
    }
    swapDraw = { t: clamp((now - sw.at) / 260, 0, 1) };
  }
  try {
    let r = drawEquippedVoxelBody(p, P, emit, armed, preview, ...rest);
    if (armed && !preview && !P.zombie) mountInventory(a, p, emit, P, rest[2] ?? true);
    return r;
  } finally {
    swapDraw = prior;
  }
}

