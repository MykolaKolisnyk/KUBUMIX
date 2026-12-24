// Анімація персонажа й зброї в меню.
'use strict';

let previewEquipmentRuntime = { op: opYaw, gun: gunYaw, zoom: zoom, t: 0, draw: 0 };
animateLobby = function (t) {
  try {
    if (state === 'menu' && !document.hidden && ['lobby', 'arsenal'].includes(page)) {
      let m = previewEquipmentRuntime,
        dt = Math.min(0.08, Math.max(0, (t - (m.t || t)) / 1000)),
        a = 1 - Math.exp(-dt * 18);
      m.op += (opYaw - m.op) * a;
      m.gun += (gunYaw - m.gun) * a;
      m.zoom += (zoom - m.zoom) * a;
      if (Math.abs(opYaw - m.op) < 0.002) m.op = opYaw;
      if (Math.abs(gunYaw - m.gun) < 0.002) m.gun = gunYaw;
      if (Math.abs(zoom - m.zoom) < 0.002) m.zoom = zoom;
      let interval = previewFail ? 40 : 16;
      if (t - m.draw >= interval) {
        m.draw = t;
        if (page === 'lobby') renderPreview($('operatorPreview'), null, m.op, -0.07, 1, 0, true);
        else
          renderPreview(
            $('weaponPreview'),
            inventorySlot === 6
              ? null
              : inventorySlot === 1
                ? gunModel(classes[inspected].gun, skins[inspectedSkin].c)
                : gearModel(inventorySlot),
            m.gun,
            -0.14,
            m.zoom,
            0,
            false
          );
      }
    }
  } catch (e) {
    meshPreviewStats.errors++;
    meshPreviewStats.lastError = String(e);
  } finally {
    previewEquipmentRuntime.t = t;
    requestAnimationFrame(animateLobby);
  }
};
meshPreviewCache.clear();
