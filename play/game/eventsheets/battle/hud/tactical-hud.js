// Території захоплення, індикатор міномета та бойові тактичні показники.

'use strict';

let territory = new Map(),
  ownerTacticalHud = null;
function captureTacticalHud(dt) {
  if (ownerTacticalHud !== player) {
    territory.clear();
    ownerTacticalHud = player;
  }
  for (const e of [player, ...bots]) {
    if (e.dead || e.awaitingDeployment || e.y < TERRAIN_SURFACE_HEIGHT - 0.1) continue;
    const x = Math.floor(e.x),
      z = Math.floor(e.z),
      y = Math.floor(e.y - 0.05);
    if (x < 0 || z < 0 || x >= N || z >= N || !get(x, y, z)) continue;
    const k = x + N * z,
      prior = territory.get(k);
    if (prior === e.team) continue;
    territory.set(k, e.team);
    if (prior !== undefined) scores[prior] = Math.max(0, scores[prior] - 1);
    scores[e.team]++;
  }
}
function paintCapture(c, s) {
  for (const [k, t] of territory) {
    c.globalAlpha = 0.65;
    c.fillStyle = teams[t].hex;
    c.fillRect((k % N) * s, Math.floor(k / N) * s, s + 0.3, s + 0.3);
  }
  c.globalAlpha = 1;
}
const capUpload = upload;
upload = function (m) {
  if (m === dynamic && modeIndex === 2 && !netActive && player) {
    for (const [k, t] of territory) {
      let x = k % N,
        z = Math.floor(k / N);
      if (Math.hypot(x - player.x, z - player.z) > 30 || !get(x, TERRAIN_SURFACE_HEIGHT - 1, z) || get(x, TERRAIN_SURFACE_HEIGHT, z))
        continue;
      placeWorldProp(m, x + .035, TERRAIN_SURFACE_HEIGHT + .006, z + .035, .93, .012, .93, teams[t].col, "worldMarkerTile94");
    }
  }
  return capUpload(m);
};
// Кеш лише для індикатора. Фактичний постріл як і раніше перевіряє
// перешкоди без кешу через specialProjectile у бойовому модулі.
let mortarHudGeometry = null;
function mortarHudGeometryFor() {
  const p = player, pitch = heavyAction?.pitch ?? p.pitch;
  const c = mortarHudGeometry;
  if (c && c.player === p && c.world === blocks && c.rev === voxelMutation &&
      c.n === N && c.h === H && c.x === p.x && c.y === p.y && c.z === p.z &&
      c.yaw === p.yaw && c.pitch === pitch) return c;
  // Міномет перевіряє позицію, кут і позу; повний об'єкт гравця не потрібен.
  const actor = { x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch, crouchAmount: 1, team: p.team },
    solid = (x, y, z) => get(Math.floor(x), Math.floor(y), Math.floor(z));
  let reason = '', range = 0;
  if (mortarRoofBlocked(actor, solid)) reason = 'roof';
  else if (!specialProjectile(actor, 'lx80', solid)) reason = 'path';
  else range = mortarRange(actor.pitch);
  return mortarHudGeometry = {
    player: p, world: blocks, rev: voxelMutation, n: N, h: H,
    x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch, reason, range
  };
}
function mortarHudText() {
  const uk = gameLanguage === 'uk', { reason, range } = mortarHudGeometryFor();
  if (reason === 'roof')
    return { text: uk ? 'ПОТРІБНЕ ВІДКРИТЕ НЕБО' : 'OPEN SKY REQUIRED', blocked: true };
  if (reason === 'path')
    return { text: uk ? 'НАПРЯМ ЗАБЛОКОВАНО' : 'PATH BLOCKED', blocked: true };
  // Приблизна горизонтальна дальність польоту в блоках, без урахування перешкод.
  // Мова і форматування читаються щоразу, окремо від геометрії.
  return {
    text: (uk ? 'ДАЛЬНІСТЬ: ~' : localize("RANGE: ~")) + formatBlockDistance(range, 0),
    blocked: false
  };
}
const mortarHUD = uiElement('div', 'mortarRangeIndicator');
mortarHUD.id = 'mortarRangeIndicator';
mortarHUD.hidden = true;
$('hud').append(mortarHUD);
const hudTacticalHud = updateHUD;
updateHUD = function () {
  hudTacticalHud();
  const showMortar = !!player && !player.dead && slot === 8 && selectedSpecialKind === 'lx80' && state === 'play';
  if (mortarHUD.hidden !== !showMortar) mortarHUD.hidden = !showMortar;
  if (!showMortar) mortarHudGeometry = null;
  if (showMortar) {
    const { text, blocked } = mortarHudText();
    mortarHUD.classList.toggle('tacticalHudBlocked', blocked);
    if (mortarHUD.textContent !== text) mortarHUD.textContent = text;
  }
  if (!player) return;
  if (player.dead) flashUntil = 0;
  if (slot === 8) {
    setHudText($('weapon'), specialName());
    setHudText($('mag'),
      selectedSpecialKind === 'lx10' ? (selectedSpecialAmmo && !rocketReloadRemaining() ? 1 : 0) : selectedSpecialAmmo);
    setHudText($('reserve'),
      '/' +
      (selectedSpecialKind === 'lx10'
        ? Math.max(0, selectedSpecialAmmo - (rocketReloadRemaining() ? 0 : 1))
        : shopEconomy.quantity('special:' + selectedSpecialKind)));
    setHudText($('action'),
      selectedSpecialKind === 'lx80'
        ? mortarHUD.textContent +
          (mortarHUD.classList.contains('tacticalHudBlocked')
            ? ''
            : ' — ' + localizedGameText("TILT WITH MOUSE", "НАХИЛ МИШЕЮ"))
        : heavyCrouch()
          ? gameLanguage === 'uk'
            ? 'ПІДГОТОВКА'
            : 'DEPLOYING'
          : 'LMB: USE');
  }
  if (slot === 6) {
    setHudText($('mag'), ownedEquipmentState.grenades);
    setHudText($('reserve'), '/' + shopEconomy.quantity('grenade:' + selectedGrenadeKind));
  }
  if (modeIndex === 5 && player.zombie)
    $('hpbar').style.width = Math.min(100, (100 * player.hp) / Math.max(3000, player.maxHp || 3000)) + '%';
  flashEl.style.opacity = String(
    Math.min(0.94, Math.pow(Math.max(0, (flashUntil - performance.now()) / 1900), 0.7) * 1.12)
  );
};
