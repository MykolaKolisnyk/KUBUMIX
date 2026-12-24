// Прев’ю встановлення блоків та обробник бойового вводу.
'use strict';

const ghost = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
ghost.id = 'ghost';
ghost.setAttribute('hidden', '');
ghost.setAttribute('viewBox', '0 0 100 100');
ghost.setAttribute('preserveAspectRatio', 'none');
$('hud').append(ghost);
function placementCombatModels() {
  if (!player || player.dead || slot !== 3 || state !== 'play') return null;
  const supply = typeof selectedSupply === 'function' && selectedSupply();
  if (supply) {
    if (!shopEconomy.quantity('block:' + supply)) return null;
    const t = supplyTarget();
    return t ? [t.x, t.y, t.z].map((v, i) => v + t.n[i]) : null;
  }
  if (!blocksLeft) return null;
  const o = [player.x, player.y + eyeHeight(player), player.z],
    d = dir(player.yaw, player.pitch),
    r = ray(...o, ...d, BUILD_REACH);
  return bridgePlacement(player, o, d, r, [player, ...bots], get, N, H);
}
function ghostDraw(eye, yaw, pitch, zoom, roll) {
  if (!player || player.dead || state !== 'play' || slot !== 3 || player.zombie) {
    if (!ghost.hasAttribute('hidden')) ghost.setAttribute('hidden', '');
    if (ghost.dataset.previewToolMotion) {
      ghost.replaceChildren();
      ghost.dataset.previewToolMotion = '';
    }
    return;
  }
  const vp = battleCamera(...eye, yaw, pitch, zoom, roll),
    toClip = (p) => {
      let [x, y, z] = p;
      return [
        vp[0] * x + vp[4] * y + vp[8] * z + vp[12],
        vp[1] * x + vp[5] * y + vp[9] * z + vp[13],
        vp[3] * x + vp[7] * y + vp[11] * z + vp[15]
      ];
    };
  const near = 0.065,
    clipNear = (pts) => {
      let out = [];
      for (let i = 0; i < pts.length; i++) {
        let a = pts[i],
          b = pts[(i + 1) % pts.length];
        if (a[2] >= near) out.push(a);
        if (a[2] >= near !== b[2] >= near) {
          let t = (near - a[2]) / (b[2] - a[2]);
          out.push(a.map((v, j) => v + (b[j] - v) * t));
        }
      }
      return out;
    };
  const screen = (p) => [(p[0] / p[2]) * 50 + 50, 50 - (p[1] / p[2]) * 50],
    fmt = (p) => p.map((v) => v.toFixed(3)).join(',');
  let html = '';
  if (slot === 3) {
    const v = placementCombatModels();
    if (v)
      for (const [n, pts] of faces) {
        let center = v.map((x, i) => x + 0.5 + n[i] * 0.5);
        if (
          n.reduce((v, q, i) => v + q * (eye[i] - center[i]), 0) <= 0.001 ||
          get(...v.map((x, i) => x + n[i]))
        )
          continue;
        let p = clipNear(pts.map((q) => toClip(q.map((x, i) => x + v[i]))));
        if (p.length >= 3)
          html += '<polygon class="buildFace" points="' + p.map((q) => fmt(screen(q))).join(' ') + '"/>';
      }
  }
  ghost.toggleAttribute('hidden', !html);
  if (ghost.dataset.previewToolMotion !== html) {
    ghost.dataset.previewToolMotion = html;
    ghost.innerHTML = html;
  }
}
const worldCombatModels = drawWorld;
drawWorld = function (eye, yaw, pitch, zoom, roll = 0) {
  worldCombatModels(eye, yaw, pitch, zoom, roll);
  ghostDraw(eye, yaw, pitch, zoom, roll);
};

document.addEventListener(
  'mousedown',
  (e) => {
    if (
      state !== 'play' ||
      !player ||
      player.dead ||
      e.button !== 0 ||
      slot === 6 ||
      slot === 8 ||
      throwAction ||
      !isCombatInputFocused() ||
      mouse[0] ||
      weaponBlocked(player, slot)
    )
      return;
    if ((slot === 1 || slot === 2 || slot === 8) && isLocalPlayerSprinting()) return;
    if (slot >= 1 && slot <= 2) {
      if (!netActive) {
        aim = aimAllowed();
        fire();
        return;
      }
    }
    if (!netActive) return;
    if (slot === 3 && !placementCombatModels()) return;
    if (isMelee(slot)) predictMelee(true);
    else if (slot <= 2) predictFire(true);
    let m = inputPacket(false);
    m.fire = true;
    m.tap = true;
    send(m);
    if (slot === 3) {
      m = inputPacket(false);
      m.fire = false;
      m.tap = false;
      send(m);
    }
  },
  true
);
