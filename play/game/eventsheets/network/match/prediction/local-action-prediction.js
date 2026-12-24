// Пакети введення, прогнозування пострілів і ударів та підтвердження сервером.

'use strict';

// Ідентифікатор натискання потрібний лише для презентації; сервер, як і
// раніше, сам перевіряє боєзапас, темп вогню, блокування та влучання.
let firePressSerial = 0, currentFirePress = 0;
function ensureFirePress() {
  return currentFirePress || (currentFirePress = ++firePressSerial);
}
const baseInputPacket = inputPacket;
inputPacket = function (idle = false) {
  const neutral =
    idle ||
    movementPrediction.stalled ||
    (!!movementPrediction.snap && !isNetworkSnapshotFresh()) ||
    !isMovementInputFocused() ||
    !player ||
    player.dead ||
    player.awaitingDeployment ||
    netEnded;
  let packet = {
    ...baseInputPacket(neutral),
    inputIdle: neutral,
    inputCommandSequence: ++inputCommandSequence,
    round: serverRound,
    spawnSequence: player?.spawn
  };
  // Передаємо ID і під час tap (mouse[0] ще не встановлено), і при утриманні.
  if (slot >= 1 && slot <= 2 && !neutral) {
    if (packet.fire) ensureFirePress();
    if (currentFirePress) packet.firePressSequence = currentFirePress;
  }
  if (player && netActive && !player.dead && !player.awaitingDeployment) {
    sentPose.set(packet.inputCommandSequence, { spawn: player.spawn, at: performance.now() });
    while (sentPose.size > 180) sentPose.delete(sentPose.keys().next().value);
  }
  return packet;
};

// Журнал відтворених ефектів живе окремо від короткого резерву патронів.
// Підтвердження зіставляються за натисканням, життям, зброєю та слотом.
// 60 секунд перекривають 50-секундний watchdog,
// не дозволяючи застарілим відхиленим прогнозам накопичуватись безмежно.
const SHOT_PRESENTATION_WINDOW_MS = 60000;
function pruneShotPresentation(now) {
  // Стабільне ущільнення на місці: не створюємо масив на кожний постріл/ACK.
  const spawn = player?.spawn;
  let write = 0;
  for (let read = 0; read < localShotPresentationHistory.length; read++) {
    const p = localShotPresentationHistory[read];
    if (now - p.at < SHOT_PRESENTATION_WINDOW_MS && p.spawn === spawn)
      localShotPresentationHistory[write++] = p;
  }
  localShotPresentationHistory.length = write;
}
function predictedShotIndex(e, now = performance.now()) {
  const gun = String(e.gun || '').toUpperCase(), s = eventSlot(e);
  pruneShotPresentation(now);
  return localShotPresentationHistory.findIndex(p =>
    p.press === e.firePressSequence && p.gun === gun && p.slot === s && p.spawn === e.spawn);
}
const eventBattleHud = netEvent;
netEvent = function (e) {
  if (!firearmEvent(e) || e.source !== myId) return eventBattleHud(e);
  const sameLife = !!player && (e.spawn == null || e.spawn === player.spawn);
  const i = sameLife ? predictedShotIndex(e) : -1;
  if (i >= 0) {
    const presented = localShotPresentationHistory[i];
    localShotPresentationHistory.splice(i, 1);
    const pending = predicted.indexOf(presented);
    if (pending !== -1) predicted.splice(pending, 1);
  }
  // Лише ефект від першої особи не повторюється; трасери, влучення у
  // блоки та авторитетні бойові події продовжують оброблятися.
  if (i >= 0 || !sameLife || player.dead)
    return eventBattleHud({ ...e, suppressLocalShot326: true });
  if (eventSlot(e) === slot)
    applyLocalWeaponRecoil(slot === 1 ? classDef.gun : String(ownedEquipmentState.side || 'PX05').toUpperCase(),
      player, matchElapsed);
  return eventBattleHud({ ...e, suppressLocalShot326: false });
};
function resetActionPrediction() {
  if (player && lastShotSpawn !== player.spawn) {
    lastShotSpawn = player.spawn;
    shotAt = 0;
    currentFirePress = 0;
    predicted = [];
    localShotPresentationHistory = [];
    predictedMelee = [];
  }
}
function playMelee(p, s, kind, vol = 1) {
  const r = meleeRules(s, p.zombie, kind);
  if (p === player) {
    if (p.zombie) zAttack = performance.now();
    else knifeAt = performance.now();
    sound(r.sound, vol, p.zombie ? 'HANDS' : String(kind || 'bx01').toUpperCase());
  } else {
    p.shotSlot152 = 0;
    if (p.zombie) p.zSwing = performance.now();
    else if (s === 7) p.digSwing = performance.now();
    else p.knifeSwing = performance.now();
    spatial(r.sound, p, vol, p.zombie ? 'HANDS' : String(kind || 'bx01').toUpperCase());
  }
}
function predictMelee(tap = false) {
  resetActionPrediction();
  if (
    !netActive ||
    !isNetworkSnapshotFresh() ||
    !player ||
    player.dead ||
    player.awaitingDeployment ||
    netEnded ||
    !isCombatInputFocused() ||
    !isMelee(slot) ||
    throwAction ||
    (!tap && !mouse[0]) ||
    reload > 0
  )
    return false;
  const now = performance.now();
  if (now < shotAt) return false;
  const rules = meleeRules(slot, player.zombie, knifeChoice);
  shotAt = now + rules.cool * 1000;
  predictedMelee = predictedMelee.filter((q) => now - q.at < 700 && q.spawn === player.spawn);
  predictedMelee.push({ at: now, slot, spawn: player.spawn });
  playMelee(player, slot, knifeChoice);
  return true;
}
function confirmMelee(e, a) {
  if (!a || a.dead || (e.spawn != null && e.spawn !== a.spawn)) return;
  const s = isMelee(e.slot) ? e.slot : e.gun === 'SHOVEL' ? 7 : 4,
    now = performance.now();
  if (a === player) {
    predictedMelee = predictedMelee.filter((q) => now - q.at < 700 && q.spawn === a.spawn);
    const i = predictedMelee.findIndex((q) => q.slot === s);
    if (i >= 0) predictedMelee.splice(i, 1);
    else if (slot === s) {
      playMelee(a, s, e.knife123);
      shotAt = Math.max(shotAt, now + meleeRules(s, a.zombie, e.knife123).cool * 1000);
    } else
      sound(
        meleeRules(s, e.zombie, e.knife123).sound,
        0.8,
        e.zombie ? 'HANDS' : String(e.knife123 || 'bx01').toUpperCase()
      );
  } else playMelee(a, s, e.knife123, 0.8);
  if (e.impact === 'block' && !e.broke && Array.isArray(e.end) && Array.isArray(e.start)) {
    const delta = e.end.map((v, i) => v - e.start[i]),
      len = Math.hypot(...delta),
      q = e.end.map((v, i) => Math.floor(v + (delta[i] * 0.025) / Math.max(0.025, len))),
      t = e.blockType || get(...q),
      y = e.blockY ?? q[1];
    meleeBlockChips(e.start, e.end, t, y);
    spatial('blockHit137', { x: e.end[0], y: e.end[1] - 0.85, z: e.end[2] }, 0.62, impactMaterial(t, y));
  }
}
function predictFire(tap = false) {
  resetActionPrediction();
  if (tap) currentFirePress = ++firePressSerial;
  if (
    !netActive ||
    !isNetworkSnapshotFresh() ||
    !player ||
    player.dead ||
    player.awaitingDeployment ||
    netEnded ||
    !isCombatInputFocused() ||
    slot < 1 ||
    slot > 2 ||
    isLocalPlayerSprinting() ||
    (!tap && !mouse[0]) ||
    reload > 0 ||
    throwAction ||
    holdEquipmentPreviews ||
    weaponBlocked(player, slot)
  )
    return false;
  const now = performance.now(),
    gun = String(slot === 1 ? classDef.gun : ownedEquipmentState.side || 'px05').toUpperCase();
  // Один обхід замість двох filter() на кожному кадрі утримання вогню.
  let write = 0, reserved = 0;
  for (let read = 0; read < predicted.length; read++) {
    const p = predicted[read];
    if (!(now - p.at < 650 && p.spawn === player.spawn)) continue;
    predicted[write++] = p;
    if (p.slot === slot && p.gun === gun) reserved++;
  }
  predicted.length = write;
  if (now < shotAt || mag[slot - 1] <= reserved) return false;
  const period = 1000 * (slot === 1 ? classDef.rate : sideStats().rate);
  shotAt = (tap || now - shotAt > period ? now : Math.max(now - 20, shotAt)) + period;
  shotAtWeaponFinishes = now;
  shotSlot = slot;
  recordFirearmRecoil(now, slot);
  const receipt = { at: now, gun, slot, spawn: player.spawn, press: ensureFirePress() };
  predicted.push(receipt);
  pruneShotPresentation(now);
  localShotPresentationHistory.push(receipt);
  if (localShotPresentationHistory.length > 256) localShotPresentationHistory.shift();
  if (predicted.length > 24) predicted.shift();
  recoil = Math.min(0.22, recoil + 0.1);
  player.actorSpreadState = { time: matchElapsed, burst: getActorBurstSpread(player, matchElapsed) + 1 };
  applyLocalWeaponRecoil(gun, player, matchElapsed);
  if (typeof emitCasing === 'function') emitCasing(player);
  sound('shot', 1, gun);
  return true;
}
const updateBattleHud = updateOnline;
updateOnline = function (dt) {
  resetActionPrediction();
  predictMelee();
  predictFire();
  updateBattleHud(dt);
};
const menuBattleHud = menu;
menu = function () {
  clearBattleHud();
  return menuBattleHud();
};
