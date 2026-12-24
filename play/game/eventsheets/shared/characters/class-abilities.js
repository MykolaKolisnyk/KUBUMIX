// Спеціальні здібності класів.

'use strict';
let localAbilityOwner = null;
const labelClassAbilities = (en, uk) => gameText(en, uk);
function localAbilityRole() {
  return roleKey(netActive ? player?.cls || equipped : player?.localClassRole || equipped);
}
function localGear() {
  const cls = (a) => (a === player ? localAbilityRole() : a.role || a.cls);
  const kit = (a) => getClassEquipmentKit(cls(a)),
    side = (a) => sideAmmo(a === player ? ownedEquipmentState.side : a.side110 || 'px05');
  const mainCap = (a) => (a === player ? getLocalMagazineCapacity(0) : combatStats(a.role || a.cls, classes).cap);
  const blockStock = (a) => (a === player ? blocksLeft : (a.snapshotBlockCount ?? a.buildLeft ?? kit(a).blocks));
  return {
    canBlocks: (a) => blockStock(a) < kit(a).blocks,
    armor: (a) =>
      protectionArmor(a, a === player ? classDef.armor : combatStats(a.role || a.cls, classes).armor),
    blocks: (a, n) => {
      const old = blockStock(a),
        next = abilityRefill(old, kit(a).blocks, n);
      if (a === player) blocksLeft = next;
      else a.buildLeft = next;
      return next > old;
    },
    needsAmmo: (a) =>
      netActive && typeof a.needsAmmoIndicator === 'boolean'
        ? a.needsAmmoIndicator
        : a === player
          ? reserve[0] < mainCap(a) * 4 || reserve[1] < side(a).reserve
          : (a.spare || 0) < mainCap(a) * 4 ||
            (Number.isFinite(a.sideReserve186) && a.sideReserve186 < side(a).reserve),
    ammo: (a) => {
      const cap = mainCap(a),
        s = side(a);
      if (a === player) {
        reserve[0] = abilityRefill(reserve[0], cap * 4, cap * 2);
        reserve[1] = abilityRefill(reserve[1], s.reserve, getLocalMagazineCapacity(1) * 2);
      } else {
        a.spare = abilityRefill(a.spare || 0, cap * 4, cap * 2);
        if (Number.isFinite(a.sideReserve186))
          a.sideReserve186 = abilityRefill(a.sideReserve186, s.reserve, s.cap * 2);
      }
    }
  };
}
function abilityUnavailable(role, p, gear) {
  const def = Object.hasOwn(classDefinitions, role) ? classDefinitions[role] : reconClass;
  return def.unavailable(p, gear);
}
function localActionClassAbilities() {
  if (!player || player.dead || player.zombie || player.awaitingDeployment) return;
  const role = localAbilityRole(),
    gear = localGear(),
    result = classAction(player, role, [player, ...bots], visible, gear);
  planAt = 0;
  if (result) {
    if (role === 'medic') medCooldown = player.ability95;
    abilityFeedback(result.kind, result.target, result.amount, true, player);
  } else if (!(player.ability95 > 0)) abilityMessage(abilityUnavailable(role, player, gear));
  return result;
}
window.addEventListener(
  'keydown',
  (e) => {
    if (e.code === 'KeyE' && typeof canRedeploy === 'function' && canRedeploy()) return;
    if (
      e.code !== 'KeyE' ||
      e.repeat ||
      window.isControlCaptureActive ||
      window.isBattleSettingsOpen?.() ||
      window.studioRangeSession ||
      state !== 'play' ||
      !player ||
      player.dead ||
      player.zombie ||
      player.awaitingDeployment ||
      document.pointerLockElement !== canvas
    )
      return;
    e.preventDefault();
    if (netActive) {
      if (!(player.ability95 > 0)) {
        send({ ...inputPacket(false), ability95: true });
      }
    } else localActionClassAbilities();
  },
  true
);
const updateClassAbilities = update;
update = function (dt) {
  if (!netActive && player) {
    if (localAbilityOwner !== player) {
      localAbilityOwner = player;
      player.ability95 = 0;
    }
    for (const a of [player, ...bots]) {
      a.ability95 = Math.max(0, (a.ability95 || 0) - dt);
      a.spotTimeRemaining = Math.max(0, (a.spotTimeRemaining || 0) - dt);
      decaySpots(a, dt);
    }
  }
  return updateClassAbilities(dt);
};
const respClassAbilities = respawn;
respawn = function () {
  let v = respClassAbilities();
  clearAbilityScreen();
  abilityWorld = [];
  abilityUntil = 0;
  planAt = 0;
  if (player) {
    player.ability95 = 0;
    player.spotTimeRemaining = 0;
    player.teamSpotTimers = [0, 0, 0, 0];
  }
  return v;
};
const abilityHud = uiElement('div', 'ui-classAbilities-abilityHud-div');
abilityHud.id = 'abilityHud';
abilityHud.hidden = true;
$('battleNoticeStack').prepend(abilityHud);
const weaponIconClassAbilities = uiElement('img', 'ui-classAbilities-weaponIconClassAbilities-img');
weaponIconClassAbilities.id = 'weaponIconClassAbilities';
weaponIconClassAbilities.alt = '';
$('weapon').before(weaponIconClassAbilities);
let weaponKey = '', weaponIconRetryAt = 0;
const hudClassAbilities = updateHUD;
updateHUD = function () {
  const r = hudClassAbilities();
  let live =
    player && !player.dead && !player.zombie && !player.awaitingDeployment && ['play', 'chat'].includes(state);
  const range = !!window.studioRangeSession;
  // Не змінюємо атрибути повторно, якщо видимість залишилась тією самою.
  const hideAbility = !live || range, hideWeapon = !live;
  if (abilityHud.hidden !== hideAbility) abilityHud.hidden = hideAbility;
  if (weaponIconClassAbilities.hidden !== hideWeapon) weaponIconClassAbilities.hidden = hideWeapon;
  if (!live) {
    paintBattleResourceHud(false);
    clearAbilityScreen();
    abilityUntil = 0;
    abilityActivationPlan = null;
    planAt = 0;
    return r;
  }
  if (!range) {
    let role = localAbilityRole(),
      a = classAbility[role],
      left = Math.ceil(player.ability95 || 0);
    paintAbility(role, a, left);
    abilityHud.classList.toggle('waitingClassAbilities', left > 0);
  } else {
    clearAbilityScreen();
    abilityUntil = 0;
    abilityActivationPlan = null;
    planAt = 0;
  }
  let throwing = !!throwAction,
    supply = !throwing && slot === 3 && typeof selectedSupply === 'function' ? selectedSupply() : null,
    info = throwing
      ? { mesh: grenadeModel(selectedGrenadeKind), type: 'GRENADE' }
      : equipmentEquipmentRuntime(player),
    key = [
      previewResourceKey(),
      throwing ? 'throw' : slot,
      supply || '',
      slot === 1 ? equipped : slot === 2 ? ownedEquipmentState.side : info.type,
      slot === 1 ? activeFinish(equipped) : slot === 2 ? activeFinish(ownedEquipmentState.side) : 0,
      slot === 4 ? knifeChoice : '',
      slot === 6 ? selectedGrenadeKind : '',
      slot === 8 ? selectedSpecialKind : '',
      slot === 3 ? player.team : '',
      slot === 1 ? primaryOpticSelection : slot === 2 ? sideOpticSelection : ''
    ].join(':');
  if (throwing) {
    setHudText($('weapon'), grenadeName());
    setHudText($('mag'), ownedEquipmentState.grenades);
    setHudText($('reserve'), '');
  }
  paintBattleResourceHud(true);
  if (weaponKey !== key || (weaponIconClassAbilities.dataset.equipmentIconState === 'failed' &&
      performance.now() >= weaponIconRetryAt)) {
    weaponKey = key;
    weaponIconRetryAt = performance.now() + 1500;
    paintIcon(weaponIconClassAbilities, () => supply ? supplyIcon(supply) :
      !throwing && slot === 3 ? blockHudIcon(player.team) : hudIcon(info.mesh, 'hudClassAbilities:' + key, true));
  }
  return r;
};
const classMarks = uiElement('div', 'ui-classAbilities-classMarks-div');
classMarks.id = 'classMarks';
$('hud').append(classMarks);
const markerPool = [],
  confirmedMarks = new Map();
function markSeconds(b, team, now = performance.now()) {
  const snapshot = Array.isArray(b.teamSpotTimers)
    ? Number(b.teamSpotTimers[team]) || 0
    : b.spottingTeam === team
      ? Number(b.spotTimeRemaining) || 0
      : 0;
  const m = confirmedMarks.get(b.id);
  return Math.max(
    snapshot,
    m && m.team === team && m.spawn === b.spawn ? Math.max(0, (m.until - now) / 1000) : 0
  );
}
const markNet = handleNet;
handleNet = function (m) {
  if (m.type === 'joined') {
    confirmedMarks.clear();
    clearAbilityScreen();
    abilityWorld = [];
    abilityUntil = 0;
    planAt = 0;
  }
  const result = markNet(m);
  if (m.type === 'state') {
    const now = performance.now();
    for (const [id, mark] of confirmedMarks) {
      const b = findRemoteActor(id);
      if (!b || b.dead || b.spawn !== mark.spawn || mark.until <= now) confirmedMarks.delete(id);
    }
  }
  return result;
};

function paintClassMarks(eye, yaw, pitch, zoom, roll = 0) {
  let i = 0;
  const live = player && !player.dead && ['play', 'chat'].includes(state);
  if (live) {
    const vp = battleCamera(...eye, yaw, pitch, zoom, roll);
    for (const b of bots) {
      if (b.dead || b.awaitingDeployment) continue;
      const ally = b.team === player.team && !!b.zombie === !!player.zombie,
        marked = !ally && markSeconds(b, player.team) > 0;
      if ((!ally && !marked) || (ally && cfg.allyMarkers === false) || (marked && cfg.enemyMarkers === false))
        continue;
      const dist = Math.hypot(b.x - eye[0], b.y + 1 - eye[1], b.z - eye[2]);
      if (!ally && dist > getRenderViewDistance()) continue;
      const x = b.x,
        y = b.y + 2.02 - 0.43 * (b.crouchAmount || 0),
        z = b.z,
        w = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
      if (w <= 0.12 && !ally) continue;
      // Проєктуємо союзників за межами кадру на край екрана.
      const divisor = Math.max(0.12, Math.abs(w));
      let sx = (vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / divisor,
        sy = (vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / divisor;
      // Імена й здоров'я доступні лише в кадрі, при прямій видимості та в дальності рендеру.
      const onScreen = w > 0.12 && Math.abs(sx) <= 1 && Math.abs(sy) <= 1,
        inSight = onScreen && dist <= getRenderViewDistance() && labelVisible(b, eye);
      // Для ворогів зберігаємо попередню логіку; для союзників залишаємо позначку.
      if ((!onScreen && !ally) || (!ally && !marked && !inSight)) continue;
      // Навіть якщо союзник точно позаду, показуємо його напрямок на нижньому краї.
      if (!onScreen) {
        if (w <= 0.12 && Math.abs(sx) < 0.15) sy = -1;
        const allyMarkerClampScale = Math.max(Math.abs(sx) / 0.9, Math.abs(sy) / 0.84, 0.001);
        sx /= allyMarkerClampScale;
        sy /= allyMarkerClampScale;
      }
      let el = markerPool[i++];
      if (!el) {
        el = document.createElement('span');
        // Keep the icon and nickname together so their complete row can be centered above health.
        const identity = document.createElement('span');
        identity.className = 'playerMarkerIdentity';
        identity.append(document.createElement('i'), document.createElement('b'));
        const health = document.createElement('span');
        health.className = 'allyHealthBar';
        for (let j = 0; j < 5; j++) {
          const cell = document.createElement('span');
          cell.append(document.createElement('em'));
          health.append(cell);
        }
        el.append(identity, health);
        classMarks.append(el);
        markerPool.push(el);
      }
      el.className = marked
        ? 'reconClassAbilities' + (inSight ? '' : ' occluded')
        : 'allyClassAbilities' + (inSight ? '' : ' allyMarkerOccluded') + (!onScreen ? ' allyMarkerScreenEdge' : '');
      el.style.setProperty('--ally', teams[player.team]?.hex || '#9fe7ff');
      const identity = el.children[0], icon = identity.children[0], name = identity.children[1];
      icon.textContent = marked
        ? cfg.colorblindTeams === true || cfg.highContrastMarkers === true
          ? '×'
          : '◇'
        : cfg.colorblindTeams === true
          ? teamAccessibilitySymbol(b.team)
          : cfg.highContrastMarkers === true
            ? '+'
            : '◆';
      name.textContent = marked
        ? `${labelClassAbilities('MARKED', 'ПОЗНАЧЕНО')}, ${Math.ceil(markSeconds(b, player.team))}${labelClassAbilities("S", "С")}`
        : b.name || '';
      const nameVisible = !ally || inSight;
      name.hidden = !nameVisible || !name.textContent;
      const health = el.children[1];
      health.hidden = !ally || !inSight || !cfg.allyHealthBars || !Number.isFinite(b.hp);
      if (!health.hidden) {
        const max = b.maxHp || combatStats(b.role || b.cls, classes).hp || 100,
          ratio = vitalsRatio(b.hp, max);
        for (let j = 0; j < 5; j++)
          health.children[j].firstChild.style.width = Math.max(0, Math.min(1, ratio * 5 - j)) * 100 + '%';
        health.style.setProperty('--vital-segment-fill', vitalsColor(ratio));
        health.dataset.empty = String(ratio === 0);
      }
      el.style.opacity = String(ally ? (cfg.allyMarkerOpacity ?? 1) : (cfg.enemyMarkerOpacity ?? 1));
      el.style.left = 50 + sx * 50 + '%';
      el.style.top = 50 - sy * 50 + '%';
      el.hidden = false;
    }
  }
  for (; i < markerPool.length; i++) markerPool[i].hidden = true;
}
const worldClassAbilities = drawWorld;
drawWorld = function (eye, yaw, pitch, zoom, roll = 0) {
  const r = worldClassAbilities(eye, yaw, pitch, zoom, roll);
  paintClassMarks(eye, yaw, pitch, zoom, roll);
  return r;
};
const eventClassAbilities = netEvent;
netEvent = function (e) {
  if (e.type === 'abilityDenied96') {
    if (e.source === myId && player) {
      planAt = 0;
      const role = localAbilityRole(),
        gear = localGear();
      abilityMessage(
        classPlan(player, role, [player, ...bots], visible, gear)
          ? labelClassAbilities("TARGET UNAVAILABLE", "ЦІЛЬ НЕДОСТУПНА")
          : abilityUnavailable(role, player, gear)
      );
    }
    return;
  }
  if (e.type === 'ability95') {
    if (e.kind === 'recon' && player) {
      const source = e.source === myId ? player : findRemoteActor(e.source),
        target = findRemoteActor(e.target);
      if (source && target && !target.dead && source.team === player.team && target.team !== player.team) {
        confirmedMarks.set(target.id, {
          team: source.team,
          spawn: target.spawn,
          until: performance.now() + 8000
        });
      }
    }
    if (player)
      abilityFeedback(
        e.kind,
        e.target === myId ? player : findRemoteActor(e.target),
        e.amount,
        e.source === myId,
        e.source === myId ? player : findRemoteActor(e.source)
      );
    return;
  }
  return eventClassAbilities(e);
};

// П'ять стриманих сигналів першої особи з відповідними ефектами тіла та перевіркою глибини.
const classAbilityStyles = Object.fromEntries(
  ['assault', 'medic', 'engineer', 'support', 'recon'].map(id => [id, classDefinitions[id].feedback])
);
const classAbilityOverlay = uiElement('div', 'classAbilityOverlay');
classAbilityOverlay.id = 'classAbilityOverlay';
classAbilityOverlay.hidden = true;
classAbilityOverlay.setAttribute('aria-hidden', 'true');
$('hud').prepend(classAbilityOverlay);
let abilityScreenState = null,
  abilityWorld = [],
  abilityMeshes = null,
  abilityUntil = 0,
  abilityStatusMessage = '';
function abilityMessage(text) {
  abilityStatusMessage = text;
  abilityUntil = performance.now() + 1450;
}
function clearAbilityScreen() {
  abilityScreenState = null;
  classAbilityOverlay.hidden = true;
}
function abilityFeedback(kind, target, amount, own, source = own ? player : null) {
  const look = classAbilityStyles[kind];
  if (!look) return;
  const actor = kind === 'recon' ? source : target,
    now = performance.now(),
    local = !!player && (own || (kind !== 'recon' && target === player));
  if (actor && !actor.dead && !actor.awaitingDeployment && !actor.zombie) {
    const old = abilityWorld.find(
      (e) => e.actor === actor && e.kind === kind && e.spawn === actor.spawn && now - e.at < 180
    );
    if (!old) {
      abilityWorld = abilityWorld.filter((e) => e.actor !== actor || e.kind !== kind);
      abilityWorld.push({ actor, kind, spawn: actor.spawn, at: now });
      if (abilityWorld.length > 48) abilityWorld.shift();
    }
  }
  // Сканування супротивника залишається наявною командною міткою; не розкриваємо нові позиції ворогів.
  if (
    local &&
    !player.dead &&
    !player.zombie &&
    !window.studioRangeSession &&
    !(
      abilityScreenState?.owner === player &&
      abilityScreenState.kind === kind &&
      now - abilityScreenState.at < 180
    )
  ) {
    abilityUntil = 0;
    abilityScreenState = { owner: player, spawn: player.spawn, kind, at: now };
    classAbilityOverlay.dataset.kind = kind;
    classAbilityOverlay.style.setProperty('--ability-alpha', '0');
    classAbilityOverlay.style.setProperty('--ability-edge', '0');
    classAbilityOverlay.style.setProperty('--ability-rgb', look.rgb);
    classAbilityOverlay.hidden = false;
    sound(kind === 'recon' ? 'equip' : 'heal', 0.5);
  }
}
function paintAbilityScreen(now) {
  const e = abilityScreenState,
    live = player && !player.dead && !player.zombie && !player.awaitingDeployment && ['play', 'chat'].includes(state);
  if (!e || !live || e.owner !== player || e.spawn !== player.spawn || window.studioRangeSession) {
    clearAbilityScreen();
    return;
  }
  const u = (now - e.at) / classAbilityStyles[e.kind].duration;
  if (u >= 1) {
    clearAbilityScreen();
    return;
  }
  const t = Math.max(0, u),
    envelope = Math.sin(Math.PI * t),
    rise = 100 * (1 - Math.pow(1 - t, 1.15));
  classAbilityOverlay.style.setProperty('--ability-y', rise + '%');
  classAbilityOverlay.style.setProperty('--ability-alpha', (envelope * 0.43).toFixed(3));
  classAbilityOverlay.style.setProperty('--ability-edge', (envelope * 0.28).toFixed(3));
  classAbilityOverlay.style.setProperty('--ability-scale', (0.78 + t * 0.36).toFixed(3));
}
function abilityWorldGeometry(e, t, emit) {
  const a = e.actor,
    look = classAbilityStyles[e.kind],
    k = Math.max(0, Math.min(1, t)),
    height = 1.8 - 0.44 * Math.max(0, Math.min(1, a.crouchAmount || 0));
  const color = [2 + look.color[0], look.color[1], look.color[2]],
    fade = Math.min(1, (1 - k) * 5);
  const ring = (layer, y, r, h, segments = 20, gap = 0, turn = 0) => {
    h *= fade;
    if (h < 0.002) return;
    const c = Math.cos(turn), s = Math.sin(turn);
    emit(layer, 'abilityRing95_' + segments + '_' + Math.round(gap * 100), [a.x, y, a.z], [r, h, r], color, [[c, 0, s], [0, 1, 0], [-s, 0, c]]);
  };
  const scan = (progress, radius = 0.55, segments = 20, gap = 0, turn = 0) => {
    if (progress < 0 || progress > 1) return;
    const y = a.y + 0.07 + progress * (height - 0.08);
    ring(0, y, radius, 0.19, segments, gap, turn);
    ring(1, y, radius + 0.004, 0.035, segments, gap, turn);
  };
  if (look.shape === 'rise') {
    scan(k, 0.57);
    scan(k - 0.17, 0.53);
  } else if (look.shape === 'medical') {
    scan(k, 0.58);
    scan(k * 1.35 - 0.46, 0.59, 16, 0.22, k);
    // Розташовуємо авторську модель медичного хреста.
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + k * 1.3,
        baseY = a.y + 0.3 + ((k * 0.97 + i * 0.14) % 1) * height * 0.72,
        x = a.x + Math.cos(ang) * 0.63,
        z = a.z + Math.sin(ang) * 0.63;
      emit(1, "abilityCross95", [x, baseY, z], [1, 1, 1], color);
    }
  } else if (look.shape === 'repair') {
    scan(k, 0.61, 8, 0.28, k * 2);
    scan(k - 0.22, 0.53, 8, 0.4, -k * 2);
  } else if (look.shape === 'supply') {
    scan(k, 0.55, 12, 0.42, -k);
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI) / 4 + k * 2.4,
        y = a.y + 0.1 + ((k + i * 0.09) % 1) * (height - 0.12);
      emit(1, "worldFragment94", [a.x + Math.cos(ang) * .61, y + .065, a.z + Math.sin(ang) * .61], [.05, .13, .05], color);
    }
  } else {
    // Компактний імпульс сканування розходиться від розвідника, не ворога.
    ring(0, a.y + 0.22 + k * 0.34, 0.28 + k * 0.8, 0.13, 24, 0.1, k);
    ring(1, a.y + 0.22 + k * 0.34, 0.285 + k * 0.8, 0.028, 24, 0.1, k);
    if (k > 0.18) {
      ring(0, a.y + 0.18 + (k - 0.18) * 0.34, 0.28 + (k - 0.18) * 0.8, 0.1, 20, 0.22, -k);
      ring(1, a.y + 0.18 + (k - 0.18) * 0.34, 0.285 + (k - 0.18) * 0.8, 0.025, 20, 0.22, -k);
    }
  }
}
function drawClassAbilityFX(eye) {
  const now = performance.now();
  paintAbilityScreen(now);
  if (!player || !['play', 'chat', 'pause', 'spectate'].includes(state)) {
    abilityWorld = [];
    return;
  }
  abilityWorld = abilityWorld.filter(
    (e) =>
      !e.actor.dead &&
      !e.actor.zombie &&
      e.actor.spawn === e.spawn &&
      now - e.at < classAbilityStyles[e.kind].duration
  );
  if (!abilityWorld.length) return;
  const layers = (abilityMeshes ||= [
    Object.assign(mesh(), { transient: true }),
    Object.assign(mesh(), { transient: true })
  ]);
  for (const m of layers) m.data.length = 0;
  // Прозорі смуги враховують глибину сцени, не відкидають тіней і не освітлюють навколишній світ.
  for (const e of abilityWorld) {
    const a = e.actor;
    if (a === player || !bots.includes(a) || Math.hypot(a.x - eye[0], a.y - eye[1], a.z - eye[2]) > 45)
      continue;
    const t = (now - e.at) / classAbilityStyles[e.kind].duration;
    abilityWorldGeometry(e, t, (layer, name, center, size, color, axes) => {
      emitWorldProp(layers[layer], center, size, color, name, axes);
    });
  }
  if (!layers.some((m) => m.data.length)) return;
  layers[0].opacity = 0.18;
  layers[1].opacity = 0.68;
  setGameFlat(1);
  setGameTransparency(true);
  try {
    for (const m of layers)
      if (m.data.length) {
        upload(m);
        draw(m);
      }
  } finally {
    setGameTransparency(false);
    setGameFlat(0);
  }
}
const abilityHudLabel = uiElement('span', 'abilityHudNameLabel'),
  abilityHudStatus = uiElement('span', 'abilityHudStatusLabel'),
  abilityHudRail = uiElement('i', 'abilityHudRailTrack'),
  abilityHudFill = uiElement('b', 'abilityHudProgressFill');
const abilityKeyHint = uiElement('kbd', 'abilityKeyHint');
abilityHudRail.append(abilityHudFill);
abilityHud.replaceChildren(abilityKeyHint, abilityHudLabel, abilityHudStatus, abilityHudRail);
let planAt = 0,
  abilityActivationPlan = null,
  planOwner = null,
  planRole = null;
function paintAbility(role, a, left) {
  const now = performance.now(),
    key = controlLabel('key', 'KeyE', gameLanguage === 'uk'),
    gear = localGear();
  if (now >= planAt || planOwner !== player || planRole !== role || role === 'assault') {
    planOwner = player;
    planRole = role;
    planAt = now + 130;
    abilityActivationPlan = classPlan(player, role, [player, ...bots], visible, gear);
  }
  setHudText(abilityKeyHint, key);
  setHudText(abilityHudLabel, labelClassAbilities(a.en, a.uk));
  const denied = now < abilityUntil && !left,
    ready = !left && !!abilityActivationPlan && !denied;
  setHudText(abilityHudStatus, left
    ? labelClassAbilities("COOLDOWN: ", "ВІДНОВЛЕННЯ: ") + left + labelClassAbilities("S", "С")
    : denied
      ? abilityStatusMessage
      : abilityActivationPlan
        ? abilityActivationPlan === player
          ? labelClassAbilities("READY — SELF", "ГОТОВО, НА СЕБЕ")
          : labelClassAbilities("READY: ", "ГОТОВО: ") +
            String(abilityActivationPlan.name || labelClassAbilities("TARGET", "ЦІЛЬ")).slice(0, 20)
        : abilityUnavailable(role, player, gear));
  abilityHud.classList.toggle('abilityNoTarget', !left && !ready);
  abilityHud.classList.toggle('abilityReady', ready);
  abilityHud.classList.toggle('abilityDeniedState', denied);
  const transform = 'scaleX(' + (left ? clamp(1 - (player.ability95 || 0) / a.cool, 0, 1) : ready ? 1 : 0) + ')';
  if (abilityHudFill.style.transform !== transform) abilityHudFill.style.transform = transform;
}


let labelVisibilityCache = new WeakMap();
function labelVisible(b, eye) {
  let t = performance.now(),
    old = labelVisibilityCache.get(b);
  if (
    old &&
    t - old.t < 100 &&
    old.rev === terrainRevision &&
    Math.hypot(eye[0] - old.x, eye[1] - old.y, eye[2] - old.z) < 0.45 &&
    Math.hypot(b.x - old.bx, b.y - old.by, b.z - old.bz) < 0.45
  )
    return old.ok;
  let dx = b.x - eye[0],
    dy = b.y + 1.75 - 0.43 * (b.crouchAmount || 0) - eye[1],
    dz = b.z - eye[2],
    l = Math.hypot(dx, dy, dz),
    ok = l < 0.15 || ray(...eye, dx / l, dy / l, dz / l, l).t >= l - 0.12;
  labelVisibilityCache.set(b, {
    t,
    rev: terrainRevision,
    x: eye[0],
    y: eye[1],
    z: eye[2],
    bx: b.x,
    by: b.y,
    bz: b.z,
    ok
  });
  return ok;
}

