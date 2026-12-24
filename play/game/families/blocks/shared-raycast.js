// Трасує промінь крізь сітку вокселів до першого придатного блока.
'use strict';

function voxelRay(get, x, y, z, dx, dy, dz, max = 70, includeWater = false, world = null, n = 0, height = 0) {
  if (
    !Number.isFinite(max) ||
    max <= 0 ||
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    !Number.isFinite(z) ||
    !Number.isFinite(dx) ||
    !Number.isFinite(dy) ||
    !Number.isFinite(dz)
  )
    return { t: 0 };
  let a = Math.floor(x),
    b = Math.floor(y),
    c = Math.floor(z),
    sx = Math.sign(dx),
    sy = Math.sign(dy),
    sz = Math.sign(dz),
    tx = sx ? ((sx > 0 ? a + 1 : a) - x) / dx : Infinity,
    ty = sy ? ((sy > 0 ? b + 1 : b) - y) / dy : Infinity,
    tz = sz ? ((sz > 0 ? c + 1 : c) - z) / dz : Infinity,
    ix = sx ? Math.abs(1 / dx) : Infinity,
    iy = sy ? Math.abs(1 / dy) : Infinity,
    iz = sz ? Math.abs(1 / dz) : Infinity,
    t = 0,
    la = a,
    lb = b,
    lc = c;
  if (!sx && !sy && !sz) return { t: max };
  // Не виділяємо масив координат на кожному кроці DDA; створюємо його лише при зіткненні.
  while (t < max) {
    // Поточний плоский буфер карти дозволяє читати вокселі без
    // виклику sample/inside/idx на кожному кроці. Довільні sampler-и
    // (включно зі старими мережевими матеріалами) зберігають попередній шлях.
    const material = world
      ? (a >= 0 && c >= 0 && a < n && c < n && b >= 0 && b < height ? world[a + n * (c + n * b)] : 0)
      : get(a, b, c);
    if (material && (includeWater || material !== 24)) return { t, a, b, c, last: [la, lb, lc] };
    la = a;
    lb = b;
    lc = c;
    if (tx <= ty && tx <= tz) {
      t = tx;
      tx += ix;
      a += sx;
    } else if (ty <= tz) {
      t = ty;
      ty += iy;
      b += sy;
    } else {
      t = tz;
      tz += iz;
      c += sz;
    }
  }
  return { t: max };
}
const BUILD_REACH = 4.5;
function canPlace(v, actors, get, n, h, combat = true) {
  if (!v || v.length !== 3) return false;
  let [x, y, z] = v;
  if (
    ![x, y, z].every(Number.isInteger) ||
    x < 0 ||
    x >= n ||
    z < 0 ||
    z >= n ||
    y <= 0 ||
    y >= h - 1 ||
    (combat && y >= BUILD_TOP_HEIGHT) ||
    get(x, y, z)
  )
    return false;
  return !actors.some(
    (e) =>
      !e.dead &&
      !e.awaitingDeployment &&
      e.x + 0.29 > x &&
      e.x - 0.29 < x + 1 &&
      e.z + 0.29 > z &&
      e.z - 0.29 < z + 1 &&
      e.y < y + 1 &&
      e.y + 1.72 - 0.45 * (e.crouchAmount || 0) > y
  );
}
// Надаємо перевагу явно влученій грані. При погляді вниз на край чи порожнечу продовжуємо блок опори гравця в напрямі погляду. Однакове визначення на хості й клієнті.
function bridgePlacement(actor, origin, direction, hit, actors, get, n, h, reach = BUILD_REACH) {
  const valid = (v) =>
    canPlace(v, actors, get, n, h) &&
    Math.hypot(v[0] + 0.5 - origin[0], v[1] + 0.5 - origin[1], v[2] + 0.5 - origin[2]) <= reach + 0.35;
  const normal = hit?.a !== undefined && valid(hit.last) ? hit.last : null;
  const y = Math.floor(actor.y - 0.08);
  if (normal && normal[1] >= y) return normal;
  if (direction[1] > -0.28 || Math.abs(actor.y - y - 1) > 0.18) return normal;
  const supports = [];
  for (let x = Math.floor(actor.x - 0.29); x <= Math.floor(actor.x + 0.29); x++)
    for (let z = Math.floor(actor.z - 0.29); z <= Math.floor(actor.z + 0.29); z++)
      if (get(x, y, z)) supports.push([x, z]);
  if (!supports.length) return normal;
  const dx = direction[0],
    dz = direction[2],
    horizontal = Math.hypot(dx, dz);
  if (horizontal < 0.025) return normal;
  const axes =
    Math.abs(dx) >= Math.abs(dz)
      ? [
          [Math.sign(dx), 0, Math.abs(dx)],
          [0, Math.sign(dz), Math.abs(dz)]
        ]
      : [
          [0, Math.sign(dz), Math.abs(dz)],
          [Math.sign(dx), 0, Math.abs(dx)]
        ];
  // Стоячи на стику, вибираємо провідну опору в бажаному напрямі. Іншу вісь пробуємо лише для навмисного діагонального погляду.
  for (const [sx, sz, strength] of axes) {
    if (strength < horizontal * 0.32) continue;
    const ordered = supports
      .slice()
      .sort(
        (a, b) =>
          (b[0] - a[0]) * sx + (b[1] - a[1]) * sz ||
          Math.hypot(a[0] + 0.5 - actor.x, a[1] + 0.5 - actor.z) -
            Math.hypot(b[0] + 0.5 - actor.x, b[1] + 0.5 - actor.z)
      );
    for (const [x, z] of ordered) {
      const v = [x + sx, y, z + sz];
      if (valid(v)) return v;
    }
  }
  return normal;
}

// Вода поширюється лише в порожні комірки: вниз або вбік від наявної
// води. Черга обмежує роботу за такт; рівень не може зрости сам по собі.
function createWaterFlow() { return {queue:[], head:0, pending:new Set(), elapsed:0}; }
function queueWaterCell(flow, x,y,z,n,h) {
  if (![x,y,z].every(Number.isInteger) || x<0 || x>=n || z<0 || z>=n || y<=0 || y>=h) return;
  const key=x+n*(z+n*y);
  if(flow.pending.has(key)||flow.pending.size>=8192)return;
  flow.pending.add(key);flow.queue.push([x,y,z,key]);
}
function advanceWaterFlow(flow, get, n,h, write, budget=12, dt=1/60) {
  // Наступна хвиля починається через чверть секунди. Нові комірки
  // цього кроку не поширюються в межах тієї ж хвилі.
  if(flow.head>=flow.queue.length){flow.elapsed=0;return 0;}
  flow.elapsed=Math.min(.5,flow.elapsed+Math.max(0,Math.min(.1,Number.isFinite(dt)?dt:0)));
  if(flow.elapsed+.00001<.25)return 0;
  flow.elapsed-=.25;
  const waveEnd=flow.queue.length;
  let placed=0, scanned=0;
  while(flow.head<waveEnd && scanned++<budget*8 && placed<budget) {
    const [x,y,z,key]=flow.queue[flow.head++];
    flow.pending.delete(key);
    if(get(x,y,z)!==0)continue;
    if(get(x,y+1,z)!==24&&get(x-1,y,z)!==24&&get(x+1,y,z)!==24&&get(x,y,z-1)!==24&&get(x,y,z+1)!==24)continue;
    write(x,y,z,24);
    if(get(x,y,z)!==24)continue;
    placed++;
    for(const [a,b,d] of [[0,-1,0],[-1,0,0],[1,0,0],[0,0,-1],[0,0,1]])
      if(get(x+a,y+b,z+d)===0)queueWaterCell(flow,x+a,y+b,z+d,n,h);
  }
  if(flow.head>=flow.queue.length){flow.head=0;flow.queue.length=0;}
  else if(flow.head>=512){flow.queue=flow.queue.slice(flow.head);flow.head=0;}
  return placed;
}
