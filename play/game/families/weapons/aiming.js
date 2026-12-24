// Прицілювання і зміна збільшення камери.

'use strict';

function isLocalPlayerSprinting() {
  if (!player) return false;
  const inp = localMotionControls();
  return inp.run && hasSprintIntent(player, inp);
}
// Дозволяє прицілювання лише живому гравцеві з активним керуванням, без бігу та несумісної дії. Повертає !!(player&&!player.dead&&state==='play'&&document.pointerLockElement===canvas&&mouse[….
function aimAllowed() {
  return !!(
    player &&
    !player.dead &&
    state === 'play' &&
    isCombatInputFocused() &&
    mouse[1] &&
    !isLocalPlayerSprinting() &&
    slot <= 2 &&
    reload <= 0 &&
    !throwAction &&
    !weaponBlocked(player, slot)
  );
}
let primaryOpticSelection = 'iron',
  sideOpticSelection = 'iron';
try {
  const pref = JSON.parse(accountStore.getItem('weapon_optics') || '{}');
  primaryOpticSelection = opticKey(pref.primary);
  sideOpticSelection = allowedOptic('PISTOL', pref.side);
} catch {}
function activeOptic(type) {
  return allowedOptic(type, type === 'PISTOL' ? sideOpticSelection : primaryOpticSelection);
}
function rocketOpticActive() {
  return slot === 8 && selectedSpecialKind === 'lx10';
}
function rocketAimIntent() {
  return !!(
    rocketOpticActive() &&
    player &&
    !player.dead &&
    !player.zombie &&
    !player.awaitingDeployment &&
    state === 'play' &&
    !document.hidden &&
    isCombatInputFocused() &&
    mouse[1] &&
    !isLocalPlayerSprinting() &&
    !throwAction &&
    !supplyBusy &&
    selectedSpecialAmmo > 0 &&
    !rocketReloadRemaining()
  );
}
function aimZoom() {
  if (rocketOpticActive()) return 2.5;
  return opticCatalog[activeOptic(slot === 2 ? 'PISTOL' : classDef.gun)].zoom;
}
// Плавно змінює збільшення залежно від прогресу анімації прицілювання. Повертає player&&!player.dead&&(slot<=2||rocketOpticActive())?1+(aimZoom()-1)*Math.max(0,Math.….
function aimPresentationZoom() {
  return player && !player.dead && (slot <= 2 || rocketOpticActive())
    ? 1 + (aimZoom() - 1) * Math.max(0, Math.min(1, firstPersonMotionState.ads || 0))
    : 1;
}
// Масштабує чутливість миші з урахуванням кута огляду та збільшення. Оголошує f — (typeof worldFov267==="function"?worldFov267():70)*Math.PI/360. Повертає Math.tan(f/aimPresentationZoom())/Math.tan(f).
function aimMouseScale() {
  const f = ((typeof worldFov === 'function' ? worldFov() : 70) * Math.PI) / 360;
  const zoom = aimPresentationZoom();
  return Math.tan(f / zoom) / Math.tan(f);
}
// Обчислює плавний перехід між заданими межами. Оголошує t — результат Math.max. Повертає t*t*(3-2*t).
function aimFade(from, to, value) {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}
function scopedOpticActive() {
  return !!(
    player &&
    !player.dead &&
    (rocketOpticActive() || (slot === 1 && ['scope4', 'scope6'].includes(activeOptic(classDef.gun)))) &&
    ['play', 'chat', 'pause'].includes(state)
  );
}
// Показує маску оптики після достатнього завершення анімації. Повертає scopedOpticActive()&&firstPersonMotionState.ads>=.86.
function scopeVisible() {
  return scopedOpticActive() && firstPersonMotionState.ads >= 0.86;
}

const stableWeaponMeshes = new WeakMap();
// Усуває накладання співплощинних граней зброї для запобігання мерехтінню.
function stabilizeWeaponMesh(mesh) {
  if (stableWeaponMeshes.has(mesh)) return stableWeaponMeshes.get(mesh);
  const planes = new Map(),
    step = 0.0036,
    tolerance = 0.0009,
    bucket = (p) => Math.floor(p / tolerance),
    axes = ['x', 'y', 'z'],
    sizes = ['w', 'h', 'd'];
  const key = (axis, sign, k) => axis + ':' + sign + ':' + k;
  const overlap = (a, b) =>
    Math.min(a[1], b[1]) - Math.max(a[0], b[0]) > tolerance &&
    Math.min(a[3], b[3]) - Math.max(a[2], b[2]) > tolerance;
  let changed = false;
  const result = mesh.map((part) => {
    if (
      !axes.every((a, i) => Number.isFinite(part[a]) && Number.isFinite(part[sizes[i]]) && part[sizes[i]] > 0)
    )
      return part;
    const origin = axes.map((a) => part[a]),
      size = sizes.map((a) => part[a]),
      groups = new Map();
    for (const [normal, vertices] of facesMeshPrimitives(part.shape)) {
      const axis = normal.findIndex((n) => Math.abs(n) > 0.99999);
      if (axis < 0 || normal.some((n, i) => i !== axis && Math.abs(n) > 0.00001)) continue;
      const sign = normal[axis] > 0 ? 1 : -1,
        u = (axis + 1) % 3,
        v = (axis + 2) % 3,
        p = origin[axis] + (vertices[0][axis] + 0.5) * size[axis];
      if (vertices.some((q) => Math.abs(origin[axis] + (q[axis] + 0.5) * size[axis] - p) > 1e-7)) continue;
      const bounds = (i) => {
        const a = vertices.map((q) => origin[i] + (q[i] + 0.5) * size[i]);
        return [Math.min(...a), Math.max(...a)];
      };
      const rect = [...bounds(u), ...bounds(v)],
        id = key(axis, sign, Math.round(p * 1e7)),
        old = groups.get(id);
      if (old) {
        old.rect = [
          Math.min(old.rect[0], rect[0]),
          Math.max(old.rect[1], rect[1]),
          Math.min(old.rect[2], rect[2]),
          Math.max(old.rect[3], rect[3])
        ];
      } else groups.set(id, { axis, sign, p, u, v, rect });
    }
    const delta = [0, 0, 0],
      faces = [...groups.values()];
    const shiftedRect = (f) => [
      f.rect[0] + delta[f.u],
      f.rect[1] + delta[f.u],
      f.rect[2] + delta[f.v],
      f.rect[3] + delta[f.v]
    ];
    function conflict(f, shift) {
      const p = f.p + shift,
        k = bucket(p),
        rect = shiftedRect(f);
      for (let n = k - 1; n <= k + 1; n++)
        for (const q of planes.get(key(f.axis, f.sign, n)) || [])
          if (Math.abs(q.p - p) < tolerance && overlap(rect, q.rect)) return true;
      return false;
    }
    for (let axis = 0; axis < 3; axis++) {
      const selected = faces.filter((f) => f.axis === axis),
        hit = selected.find((f) => conflict(f, 0));
      if (!hit) continue;
      for (let j = 1; j <= 8; j++) {
        const offset = Math.ceil(j / 2) * step * hit.sign * (j % 2 ? 1 : -1);
        if (selected.every((f) => !conflict(f, offset))) {
          delta[axis] = offset;
          break;
        }
      }
    }
    for (const f of faces) {
      const p = f.p + delta[f.axis],
        id = key(f.axis, f.sign, bucket(p));
      if (!planes.has(id)) planes.set(id, []);
      planes.get(id).push({ p, rect: shiftedRect(f) });
    }
    if (delta.some(Boolean)) {
      changed = true;
      return { ...part, x: part.x + delta[0], y: part.y + delta[1], z: part.z + delta[2] };
    }
    return part;
  });
  const fixed = changed ? result : mesh;
  stableWeaponMeshes.set(mesh, fixed);
  stableWeaponMeshes.set(fixed, fixed);
  return fixed;
}
// Усі варіанти прицілів і зброї встановлює model-assets.js із GLB.
function opticMesh(mesh) {
  return mesh;
}
function primaryMesh() {
  return [];
}
function pistolMesh() {
  return [];
}

function combatFirearm(type, side, finish, optic) {
  const variant = Object.hasOwn(sideCatalog, side) ? side : 'px05',
    f = Math.max(0, Math.min(skins.length - 1, Math.trunc(Number(finish) || 0))),
    choice = allowedOptic(type, optic);
  const mesh = type === 'PISTOL' ? pistolMesh(variant, f, choice) : primaryMesh(type, skins[f].c, choice);
  return {
    mesh,
    kind: type === 'PISTOL' ? 'side' : 'primary',
    type,
    variant,
    scale: getWeaponModelScale(type, mesh, variant)
  };
}
function sightAiming(type, side, mesh = null) {
  mesh =
    mesh ||
    (type === 'PISTOL'
      ? pistolMesh(side, 0, activeOptic(type))
      : primaryMesh(type, skins[0].c, activeOptic(type)));
  return {
    line: mesh.find((g) => g.sightSprintEffect)?.lineSprintEffect ?? 0.35,
    optic: activeOptic(type) !== 'iron'
  };
}
function adsPlacement(type, side, scale, ads, mesh = null) {
  const t = Math.max(0, Math.min(1, ads)),
    { line } = sightAiming(type, side, mesh);
  return {
    t,
    x: (type === 'PISTOL' ? 0.4 : 0.36) * (1 - t),
    y: -(type === 'PISTOL' ? 0.44 : 0.35) * (1 - t) - scale * line * t
  };
}
const crossAiming = $('cross');
scopeBattleHud.innerHTML =
  '<div class="scope-circle"><svg viewBox="0 0 100 100" aria-hidden="true"><g fill="none" stroke="#090e10"><path stroke-width="1.15" d="M0 50H27 M73 50H100 M50 0V27 M50 73V100"/><path stroke-width=".19" d="M27 50H48.5 M51.5 50H73 M50 27V48.5 M50 51.5V73"/><path stroke-width=".21" d="M35 48.7V51.3 M40 49V51 M45 49V51 M55 49V51 M60 49V51 M65 48.7V51.3 M48.7 35H51.3 M49 40H51 M49 45H51 M49 55H51 M49 60H51 M48.7 65H51.3"/></g><circle cx="50" cy="50" r=".35" fill="#101417" stroke="#e4e6db" stroke-width=".11"/></svg></div>';
const scopeGrid = scopeBattleHud.querySelector('svg');
const originalScopeGrid = scopeGrid.innerHTML;
let lastScopeGridKey = '';
function updateScopeGrid(type, optic) {
  const key = type + ':' + optic;
  if (key === lastScopeGridKey) return;
  lastScopeGridKey = key;
  scopeGrid.innerHTML = sniperSightReticle(type, optic) || originalScopeGrid;
}
const reflex = document.createElement('div');
reflex.id = 'reflex';
reflex.hidden = true;
hudBattleHudExtras.append(reflex);
const crosshairStyles = [
  ['cross', "CLASSIC", "КЛАСИЧНИЙ"],
  ['dot', "DOT", "КРАПКА"],
  ['circle', "CIRCLE", "КОЛО"],
  ['t', "T-SHAPE", "Т-ПОДІБНИЙ"],
  ['open', "OPEN CROSS", "ВІДКРИТИЙ ХРЕСТ"],
  ['compact', "COMPACT", "КОМПАКТНИЙ"],
  ['long', "LONG CROSS", "ДОВГИЙ ХРЕСТ"],
  ['heavy', "HEAVY CROSS", "МАСИВНИЙ"],
  ['x', "DIAGONAL", "ДІАГОНАЛЬНИЙ"],
  ['diamond', "DIAMOND", "РОМБ"],
  ['ringdot', "RING + DOT", "КОЛО З КРАПКОЮ"],
  ['ringcross', "RING + CROSS", "КОЛО З ХРЕСТОМ"],
  ['chevron', "CHEVRON", "ШЕВРОН"],
  ['brackets', "BRACKETS", "ДУЖКИ"],
  ['horizontal', "HORIZONTAL", "ГОРИЗОНТАЛЬНИЙ"],
  ['vertical', "VERTICAL", "ВЕРТИКАЛЬНИЙ"]
];
function syncReticleSettings() {
  const hud = $('hud'),
    cross = $('cross');
  hud.classList.toggle('hudHidden', cfg.showHUD === false);
  cross.dataset.shape = crosshairStyles.some((v) => v[0] === cfg.crosshairStyle)
    ? cfg.crosshairStyle
    : 'cross';
  const s = document.documentElement.style;
  for (const [key, value] of [
    ['--reticle-length', (cfg.reticleLength ?? 6) + 'px'],
    ['--reticle-thickness', (cfg.reticleThickness ?? 2) + 'px'],
    ['--reticle-gap', reticleDisplayGap() + 'px'],
    ['--reticle-outline', cfg.reticleOutline === false ? 'none' : '0 0 0 1px #141a1c']
  ])
    s.setProperty(key, value);
  hud.dataset.minimap = cfg.minimap === false ? 'off' : 'on';
}
function setReticleOption(key, value) {
  cfg[key] = value;
  syncReticleSettings();
  save();
}
function setReticleColor(value) {
  if (!/^#[0-9a-f]{6}$/i.test(value)) return;
  document.documentElement.style.setProperty('--crossBattleStatistics', value);
  try {
    accountStore.setItem('crosshair_color', value);
  } catch {}
}
function reticleColor() {
  try {
    return /^#[0-9a-f]{6}$/i.test(accountStore.getItem('crosshair_color'))
      ? accountStore.getItem('crosshair_color')
      : '#ffffff';
  } catch {
    return '#ffffff';
  }
}
syncReticleSettings();
setReticleColor(reticleColor());

// Суто візуальний ефект сітки ігрової оптики; фізика та ввід незмінні.
let scopeBlurValue = 0;
function scopeMovementBlur(active, speed, airborne) {
  if (!active) return 0;
  const moving = aimFade(.12, 2.8, Number.isFinite(speed) ? speed : 0);
  return Math.round(Math.max(airborne ? 1 : 0, moving) * 4.5 * 10) / 10;
}
function paintScopeMovementBlur(active, scopeAlpha) {
  const movingView = active && scopeAlpha > 0 && state === 'play';
  const airborne = movingView && (Math.abs(player.vy || 0) > .08 ||
    !collides(player.x, player.y - .065, player.z, .29, 1.72 - .45 * (player.crouchAmount || 0)));
  const next = scopeMovementBlur(movingView, firstPersonMotionState.speed, airborne);
  if (next === scopeBlurValue) return;
  scopeBlurValue = next;
  scopeBattleHud.style.setProperty('--scope-reticle-blur', next + 'px');
}
function paintAimPresentation() {
  const live = !!(player && !player.dead && ['play', 'chat', 'pause'].includes(state)),
    p = live && (slot <= 2 || rocketOpticActive()) ? firstPersonMotionState.ads : 0;
  const optic = live && slot <= 2 ? activeOptic(slot === 2 ? 'PISTOL' : classDef.gun) : 'iron';
  const scoped = live && scopedOpticActive(),
    scopeAlpha = scoped ? aimFade(0.66, 0.86, p) : 0;
  const blackout = scoped ? aimFade(0.7, 0.86, p) * (1 - aimFade(0.86, 0.99, p)) : 0;
  scopeBattleHud.hidden = scopeAlpha === 0;
  scopeBattleHud.style.opacity = String(scopeAlpha);
  scopeBattleHud.style.setProperty('--scope-blackout', String(blackout));
  scopeBattleHud.dataset.optic = 'rifle';
  paintScopeMovementBlur(scoped && slot === 1 && sniperOptic(classDef.gun), scopeAlpha);
  if (scoped) updateScopeGrid(rocketOpticActive() ? 'launcher' : classDef.gun, optic);
  hudBattleHudExtras.classList.toggle('scopeOnly', scopeVisible());
  const reflexAlpha =
    live && !scoped && ['dot', 'holo', 'scope2'].includes(optic) ? aimFade(0.68, 0.96, p) : 0;
  reflex.hidden = reflexAlpha === 0;
  reflex.style.opacity = String(reflexAlpha);
  reflex.className = optic === 'scope2' ? 'dot' : optic;
  const crossAlpha = live ? 1 - aimFade(.12, .78, p) : 0;
  crossAiming.style.visibility = crossAlpha > 0 ? 'visible' : 'hidden';
  crossAiming.style.opacity = String(crossAlpha);
}
window.addEventListener('blur', () => {
  mouse[1] = false;
  aim = false;
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    mouse[1] = false;
    aim = false;
  }
});
