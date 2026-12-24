// Камера та фоновий рендер вибору спорядження.

'use strict';

function deploymentOverviewPose(now, size, top, cpu = false) {
  const center = size / 2,
    a = now * 0.000085,
    surface = TERRAIN_SURFACE_HEIGHT;
  const r = Math.max(12, Math.min(cpu ? 20 : 32, size * 0.24));
  const h = Math.max(surface + 14, Math.min(CLOUD_BASE_HEIGHT - 5, Math.max(surface + r * 1.12, top + 6)));
  const target = surface + Math.min(5, Math.max(2, (top - surface) * 0.35));
  const x = center + Math.cos(a) * r,
    z = center + Math.sin(a) * r;
  return {
    eye: [x, h, z],
    yaw: Math.atan2(center - x, z - center),
    pitch: -Math.atan2(h - target, r),
    zoom: 0.9
  };
}
// Лише початкове меню висадки використовує верхню камеру карти.
let deploymentCost = 12;
let lastDeploymentDraw = -Infinity,
  deploymentBackgroundOwner = null,
  deploymentBackgroundSize = '',
  deploymentCameraTime = 0;
function shouldDrawDeployment(now, owner, live, size, entered, interacted) {
  if (entered || owner !== deploymentBackgroundOwner || size !== deploymentBackgroundSize) return true;
  // Плавна камера та живий фон меню. Враховуємо вартість кадру, а не зупиняємо світ.
  return now - lastDeploymentDraw >= Math.max(32, deploymentCost * 1.15);
}
function refreshDeploymentBackground(now) {
  paintDeploymentPreparation();
  const owner = deploymentTeamScoreboard,
    size = [
      innerWidth,
      innerHeight,
      devicePixelRatio,
      cfg.renderScale,
      cfg.ssaa,
      cfg.quality,
      perf.scale
    ].join(':');
  if (
    !shouldDrawDeployment(
      now,
      owner,
      !!battleRedeploy,
      size,
      perf.lastState !== state,
      deployInteraction
    )
  )
    return;
  if (owner !== deploymentBackgroundOwner || perf.lastState !== state) deploymentCameraTime = now;
  else deploymentCameraTime += Math.min(70, Math.max(0, now - lastDeploymentDraw));
  resize();
  const started = performance.now();
  drawDeploymentBackground(battleRedeploy ? now : deploymentCameraTime);
  deploymentCost = deploymentCost * 0.8 + Math.max(1, performance.now() - started) * 0.2;
  lastDeploymentDraw = now;
  deploymentBackgroundOwner = owner;
  deploymentBackgroundSize = size;
}
function drawDeploymentBackground(now) {
  const battle = battleRedeploy?.owner === player && battleRedeploy.view;
  const v = battle
    ? { ...battleRedeploy.view, eye: [player.x, player.y + eyeHeight(player), player.z] }
    : deploymentOverviewPose(now, N, terrainBakeState.world === blocks ? terrainBakeState.top : TERRAIN_SURFACE_HEIGHT + 10, false);
  runWebGPUGameFrame(() => {
    if (battle && !player.dead) {
      drawWorld(v.eye, v.yaw, v.pitch, v.zoom);
      drawWeapon();
    } else drawWorld(v.eye, v.yaw, v.pitch, v.zoom);
  });
}
