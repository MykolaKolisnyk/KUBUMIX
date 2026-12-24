// Керування фоновою 3D-сценою меню.
'use strict';

let menuScene = false,
  menuMap = 9,
  menuSize = '';
async function drawLobby(t) {
  if (state === 'menu' && !document.hidden) {
    let size = innerWidth + 'x' + innerHeight;
    if (!menuScene || size !== menuSize) {
      menuSize = size;
      try {
        await loadBundledMap(menuMap);
        if (state !== 'menu' || document.hidden || (typeof resourceLoadingInProgress !== 'undefined' && resourceLoadingInProgress)) {
          setTimeout(() => drawLobby(performance.now()), 500);
          return;
        }
        let oldMap = mapIndex,
          oldPlayer = player;
        mapIndex = menuMap;
        player = null;
        try {
          genMap();
          rebuild();
          resize();
          let eye = [28, 12.5, 50],
            yaw = Math.atan2(28 - eye[0], eye[2] - 19);
          runWebGPUGameFrame(() => drawWorld(eye, yaw, -0.07, 1));
          menuScene = true;
        } catch (e) {
          console.warn('Lobby renderer:', e.message);
        } finally {
          player = oldPlayer;
          mapIndex = oldMap;
        }
      } catch (e) {
        console.warn(e);
      }
    }
  } else if (state !== 'menu') menuScene = false;
  setTimeout(() => drawLobby(performance.now()), 500);
}

const menuBase = menu;
menu = function () {
  resetDeath();
  menuScene = false;
  return menuBase();
};
