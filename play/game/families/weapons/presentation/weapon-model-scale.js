// Розміри й масштаб моделей предметів.
'use strict';

const lengthModelScale = Object.freeze({
  KX77: 0.94,
  KX66: 1.1,
  VX62: 1.48,
  MX47: 0.59,
  EX60: 1.03,
  HX80: 1.39,
  KX12: 0.94,
  KX31: 1.0,
  KX07: 1.04,
  KX42: 1.08,
  KX18: 0.83,
  KX24: 1.02,
  VX42: 1.36,
  VX91: 1.36,
  VX90: 1.63,
  VX19: 1.29,
  VX10: 1.19,
  VX24: 1.16,
  MX05: 0.7,
  MX30: 0.57,
  MX21: 0.66,
  MX09: 0.63,
  MX13: 0.6,
  EX11: 0.78,
  EX08: 1.15,
  EX24: 1.12,
  EX16: 0.94,
  EX32: 1.01,
  HX25: 1.28,
  HX52: 1.37,
  HX36: 1.21,
  HX44: 1.24,
  KX50: 1.06,
  VX55: 1.46,
  MX38: 0.68,
  EX44: 1.02,
  HX64: 1.32
});
const sideLength = Object.freeze({
  px12: 0.39,
  px17: 0.4,
  px20: 0.45,
  px05: 0.37,
  px06: 0.41,
  px07: 0.48,
  px01: 0.32,
  px02: 0.44,
  px03: 0.39,
  px04: 0.52
});
const spanCache = new WeakMap();
function modelSpan(mesh) {
  if (!mesh?.length) return 1;
  let s = spanCache.get(mesh);
  if (s) return s;
  let lo = Infinity,
    hi = -Infinity;
  for (const g of mesh) {
    lo = Math.min(lo, g.x);
    hi = Math.max(hi, g.x + g.w);
  }
  s = Math.max(0.1, hi - lo);
  spanCache.set(mesh, s);
  return s;
}
function modelLength(type, side = 'px05') {
  return type === 'PISTOL' ? sideLength[side] || 0.37 : lengthModelScale[type] || 0.94;
}
function getWeaponModelScale(type, mesh, side = 'px05') {
  return modelLength(type, side) / modelSpan(mesh);
}
const heldCache = new Map();
function heldScale(type, slot, side) {
  if (slot > 2)
    return slot === 8 && typeof selectedSpecialKind !== 'undefined' && isMine(selectedSpecialKind) ? 0.39928 : 0.3565;
  const key = slot === 2 ? 'side:' + side : type;
  if (!heldCache.has(key)) {
    const mesh = slot === 2 ? sideModel(side, 0) : gunModel(type, skins[0].c);
    heldCache.set(key, getWeaponModelScale(type, mesh, side) * (slot === 2 ? 1.18 : 1.12) * 1.15);
  }
  return heldCache.get(key);
}

