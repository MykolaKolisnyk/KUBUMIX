// Камуфляжі та матеріали зброї.

'use strict';

const finishesWeaponFinishes = [
  ['STANDARD', [0.16, 0.19, 0.21]],
  ['DESERT', [0.69, 0.54, 0.34]],
  ['WOODLAND', [0.35, 0.47, 0.27]],
  ['ARCTIC', [0.89, 0.94, 0.97]],
  ['URBAN', [0.26, 0.29, 0.32]],
  ['INDUSTRIAL', [0.88, 0.66, 0.2]],
  ['MIDNIGHT FESTIVAL', [0.13, 0.22, 0.42]],
  ['GINGERBREAD', [0.55, 0.25, 0.12]],
  ['FROST PRISM', [0.2, 0.59, 0.72]],
  ['SPRING MEADOW', [0.22, 0.46, 0.43]],
  ['AUTUMN EMBER', [0.66, 0.3, 0.15]],
  ['POLAR AURORA', [0.34, 0.17, 0.48]],
  ['EMERALD CIRCUIT', [0.12, 0.31, 0.23]],
  ['OBSIDIAN MOSAIC', [0.22, 0.21, 0.25]]
];
const weaponFinishNamesUk = [
  'СТАНДАРТНИЙ',
  'ПУСТЕЛЬНИЙ',
  'ЛІСОВИЙ',
  'АРКТИЧНИЙ',
  'МІСЬКИЙ',
  'ІНДУСТРІАЛЬНИЙ',
  'НОВОРІЧНА НІЧ',
  'РІЗДВЯНИЙ ПРЯНИК',
  'КРИЖАНА ПРИЗМА',
  'ВЕСНЯНА ГАЛЯВИНА',
  'ОСІННЄ ПОЛУМ’Я',
  'ПОЛЯРНЕ СЯЙВО',
  'СМАРАГДОВІ КОНТУРИ',
  'ОБСИДІАНОВА МОЗАЇКА'
];
for (let i = 0; i < finishesWeaponFinishes.length; i++)
  skins[i] = {
    name: finishesWeaponFinishes[i][0],
    desc: i === 0 ? 'STANDARD FINISH' : 'WEAPON CAMOUFLAGE',
    c: finishesWeaponFinishes[i][1]
  };
let primaryFinishSelection = 0,
  sideFinishSelection = 0;
try {
  primaryFinishSelection = Math.max(
    0,
    Math.min(finishesWeaponFinishes.length - 1, Number(accountStore.getItem('primary_finish')) | 0)
  );
  sideFinishSelection = Math.max(
    0,
    Math.min(finishesWeaponFinishes.length - 1, Number(accountStore.getItem('sidearm_finish')) | 0)
  );
} catch {}
activeFinish = function (k) {
  return Object.hasOwn(sideCatalog, k) ? sideFinishSelection : primaryFinishSelection;
};
function setFinish(a, b) {
  primaryFinishSelection = Math.max(0, Math.min(finishesWeaponFinishes.length - 1, a | 0));
  sideFinishSelection = Math.max(0, Math.min(finishesWeaponFinishes.length - 1, b | 0));
  try {
    accountStore.setItem('primary_finish', String(primaryFinishSelection));
    accountStore.setItem('sidearm_finish', String(sideFinishSelection));
  } catch {}
  iconCache.clear();
  meshPreviewCache.clear();
}

let raiseAt = -1,
  shotAtWeaponFinishes = -10000,
  shotSlot = 0,
  seenPlayer = null,
  seenSpawn = null,
  seenDead = true;
// Короткі імпульси додаються: новий постріл не обриває попереднє повернення ствола.
let firearmRecoilPulses = [];
let visualWeaponSlot = 0, visualWeaponId = '';
function localFirearmVisualId(weaponSlot = slot) {
  return weaponSlot === 1 ? String(classDef?.gun || '').toUpperCase() :
    weaponSlot === 2 ? String(ownedEquipmentState.side || 'PX05').toUpperCase() : '';
}
function clearFirearmVisualMotion() {
  firearmRecoilPulses.length = 0;
  shotAtWeaponFinishes = -Infinity;
  shotSlot = 0;
  visualWeaponSlot = 0;
  visualWeaponId = '';
}
function syncFirearmVisualIdentity() {
  const id = localFirearmVisualId(slot);
  if (visualWeaponSlot === slot && visualWeaponId === id) return;
  clearFirearmVisualMotion();
  visualWeaponSlot = slot;
  visualWeaponId = id;
}
function recordFirearmRecoil(now, weaponSlot) {
  // Ініціалізація нового життя має передувати першому візуальному імпульсу,
  // навіть коли подія пострілу надійшла раніше першого кадру моделі.
  if (!player || player.dead || player.awaitingDeployment || !Number.isFinite(now) || weaponSlot !== slot || ![1, 2].includes(weaponSlot)) return;
  syncSpawnWeaponMotion();
  syncFirearmVisualIdentity();
  shotAtWeaponFinishes = now;
  shotSlot = weaponSlot;
  firearmRecoilPulses = firearmRecoilPulses.filter(p => now - p.at < 420);
  firearmRecoilPulses.push({at: now, slot: weaponSlot});
  if (firearmRecoilPulses.length > 16) firearmRecoilPulses.shift();
}
function localFirearmRecoil(now, weaponSlot, type) {
  syncFirearmVisualIdentity();
  firearmRecoilPulses = firearmRecoilPulses.filter(p => now - p.at < 420);
  const sum = firearmRecoilPulses.reduce((total, p) =>
    total + (p.slot === weaponSlot ? recoilCurve(now - p.at, type) : 0), 0);
  // М'яка межа лише для візуальної серії: окремий кадр не має
  // стрибати на жорсткий ліміт під час накладання імпульсів.
  const knee = .075, headroom = .045;
  const visual = sum <= knee ? sum : knee + headroom * (1 - Math.exp(-(sum - knee) / headroom));
  return visual * (1 - upgradeEffect('recoil', weaponSlot));
}
function firearmVisualMotion(age, raiseAge) {
  const t = clamp(raiseAge / 470, 0, 1);
  return {
    raise: 1 - t * t * (3 - 2 * t),
    ...shotPartMotion(age),
    flash: age >= 0 && age < 90 ? 1 - age / 90 : 0
  };
}
// Нова поява використовує той самий механізм діставання, що й зміна слота.
// Окрему довгу криву підняття зберігаємо лише для підбирання/повернення після гранати.
function syncSpawnWeaponMotion() {
  if (!player || player.dead || player.awaitingDeployment) {
    seenDead = true;
    return;
  }
  if (player !== seenPlayer || player.spawn !== seenSpawn || seenDead) {
    seenPlayer = player;
    seenSpawn = player.spawn;
    raiseAt = -Infinity;
    clearFirearmVisualMotion();
    pickupAt = pickupLower = -Infinity;
    startWeaponSwap();
  }
  seenDead = false;
}
function motionVisual(type) {
  syncFirearmVisualIdentity();
  const now = performance.now();
  const age = shotSlot === slot ? now - shotAtWeaponFinishes : Infinity;
  return firearmVisualMotion(age, now - raiseAt);
}
const fireWeaponFinishes = fire;
fire = function () {
  let s = slot,
    old = mag[s - 1],
    r = fireWeaponFinishes();
  if (s <= 2 && mag[s - 1] < old) {
    recordFirearmRecoil(performance.now(), s);
  }
  return r;
};
const netWeaponFinishes = netEvent;
netEvent = function (e) {
  if (
    firearmEvent(e) &&
    e.source === myId &&
    player && !player.dead &&
    eventSlot(e) === slot &&
    String(e.gun || '').toUpperCase() === localFirearmVisualId(slot) &&
    (e.spawn == null || e.spawn === player?.spawn) &&
    predictedShotIndex(e) < 0
  ) {
    recordFirearmRecoil(performance.now(), slot);
  }
  return netWeaponFinishes(e);
};

const startVisual = start;
start = function () {
  seenPlayer = null;
  return startVisual();
};

const respawnWeaponFinishes = respawn;
respawn = function () {
  let r = respawnWeaponFinishes();
  seenPlayer = null;
  return r;
};

// Лише візуальне зміщення моделі. Не визначає траєкторію, точність чи баланс.
function recoilCurve(age, type) {
  if (!Number.isFinite(age) || age < 0 || age >= 420) return 0;
  let heavy = ['VX90', 'VX42', 'VX91', 'VX24', 'HX25', 'HX52', 'M60', 'HX64', 'VX55', 'EX44'].includes(type),
    light = ['PISTOL', 'MX38', 'MX30', 'MX21', 'MX05', 'MX09', 'MX13', 'EX11'].includes(type),
    peak = heavy ? 0.072 : light ? 0.028 : 0.045,
    attack = heavy ? 42 : light ? 22 : 30,
    decay = heavy ? 225 : light ? 115 : 165;
  let ease = (t) => {
    t = clamp(t, 0, 1);
    return t * t * (3 - 2 * t);
  };
  return peak * ease(age / attack) * (1 - ease((age - attack) / decay));
}
