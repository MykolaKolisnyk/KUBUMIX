// Фізичні та математичні примітиви руху: колізії, прискорення, стрибок, стан і прогнозування. Налаштування класів — у їхніх behaviors/movement.js.

'use strict';
// Лише візуальне відображення: швидкий згин колін і повільніше плавне відновлення.
function calculateLandingDepth(speed) {
  return Math.max(0, Math.min(0.32, (Math.max(0, Number(speed) || 0) - 3) * 0.024));
}
function startLandingAnimation(m, speed) {
  const depth = calculateLandingDepth(speed);
  if (depth <= 0) return false;
  m.landingPeak = depth;
  m.landingAge = 0;
  return true;
}
function advanceLandingAnimation(m, dt) {
  const peak = m.landingPeak || 0;
  if (!peak) return 0;
  const attack = 0.05, recovery = 0.34 + peak * 0.8;
  m.landingAge = (m.landingAge || 0) + Math.max(0, dt);
  const t = m.landingAge;
  const ease = x => x * x * (3 - 2 * x);
  if (t < attack) return peak * ease(t / attack);
  const q = Math.min(1, (t - attack) / recovery);
  if (q >= 1) m.landingPeak = 0;
  return peak * (1 - ease(q));
}
function eyeHeight(p) {
  return 1.55 - 0.44 * Math.max(0, Math.min(1, p?.crouchAmount || 0));
}
function updateCrouchStance(value, want, dt, blocked) {
  let v = Math.max(0, Math.min(1, value || 0)),
    next = v + (Number(want) - v) * Math.min(1, dt * 10);
  if (Math.abs(next - Number(want)) < 0.01) next = Number(want);
  if (next < v && blocked(1.72 - 0.45 * next)) return v;
  return next;
}

function getPlayerStamina(p) {
  return Number.isFinite(p.stamina) ? Math.max(0, Math.min(1, p.stamina)) : 1;
}
// Допоміжний алгоритм пошуку вільного місця появи.
function isSpawnCellFree(x, y, z, actors, actor) {
  return !actors.some(a => a && a !== actor && !a.dead && !a.awaitingDeployment &&
    Math.abs(a.y - y) < 1.9 && Math.hypot(a.x - x, a.z - z) < 1.1);
}
function pickSpawn(get, n, h, surface, base, actors = [], team = 0, actor = null, avoidActors = true) {
  if (!Number.isInteger(n) || !Number.isInteger(h) || n < 3 || h < 3) return null;
  const cx = Math.max(1, Math.min(n - 2, Math.floor(Number(base?.[0]) || n / 2))),
    cz = Math.max(1, Math.min(n - 2, Math.floor(Number(base?.[1]) || n / 2))),
    sy = Math.max(1, Math.min(h - 2, Math.floor(surface) || 1));
  const live = avoidActors ? actors.filter(a => a && a !== actor && !a.dead && !a.awaitingDeployment) : [];
  // Надаємо перевагу місцям на рівні землі біля бази команди. Вище чи нижче шукаємо лише за відсутності придатної поверхні поруч.
  const layers = [];
  for (let d = 0; d < h; d++) {
    if (sy + d < h - 1) layers.push(sy + d);
    if (d && sy - d >= 1) layers.push(sy - d);
  }
  const solidFloor = t => !!t && t !== 24;
  const safe = (x, y, z) => solidFloor(get(x, y - 1, z)) &&
    !get(x, y, z) && !get(x, y + 1, z) &&
    isSpawnCellFree(x + 0.5, y, z + 0.5, live, actor);
  const search = (radius, ys, from = 0) => {
    for (let r = from; r <= radius; r++) {
      let best = null, score = -Infinity;
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const x = cx + dx, z = cz + dz;
        if (x < 1 || x >= n - 1 || z < 1 || z >= n - 1) continue;
        for (const y of ys) {
          if (!safe(x, y, z)) continue;
          let nearestEnemy = 12;
          for (const a of live) if (a.team !== team && Math.abs(a.y - y) < 2)
            nearestEnemy = Math.min(nearestEnemy, Math.hypot(a.x - x - 0.5, a.z - z - 0.5));
          const rank = -Math.abs(y - sy) * 3 - Math.hypot(dx, dz) + nearestEnemy * 0.2;
          if (rank > score) {
            best = { x: x + 0.5, y, z: z + 0.5 };
            score = rank;
          }
        }
      }
      if (best) return best;
    }
    return null;
  };
  const near = Math.min(12, n - 2), max = Math.max(cx - 1, n - 2 - cx, cz - 1, n - 2 - cz);
  return search(near, layers.filter(y => y >= sy && y <= sy + 4)) ||
    search(near, layers) || search(max, layers, near + 1);
}
// Піднімаємо нового персонажа над його безпечною підлогою; приземлення виконує гравітація.
function beginSpawnDrop(p, solid) {
  if (!p || p.dead || p.spawnFallActive || ![p.x, p.y, p.z].every(Number.isFinite)) return false;
  const h = 1.72;
  if (solid(p.x, p.y, p.z, h) || !solid(p.x, p.y - 0.065, p.z, h)) return false;
  p.spawnFallActive = false;
  for (const lift of [0.42, 0.28, 0.14]) {
    if (solid(p.x, p.y + lift, p.z, h)) continue;
    p.y += lift;
    p.vy = 0;
    p.crouchAmount = 0;
    p.actorMotionState = null;
    p.fallStartHeight = p.y;
    p.fallDamage104 = 0;
    p.spawnFallActive = true;
    return true;
  }
  return false;
}
function resetPlayerMovement(p) {
  p.spawnFallActive = false;
  p.escapeMove119 = null;
  p.moveVX295 = 0;
  p.moveVZ295 = 0;
  p.turnRate295 = 0;
  p.stamina = 1;
  p.staminaRecoveryRemaining = 0;
  p.sprintLocked = false;
  p.sprint104 = false;
  p.fallStartHeight = null;
  p.fallDamage104 = 0;
  p.landingSequence = 0;
  p.landingSpeed541 = 0;
}
function isStaminaGrounded(p, solid) {
  return (p.vy || 0) <= 0.01 && solid(p.x, p.y - 0.065, p.z, 1.72 - 0.45 * (p.crouchAmount || 0));
}
function isForwardSprint(inp) {
  return !!inp.run && (inp.f || 0) > 0.05 && Math.abs(inp.s || 0) <= 0.001;
}
function hasSprintIntent(p, inp, behavior = classMovementFor(p)) {
  return (
    !!p &&
    isForwardSprint(inp) &&
    !inp.crouch &&
    (p.crouchAmount || 0) < behavior.sprintCrouchLimit &&
    !p.sprintLocked &&
    getPlayerStamina(p) > 0
  );
}
function updatePlayerStamina(p, inp, aiming, dt, grounded = true, behavior = classMovementFor(p)) {
  const f = inp.f || 0,
    s = inp.s || 0,
    want = isForwardSprint(inp) && !inp.crouch && (p.crouchAmount || 0) < behavior.sprintCrouchLimit && !aiming;
  let energy = getPlayerStamina(p);
  if (!grounded) {
    p.sprint104 = !!p.sprint104 && want && !p.sprintLocked && energy > 0;
    return p.sprint104;
  }
  if (!inp.run && energy >= 0.2) p.sprintLocked = false;
  const sprint = want && !p.sprintLocked && energy > 0;
  dt = Math.max(0, Math.min(0.12, Number(dt) || 0));
  if (sprint) {
    energy = Math.max(0, energy - dt / behavior.sprintDuration);
    p.staminaRecoveryRemaining = behavior.staminaRecoveryDelay;
    if (energy <= 1e-8) {
      energy = 0;
      p.sprintLocked = true;
    }
  } else {
    p.staminaRecoveryRemaining = Math.max(0, (p.staminaRecoveryRemaining || 0) - dt);
    if (p.staminaRecoveryRemaining === 0) energy = Math.min(1, energy + dt / behavior.staminaRecoveryDuration);
    if (!inp.run && energy >= 0.2) p.sprintLocked = false;
  }
  p.stamina = energy;
  p.sprint104 = sprint && energy > 0;
  return sprint;
}
function calculateFallDamage(drop, maxHp = 100) {
  if (!Number.isFinite(drop) || drop <= 2.04) return 0;
  const blocks = Math.max(0, drop - 2),
    damage = Math.min(100, Math.round((blocks * (blocks + 1)) / 2));
  return drop >= 20 ? Math.max(100, Number(maxHp) || 100) : damage;
}

function moveIntent(p, base, inp, aiming = false, dt = 0, staminaEnabled = true, grounded = true, behavior = classMovementFor(p)) {
  const f = inp.f || 0,
    s = inp.s || 0,
    c = Math.max(0, Math.min(1, p.crouchAmount || 0)),
    sprint = staminaEnabled
      ? updatePlayerStamina(p, inp, aiming, dt, grounded, behavior)
      : (p.sprint104 = isForwardSprint(inp) && !inp.crouch && c < behavior.sprintCrouchLimit && !aiming),
    speed =
      (base *
        protectionSpeed(p) *
        (sprint ? (p.zombie ? 1.38 : behavior.sprintMultiplier) : 1) *
        (1 - behavior.crouchPenalty * c) *
        (aiming ? behavior.aimMultiplier : 1)) /
      Math.max(1, Math.hypot(f, s)),
    a = p.yaw;
  return [(Math.sin(a) * f + Math.cos(a) * s) * speed, (-Math.cos(a) * f + Math.sin(a) * s) * speed];
}

function movementWaterAmount(p, h, surface) {
  if (!surface) return 0;
  // Три рівні занурення: ноги, середина тіла, голова; без проміжного масиву.
  let wet = 0;
  if (surface(p.x, p.y + .1, p.z) === 24) wet++;
  if (surface(p.x, p.y + h * .5, p.z) === 24) wet++;
  if (surface(p.x, p.y + (h - .08), p.z) === 24) wet++;
  return wet / 3;
}

// Плавучість є лише в реально зануреній позиції. Ціль — тримати
// верх тулуба над поверхнею, без імпульсів повторного стрибка.
function swimWaterTop(p,h,surface) {
  if (!surface) return null;
  const low=Math.floor(p.y-1.15),high=Math.floor(p.y+h-.08);
  for(let y=high;y>=low;y--){
    if(surface(p.x,y+.5,p.z)!==24)continue;
    let top=y+1;
    while(top<y+193&&surface(p.x,top+.5,p.z)===24)top++;
    return top;
  }
  return null;
}
// Підйом на занурену сходинку або берег. Опора перед ногами
// має залишатися ціллю, навіть коли верх сходинки вже вільний.
function swimExitFeet(p,h,solid,vx,vz,top) {
  if(top===null||Math.hypot(vx,vz)<.12)return null;
  const speed=Math.hypot(vx,vz), directions=[[vx/speed,vz/speed]];
  if(Math.abs(vx)>.12&&Math.abs(vz)>.12)directions.push([Math.sign(vx),0],[0,Math.sign(vz)]);
  let best=null;
  for(const [dx,dz] of directions){
    const x=p.x+dx*.55,z=p.z+dz*.55;
    // Перевіряємо лише сусідні поверхні. Далекий підйом забезпечує
    // плавучість; межа виходу лишається один блок над водою.
    const low=Math.ceil(p.y-.12),high=top+1;
    for(let level=low;level<=high;level++){
      const y=level+.04;
      if(y<p.y-.06||!solid(x,y-.10,z,h)||solid(x,y,z,h)||solid(p.x,y,p.z,h))continue;
      // Не перетягуємо вгору над опорою, на якій вже стоїмо.
      if(solid(p.x,y-.10,p.z,h)&&!solid(x,p.y,z,h))continue;
      // Підйом має бути можливим без проходження крізь стелю.
      let blocked=false;
      for(let sy=p.y+.10;sy<y;sy+=.10)if(solid(p.x,sy,p.z,h)){blocked=true;break;}
      if(blocked)continue;
      if(best===null||y<best)best=y;
      break;
    }
  }
  return best;
}
function simulatePlayerMovement(p, vx, vz, dt, jump, solid, smooth = true, legacy = false, surface = null, edgeJump = true, behavior = classMovementFor(p), swimHeld = false, swimFast = false) {
  p.fallDamage104 = 0;
  if (!Number.isFinite(dt) || dt <= 0) return false;
  dt = Math.min(0.12, dt);
  vx = Number.isFinite(vx) ? vx : 0;
  vz = Number.isFinite(vz) ? vz : 0;
  let h = 1.72 - 0.45 * (p.crouchAmount || 0);
  let grounded = solid(p.x, p.y - 0.065, p.z, h),
    m = p.actorMotionState;
  if (grounded && (!Number.isFinite(p.fallStartHeight) || Math.abs(p.vy || 0) < 0.01)) p.fallStartHeight = p.y;
  else if (!Number.isFinite(p.fallStartHeight)) p.fallStartHeight = p.y;
  if (!m || m.spawn !== p.spawn || Math.hypot(p.x - m.x, p.z - m.z) > 1.5)
    m = p.actorMotionState = { vx: 0, vz: 0, x: p.x, z: p.z, spawn: p.spawn };
  const ice = grounded && surface?.(p.x, p.y - 0.07, p.z) === 51;
  const wet = movementWaterAmount(p, h, surface);
  const canSwim=swimHeld && !p.zombie && !p.spawnFallActive;
  const waterTop=canSwim && (wet>0||!grounded) ? swimWaterTop(p,h,surface) : null;
  const exitFeet=canSwim ? swimExitFeet(p,h,solid,vx,vz,waterTop) : null;
  const swimming=waterTop!==null && (wet>=2/3 || exitFeet!==null);
  const floatFeet=swimming ? (exitFeet ?? waterTop-h*.64) : null;
  const waterSpeed = (1 - .55 * wet) * (wet>0 && swimFast && !p.zombie && !p.sprint104 ? 1.18 : 1);
  vx *= waterSpeed;
  vz *= waterSpeed;
  const rate = wet ? 12 : grounded ? (ice ? 2.8 : Math.hypot(vx, vz) > 0.01 ? 15 : 21) : 5.5;
  // Інтегруємо експоненціальну швидкість за фактичним кроком. Одна кінцева швидкість зробила б пройдену відстань залежною від FPS і такту хоста.
  const t = -Math.expm1(-rate * dt);
  const movementDeltaX = smooth ? vx * dt + (m.vx - vx) * t / rate : vx * dt;
  const movementDeltaZ = smooth ? vz * dt + (m.vz - vz) * t / rate : vz * dt;
  m.vx = smooth ? m.vx + (vx - m.vx) * t : vx;
  m.vz = smooth ? m.vz + (vz - m.vz) * t : vz;
  if (Math.abs(m.vx) < 0.015) m.vx = 0;
  if (Math.abs(m.vz) < 0.015) m.vz = 0;
  function slide(axis, delta) {
    if (!delta) return true;
    let start = p[axis],
      other = axis === 'x' ? 'z' : 'x';
    let test = (v) => (axis === 'x' ? solid(v, p.y, p[other], h) : solid(p[other], p.y, v, h));
    let steps = Math.max(1, Math.ceil(Math.abs(delta) / 0.16));
    for (let i = 0; i < steps; i++) {
      let a = p[axis],
        d = delta / steps;
      if (!test(a + d)) {
        p[axis] = a + d;
        continue;
      }
      let lo = 0,
        hi = 1;
      for (let k = 0; k < 7; k++) {
        let mid = (lo + hi) * 0.5;
        if (test(a + d * mid)) hi = mid;
        else lo = mid;
      }
      p[axis] = a + d * lo;
      return false;
    }
    return true;
  }
  // Перевіряємо стрибок на опорі до горизонтального кроку. Старий
  // мережевий хост використовує попередню послідовність до оновлення.
  if (!swimming && edgeJump && jump && grounded && Math.abs(p.vy || 0) <= 0.01 &&
      !p.spawnFallActive && (p.crouchAmount || 0) < behavior.jumpTakeoffCrouchLimit) p.vy = legacy ? behavior.legacyJumpImpulse : behavior.jumpImpulse;
  const beforeX = p.x, beforeZ = p.z;
  if (!slide('x', movementDeltaX)) m.vx = 0;
  if (!slide('z', movementDeltaZ)) m.vz = 0;
  // За незмінної позиції попередня перевірка підлоги ще чинна.
  // Рух виконується синхронно; функція solid лише читає карту.
  if (p.x !== beforeX || p.z !== beforeZ)
    grounded = solid(p.x, p.y - 0.065, p.z, h);

  if (!swimming && !jump && grounded && (p.vy || 0) === 0 && solid(p.x, p.y - 0.001, p.z, h)) {
    p.vy = 0;
    p.fallStartHeight = p.y;
    p.spawnFallActive = false;
    m.x = p.x;
    m.z = p.z;
    return true;
  }
  // Датчик землі сягає нижче ніг; не стрибаємо повторно, проходячи його зону при відриві або перед приземленням.
  if (!swimming && jump && grounded && Math.abs(p.vy || 0) <= 0.01 &&
      !p.spawnFallActive && (p.crouchAmount || 0) < behavior.jumpTakeoffCrouchLimit) p.vy = legacy ? behavior.legacyJumpImpulse : behavior.jumpImpulse;
  const oldVy = p.vy || 0;
  const gravity = (legacy ? 17 : 27) * (1 - .48 * wet);
  const terminal = wet ? -(46 - 40 * wet) : legacy ? -16 : -46;
  if (floatFeet !== null) {
    const target = Math.max(-2, Math.min(exitFeet===null ? 3.2 : 4.2, (floatFeet-p.y)*(exitFeet===null ? 5 : 8)));
    p.vy = oldVy + (target-oldVy) * -Math.expm1(-dt*8);
    p.fallStartHeight = p.y;
  } else p.vy = Math.max(terminal, oldVy - gravity * dt);
  let dy = (oldVy + p.vy) * 0.5 * dt,
    landed = false,
    steps = Math.max(1, Math.ceil(Math.abs(dy) / 0.13));
  for (let i = 0; i < steps; i++) {
    let a = p.y,
      d = dy / steps;
    if (!solid(p.x, a + d, p.z, h)) {
      p.y = a + d;
      continue;
    }
    let lo = 0,
      hi = 1;
    for (let j = 0; j < 8; j++) {
      let mid = (lo + hi) * 0.5;
      if (solid(p.x, a + d * mid, p.z, h)) hi = mid;
      else lo = mid;
    }
    p.y = a + d * lo;
    landed = d < 0;
    if (landed && p.vy < -3) {
      p.landingSpeed541 = -p.vy;
      p.landingSequence = (p.landingSequence || 0) + 1;
    }
    p.vy = 0;
    break;
  }
  if (landed) {
    p.spawnFallActive = false;
    p.fallDamage104 =
      calculateFallDamage(p.fallStartHeight - p.y, p.maxHp) *
      (surface?.(p.x, p.y - 0.07, p.z) === 50 ? 0.25 : 1);
    p.fallStartHeight = p.y;
  }
  m.x = p.x;
  m.z = p.z;
  return solid(p.x, p.y - 0.065, p.z, h);
}

// Спільний запит воксельного AABB: хост і локальна симуляція використовують однакові межі. Обчислюємо їх один раз і скануємо масив у старому порядку.
function voxelBodySolid(world, n, height, x, y, z, r = 0.29, h = 1.72, legacy = null) {
  if (x < r || x > n - r || z < r || z > n - r || y < -0.01) return true;
  const ax = Math.floor(x - r), bx = Math.floor(x + r),
    az = Math.floor(z - r), bz = Math.floor(z + r),
    ay = Math.floor(y + 0.02), by = Math.floor(y + h - 0.02);
  if (legacy) {
    for (let cx = ax; cx <= bx && cx < n; cx++)
      for (let cz = az; cz <= bz && cz < n; cz++)
        for (let cy = ay; cy <= by && cy < height; cy++) {
          const t = world[cx + n * (cz + n * cy)];
          if (t && (legacy[t] ?? t) !== 24) return true;
        }
  } else {
    for (let cx = ax; cx <= bx && cx < n; cx++)
      for (let cz = az; cz <= bz && cz < n; cz++)
        for (let cy = ay; cy <= by && cy < height; cy++) {
          const t = world[cx + n * (cz + n * cy)];
          if (t && t !== 24) return true;
        }
  }
  return false;
}
