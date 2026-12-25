// Ігрова камера від першої особи та плавне відображення мережевого руху.

'use strict';

// Налаштування поля зору KUBUMIX належать ігровій камері.
function viewmodelCamera() {
  const m = camera(0, 0, 0, 0, 0, 1, 0, 70);
  if (cfg.leftHand) for (let i = 0; i < 16; i += 4) m[i] *= -1;
  return m;
}
function worldFov() {
  return Math.max(55, Math.min(95, Number(cfg.fov) || 70));
}
function battleCamera(x,y,z,yaw,pitch,zoom=1,roll=0) {
  const far = Math.max(220, getRenderViewDistance() + 16);
  return camera(x,y,z,yaw,pitch,zoom,roll,worldFov(),far);
}

// Погойдуємо лише вид від першої особи; дію інструмента визначає
// авторитетне положення гравця. На суші й у режимі спостереження зсуву немає.
function battlePresentationEye(eye) {
  const base = typeof landingCamera === 'function' ? landingCamera(eye) : eye;
  const swim = !player || player.dead || !['play','chat'].includes(state)
    ? 0 : visualSwimOffset(player);
  return swim ? [base[0],base[1]+swim,base[2]] : base;
}
(() => {
  let cameraPos = null,
    cameraPlayer = null,
    cameraSpawn = null,
    cameraAt = 0;
  const drawWorldBeforeCamera = drawWorld;
  drawWorld = function (eye, yaw, pitch, zoom, roll = 0) {
    if (
      !netActive ||
      !player ||
      player.dead ||
      state === 'loading' ||
      state === 'teamselect' ||
      (typeof movementPrediction !== 'undefined' && movementPrediction.snap && state === 'play')
    ) {
      cameraPos = null;
      return drawWorldBeforeCamera(battlePresentationEye(eye), yaw, pitch, zoom, roll);
    }
    let now = performance.now(),
      dt = Math.min(0.1, Math.max(0, (now - cameraAt) / 1000));
    cameraAt = now;
    if (
      !cameraPos ||
      cameraPlayer !== player ||
      cameraSpawn !== player.spawn ||
      Math.hypot(...eye.map((x, i) => x - cameraPos[i])) > 2
    ) {
      cameraPos = eye.slice();
      cameraPlayer = player;
      cameraSpawn = player.spawn;
    } else {
      let a = 1 - Math.exp(-dt * 24);
      for (let i = 0; i < 3; i++) cameraPos[i] += (eye[i] - cameraPos[i]) * a;
      if (
        collides(
          cameraPos[0],
          cameraPos[1] - eyeHeight(player),
          cameraPos[2],
          0.29,
          1.72 - 0.45 * (player.crouchAmount || 0)
        )
      )
        cameraPos = eye.slice();
    }
    return drawWorldBeforeCamera(battlePresentationEye(cameraPos), yaw, pitch, zoom, roll);
  };
  const menuBeforeCamera = menu;
  menu = function () {
    ++loadingRequestId;
    resourceLoadingInProgress = false;
    deployButton.hidden = true;
    baseHideLoadingScreen();
    cameraPos = null;
    return menuBeforeCamera();
  };
})();
