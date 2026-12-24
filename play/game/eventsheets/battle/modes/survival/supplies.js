// Постачання в режимі виживання.

'use strict';
let survivalSupplies = [];
const survivalSupplyColors = {
  ammo: { block: [0.27, 0.29, 0.33], light: [2.9, 0.95, 1], hex: '#d6e3f2', label: ['AMMO', 'НАБОЇ'] },
  health: {
    block: [0.09, 0.32, 0.18],
    light: [2.27, 1, 0.54],
    hex: '#54ff91',
    label: ['HEALTH', 'ЗДОРОВ’Я']
  },
  armor: { block: [0.12, 0.25, 0.46], light: [2.3, 0.72, 1], hex: '#57baff', label: ['ARMOR', 'БРОНЯ'] },
  sideammo: {
    block: [0.37, 0.24, 0.12],
    light: [3, 0.72, 0.32],
    hex: '#ffb967',
    label: ['SIDEARM AMMO', 'НАБОЇ ПІСТОЛЕТА']
  },
  blocks: {
    block: [0.28, 0.17, 0.42],
    light: [2.83, 0.62, 1],
    hex: '#d7a5ff',
    label: ['BUILDING BLOCKS', 'БУДІВЕЛЬНІ БЛОКИ']
  }
};
function supplyNotice(kind) {
  const text = {
    ammo: ["AMMUNITION REPLENISHED", "НАБОЇ ПОПОВНЕНО"],
    health: ["HEALTH RESTORED", "ЗДОРОВ’Я ВІДНОВЛЕНО"],
    armor: ["ARMOR RESTORED", "БРОНЮ ВІДНОВЛЕНО"],
    sideammo: ["SIDEARM AMMUNITION REPLENISHED", "НАБОЇ ПІСТОЛЕТА ПОПОВНЕНО"],
    blocks: ["BUILDING BLOCKS REPLENISHED", "БУДІВЕЛЬНІ БЛОКИ ПОПОВНЕНО"]
  }[kind];
  if (text) {
    notice(text[gameLanguage === 'uk' ? 1 : 0], 1.6);
    sound('heal', 0.55);
  }
}
function resetSurvivalSupplies() {
  survivalSupplies = [];
  survivalSupplyLabelLayer.hidden = true;
  closeSupplyMenu();
}
const supplyMenuBase = menu;
menu = function () {
  resetSurvivalSupplies();
  return supplyMenuBase();
};
const supplyStartBase = start;
start = function () {
  resetSurvivalSupplies();
  return supplyStartBase();
};
const supplyUpdateBase = update;
update = function (dt) {
  const r = supplyUpdateBase(dt);
  tickSupplyWheel();
  if (netActive || !player || !survivalSupplies.length || !['play', 'chat'].includes(state)) return r;
  survivalSupplies = survivalSupplies.filter((q) => {
    if (!supplyAlive(q, get)) return false;
    if (supplyNearby(q, player)) {
      player.blocks = blocksLeft;
      const primary = getLocalMagazineCapacity(0),
        side = sideAmmo(ownedEquipmentState.side),
        limits = {
          hp: player.maxHp || classDef.hp,
          armor: protectionArmor(player, classDef.armor),
          reserve: [primary * 4, side.reserve],
          blocks: getClassEquipmentKit(equipped).blocks
        };
      const amount = survivalSupplyCollect(q, player, limits, reserve, get);
      blocksLeft = player.blocks;
      if (amount > 0) supplyNotice(q.kind);
    }
    for (const bot of bots)
      if (q.stock > 0 && supplyNearby(q, bot)) {
        const g = combatStats(bot.role || 'kx12', classes),
          side = sideAmmo(bot.side110 || 'px05'),
          stock = [bot.spare, bot.sideReserve186];
        bot.blocks = Number.isFinite(bot.buildLeft) ? bot.buildLeft : getClassEquipmentKit(bot.role).blocks;
        survivalSupplyCollect(
          q,
          bot,
          {
            hp: bot.maxHp || g.hp,
            armor: g.armor,
            blocks: getClassEquipmentKit(bot.role).blocks,
            reserve: [g.cap * 3, side.reserve]
          },
          stock,
          get
        );
        bot.spare = stock[0];
        bot.sideReserve186 = stock[1];
        bot.buildLeft = bot.blocks;
      }
    if (q.stock <= 0) {
      const v = supplyCell(q);
      set(...v, 0);
      dirty = true;
      terrainBreakFx(...v, supplyBlockType);
      sound('break122', 0.8);
      return false;
    }
    return true;
  });
  return r;
};
function supplyNearby(q, p) {
  return (
    !p.dead &&
    !p.zombie &&
    !p.awaitingDeployment &&
    Math.abs(p.y - q.y) <= 1.15 &&
    Math.abs(p.x - q.x) <= 1.6 &&
    Math.abs(p.z - q.z) <= 1.6
  );
}
function receiveSurvivalSupplies(m) {
  if (m.type === 'joined') onlineSupply = m.supplyProtocol438 === 1;
  if (!onlineSupply || !Array.isArray(m.survivalSupplies) || m.ended) {
    survivalSupplies = [];
    return;
  }
  const seen = new Set();
  survivalSupplies = m.survivalSupplies.filter((q) => {
    if (
      !q ||
      !Number.isSafeInteger(q.id) ||
      !survivalSupplyKinds.includes(q.kind) ||
      seen.has(q.id) ||
      ![q.x, q.y, q.z, q.stock].every(Number.isFinite) ||
      q.stock <= 0 ||
      q.stock > supplyCapacity[q.kind] ||
      q.x < 0 ||
      q.x >= N ||
      q.z < 0 ||
      q.z >= N ||
      q.y < 1 ||
      q.y >= H - 1
    )
      return false;
    seen.add(q.id);
    return true;
  });
}
const supplyEventBase = netEvent;
netEvent = function (e) {
  if (e.type === 'survivalSupply') {
    if (e.target === myId) supplyNotice(e.kind);
    return;
  }
  return supplyEventBase(e);
};
// Спільне оформлення контейнерів у руці й портрета висадки. Світ використовує ті самі панелі.
function supplyIcon(kind) {
  return weaponIcon(() => blockEquipmentMesh(kind, 0), 'supply501:' + kind, 'SUPPLY', null, false, 0, true);
}

function blockEquipmentMesh() {
  throw Error('Supply models not initialized');
}
function selectedSupply() {
  return typeof supplyPick !== 'undefined' &&
    supplyPick &&
    slot === 3 &&
    supplyPick.owner === player &&
    supplyPick.life === player?.spawn
    ? supplyPick.id.slice(6)
    : null;
}
// Запікаємо авторську поверхню GLB і координати матеріалів один раз на тип постачання.
const supplyWorldMeshes = new Map();
function supplyWorldMesh(kind) {
  if (supplyWorldMeshes.has(kind)) return supplyWorldMeshes.get(kind);
  const data = startMaterialCapture([]);
  for (const part of blockEquipmentMesh(kind, 0)) {
    const color = part.previewMaterialOverride === -1 ? [part.c[0] + 2, part.c[1], part.c[2]] : part.c;
    emitMeshPrimitives(data, [part.x + part.w / 2, part.y + part.h / 2, part.z + part.d / 2],
      rigI, [part.w, part.h, part.d], color, part.shape);
  }
  const result = finishMaterialCapture(data);
  if (!result.vertices.length) throw Error('Missing supply GLB: ' + kind);
  supplyWorldMeshes.set(kind, result);
  return result;
}
function drawSurvivalSupplies(eye) {
  if (!player || !['play', 'chat', 'pause'].includes(state)) return;
  const data = dynamic.data;
  for (const q of survivalSupplies) {
    if (Math.hypot(q.x - eye[0], q.y - eye[1], q.z - eye[2]) > 75 || !supplyAlive(q, get)) continue;
    const x = Math.floor(q.x) + 0.5, y = Math.floor(q.y) + 0.5, z = Math.floor(q.z) + 0.5;
    const model = supplyWorldMesh(q.kind), v = model.vertices, start = data.length;
    for (let i = 0; i < v.length; i += 9)
      data.push(v[i] + x, v[i + 1] + y, v[i + 2] + z, v[i + 3], v[i + 4], v[i + 5], v[i + 6], v[i + 7], v[i + 8]);
    appendMaterialUV(data, start, model.uv);
  }
}
// Небесні маяки — напівпрозорі сітки світу, незалежні від LOD куба на 75 м.
const supplyBeamLayers = [
  { width: 0.68, alpha: 0.12 },
  { width: 0.34, alpha: 0.3 },
  { width: 0.15, alpha: 0.86 }
];
let supplyBeamMeshes = null;
function supplyBeamGeometry(q, eye, emit) {
  const x = Math.floor(q.x) + 0.5,
    z = Math.floor(q.z) + 0.5,
    y = Math.floor(q.y) + 1.006,
    top = Math.max(H + 200, y + 200);
  const dx = eye[0] - x,
    dz = eye[2] - z,
    distance = Math.hypot(dx, dz),
    rx = distance > 0.001 ? dz / distance : 1,
    rz = distance > 0.001 ? -dx / distance : 0;
  // Зберігаємо вузьке світне ядро видимим з протилежного боку карти.
  const scale = Math.max(1, Math.min(4, distance / 42)),
    color = survivalSupplyColors[q.kind]?.light;
  if (!color) return;
  for (let i = 0; i < supplyBeamLayers.length; i++) {
    const width = supplyBeamLayers[i].width * scale,
      normal = distance > .001?[dx / distance, 0, dz / distance]: [0, 0, 1],
      c = color,
      axes = [[rx, 0, rz], [0, 1, 0], normal], step = top - y;
    // Зберігаємо короткі ділянки, відсортовані за глибиною, для підготовки на CPU.
    for (let bottom = y;bottom < top;bottom += step) {
      const upper = Math.min(top, bottom + step);
      emit(i, [x, (bottom + upper)/2, z], [width, upper - bottom, 1], c, axes);
    }
  }
}
function drawSurvivalBeams(eye) {
  if (!player || !survivalSupplies.length || !['play', 'chat', 'pause'].includes(state)) return;
  const layers = (supplyBeamMeshes ||= supplyBeamLayers.map((l) =>
    Object.assign(mesh(), { transient: true, opacity: l.alpha })
  ));
  for (const m of layers) m.data.length = 0;
  for (const q of survivalSupplies) {
    const x = Math.floor(q.x),
      y = Math.floor(q.y),
      z = Math.floor(q.z);
    if (!supplyAlive(q, get)) continue;
    supplyBeamGeometry(q, eye, (i, center, size, c, axes) => {
      emitWorldProp(layers[i], center, size, c, "worldFXPanel95", axes);
    });
  }
  if (!layers.some((m) => m.data.length)) return;
  setGameFlat(1); // Самосвітіння без туману навіть за малої дальності огляду.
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
function paintSurvivalRadar(c, level, size, zoom = 1, heading = 0) {
  for (const q of survivalSupplies) {
    const floor = radarFloor(q), col = survivalSupplyColors[q.kind].hex;
    c.save();
    c.translate(q.x * size / N, q.z * size / N);
    c.scale(1 / zoom, 1 / zoom);
    c.rotate(heading);
    c.fillStyle = '#172128';
    c.fillRect(-5, -5, 10, 10);
    c.strokeStyle = col;
    c.lineWidth = 1.4;
    c.strokeRect(-5, -5, 10, 10);
    c.fillStyle = col;
    if (q.kind === 'health') {
      c.fillRect(-1, -3, 2, 6);
      c.fillRect(-3, -1, 6, 2);
    } else if (q.kind === 'armor') {
      c.beginPath();
      c.moveTo(-2.5, -2.5);
      c.lineTo(2.5, -2.5);
      c.lineTo(2.5, 1);
      c.lineTo(0, 3);
      c.lineTo(-2.5, 1);
      c.closePath();
      c.fill();
    } else for (let i = -2; i <= 2; i += 2) c.fillRect(i - 0.5, -2, 1, 4);
    if (floor !== level) {
      c.fillStyle = '#172128';
      c.fillRect(5, -6, 9, 10);
      c.strokeStyle = col;
      c.lineWidth = 1.5;
      const d = floor > level ? -1 : 1;
      c.beginPath();
      c.moveTo(6, -1 - d * 2);
      c.lineTo(9, -1 + d * 2);
      c.lineTo(12, -1 - d * 2);
      c.stroke();
    }
    c.restore();
  }
}

// Три постійні підписи з урахуванням глибини; та сама матриця камери, що й у сцени.
const survivalSupplyLabelLayer = document.createElement('div');
survivalSupplyLabelLayer.id = 'survivalSupplyLabelLayer';
survivalSupplyLabelLayer.hidden = true;
document.body.append(survivalSupplyLabelLayer);
const survivalSupplyGlowNodes = Object.create(null),
  survivalSupplyLabelNodes = Object.create(null);
function supplyLabelNode(map, q, tag) {
  let node = map[q.id];
  if (!node) {
    node = document.createElement(tag);
    node.className = 'survivalSupplyMarker';
    node.dataset.kind = q.kind;
    survivalSupplyLabelLayer.append(node);
    map[q.id] = node;
  } else if (node.dataset.kind !== q.kind) node.dataset.kind = q.kind;
  return node;
}
function cleanupSupplyLabels() {
  const ids = new Set(survivalSupplies.map((q) => String(q.id)));
  for (const map of [survivalSupplyGlowNodes, survivalSupplyLabelNodes])
    for (const id of Object.keys(map))
      if (!ids.has(id)) {
        map[id].remove();
        delete map[id];
      }
}
function supplyStockText(n) {
  return String(Math.max(0, Math.ceil(n * 10 - 1e-7) / 10));
}
function paintSurvivalSupplyLabels(eye, yaw, pitch, zoom, roll) {
  const layer = survivalSupplyLabelLayer;
  cleanupSupplyLabels();
  if (!player || !survivalSupplies.length || !['play', 'chat', 'pause'].includes(state)) {
    layer.hidden = true;
    return;
  }
  if (layer.hidden) layer.hidden = false;
  const visible = new Set();
  const vp = battleCamera(...eye, yaw, pitch, zoom, roll);
  for (const q of survivalSupplies) {
    const x = Math.floor(q.x),
      z = Math.floor(q.z),
      y = q.y,
      pos = [q.x, y + 1.18, q.z],
      v = pos.map((a, i) => a - eye[i]),
      d = Math.hypot(...v);
    if (d < 0.1 || d > 75 || !supplyAlive(q, get)) continue;
    const center = [q.x, y + 0.52, q.z],
      ray = center.map((a, i) => a - eye[i]),
      dist = Math.hypot(...ray);
    const glowPoint = projectEquipmentPreviews(vp, center, 100, 100);
    if (
      glowPoint &&
      glowPoint[0] > -10 &&
      glowPoint[0] < 110 &&
      glowPoint[1] > -10 &&
      glowPoint[1] < 110 &&
      dist > 0.1 &&
      (() => {
        const hit = voxelRay(get, ...eye, ...ray.map((a) => a / dist), dist);
        return hit.a === x && hit.b === y && hit.c === z;
      })()
    ) {
      const p = glowPoint;
      if (p && p[0] > -10 && p[0] < 110 && p[1] > -10 && p[1] < 110) {
        const glow = supplyLabelNode(survivalSupplyGlowNodes, q, 'i');
        visible.add(glow);
        if (glow.hidden) glow.hidden = false;
        glow.style.left = p[0] + '%';
        glow.style.top = p[1] + '%';
        const top = projectEquipmentPreviews(vp, [q.x, y + 1, q.z], 100, 100),
          bottom = projectEquipmentPreviews(vp, [q.x, y, q.z], 100, 100);
        const size = top && bottom ? Math.abs(bottom[1] - top[1]) * 1.35 : 95 / Math.max(1.5, dist);
        glow.style.width = Math.min(28, Math.max(2, size)) * gameViewport.height / 100 + 'px';
        glow.classList.toggle('depleted', q.stock <= 0);
      }
    }

    const p = projectEquipmentPreviews(vp, pos, 100, 100);
    if (!p || p[0] < 1 || p[0] > 99 || p[1] < 1 || p[1] > 99) continue;
    const labelHit = voxelRay(get, ...eye, ...v.map((a) => a / d), d);
    if (labelHit.t < d - 0.08 && (labelHit.a !== x || labelHit.b !== y || labelHit.c !== z)) continue;
    const node = supplyLabelNode(survivalSupplyLabelNodes, q, 'span');
    visible.add(node);
    if (node.hidden) node.hidden = false;
    node.style.left = p[0] + '%';
    node.style.top = p[1] + '%';
    node.style.fontSize = Math.round(Math.max(15, Math.min(28, 26 - d * 0.25))) + 'px';
    const label = survivalSupplyColors[q.kind].label[gameLanguage === 'uk' ? 1 : 0];
    if (node.dataset.resource !== label) node.dataset.resource = label;
    const value = supplyStockText(q.stock);
    if (node.textContent !== value) node.textContent = value;
  }
  for (const map of [survivalSupplyLabelNodes, survivalSupplyGlowNodes])
    for (const node of Object.values(map)) if (!visible.has(node) && !node.hidden) node.hidden = true;
}
const survivalLabelsWorld = drawWorld;
drawWorld = function (eye, yaw, pitch, zoom, roll = 0) {
  const r = survivalLabelsWorld(eye, yaw, pitch, zoom, roll);
  paintSurvivalSupplyLabels(eye, yaw, pitch, zoom, roll);
  return r;
};

// Утримуємо B для вибору наявного блока постачання, відпускаємо й ставимо ЛКМ.
let onlineSupply = false,
  localSupplySerial = 0,
  supplyMenu = null,
  supplyPick = null,
  supplyHeld = null;
const supplyMouse = new Set();
function supplyEligible() {
  return sprayEligible();
}
function supplyError(reason) {
  const m = {
    out_of_stock: ["NO BLOCKS LEFT", "БЛОКИ ЗАКІНЧИЛИСЯ"],
    placement: ["AIM AT A FREE ADJACENT CELL", "НАВЕДІТЬ ПРИЦІЛ НА ВІЛЬНУ ГРАНЬ"],
    placement_changed: ["PLACEMENT CHANGED", "МІСЦЕ ВСТАНОВЛЕННЯ ЗМІНИЛОСЯ"],
    busy: ["WAIT AND TRY AGAIN", "ЗАЧЕКАЙТЕ ТА СПРОБУЙТЕ ЩЕ РАЗ"],
    match_changed: ["MATCH CHANGED", "МАТЧ ЗМІНИВСЯ"],
    unavailable: ["SUPPLY BLOCKS UNAVAILABLE", "БЛОКИ ПОСТАЧАННЯ НЕДОСТУПНІ"]
  };
  notice(
    collectionText(
      ...(m[reason] || ["COULD NOT PLACE SUPPLY BLOCK", "НЕ ВДАЛОСЯ ВСТАНОВИТИ БЛОК ПОСТАЧАННЯ"])
    ),
    2
  );
}
function availableSupplies() {
  return collectionSelection().blocks.map((id) =>
    id && shopEconomy.quantity(id) > 0 && shopEconomy.available(id, 'all') ? id : null
  );
}
function supplyAllowed() {
  return netActive
    ? onlineSupply &&
        onlineCollection &&
        window.accountService?.signedIn &&
        shopEconomy.collectionEnabled405
    : !window.accountService?.signedIn || shopEconomy.collectionEnabled405;
}
function supplyWheelStock(ids) {
  return ids.map((id) => (id ? id + ':' + shopEconomy.quantity(id) : '')).join('|');
}
function closeSupplyMenu() {
  if (supplyHeld) clearTimeout(supplyHeld.timer);
  supplyHeld = null;
  if (supplyMenu) supplyMenu.hidden = true;
  if (supplyPick && netActive && player && typeof send === 'function')
    send({ type: 'supplyVisual501', kind: '', life: player.spawn });
  supplyPick = null;
}
function supplyMenuPaint(ids = availableSupplies()) {
  const h = supplyHeld;
  if (!h || !ids.some(Boolean)) {
    closeSupplyMenu();
    return;
  }
  h.ids = ids;
  h.stock = supplyWheelStock(ids);
  if (!supplyMenu) {
    supplyMenu = document.createElement('div');
    supplyMenu.className = 'radialSelectionWheel';
    document.body.append(supplyMenu);
  }
  supplyMenu.hidden = false;
  const key = typeof keyboardBindings !== 'undefined' ? keyboardBindings.KeyB || 'KeyB' : 'KeyB';
  paintBattleWheel(supplyMenu, ids, h.choice, String(key).replace(/^Key|^Digit/, ''), (item) =>
    supplyIcon(item.key)
  );
}
function supplyPickValid() {
  const p = supplyPick;
  return (
    p &&
    supplyEligible() &&
    supplyAllowed() &&
    p.owner === player &&
    p.life === player.spawn &&
    p.world === blocks &&
    p.weaponSlot === slot &&
    shopEconomy.available(p.id, 'all') &&
    shopEconomy.quantity(p.id) > 0
  );
}
function tickSupplyWheel() {
  if (!supplyHeld && !supplyPick) return;
  if (!supplyEligible() || !supplyAllowed()) {
    closeSupplyMenu();
    return;
  }
  if (supplyPick && !supplyPickValid()) {
    closeSupplyMenu();
    return;
  }
  if (supplyHeld?.open) {
    const ids = availableSupplies();
    if (!ids.some(Boolean)) {
      closeSupplyMenu();
      return;
    }
    if (supplyHeld.stock !== supplyWheelStock(ids)) {
      Object.assign(supplyHeld, { x: 0, y: 0, choice: -1 });
      supplyMenuPaint(ids);
    }
  }
}
document.addEventListener(
  'keydown',
  (e) => {
    if (!supplyEligible() || window.isControlCaptureActive) return;
    if (e.code === (keyboardBindings.KeyB || 'KeyB')) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat || supplyHeld) return;
      closeSupplyMenu();
      closeSprayWheel();
      closeSprayPlacement();
      if (!availableSupplies().some(Boolean)) {
        notice(
          supplyCatalog.some((i) => shopEconomy.quantity(i.id) > 0)
            ? collectionText(
                "ASSIGN OWNED BLOCKS TO THE WHEEL IN INVENTORY",
                "ПРИЗНАЧТЕ ПРИДБАНІ БЛОКИ НА КОЛЕСО В ІНВЕНТАРІ"
              )
            : collectionText("NO SUPPLY BLOCKS LEFT", "БЛОКИ ПОСТАЧАННЯ ЗАКІНЧИЛИСЯ"),
          2
        );
        return;
      }
      if (!supplyAllowed()) {
        supplyError('unavailable');
        return;
      }
      if (collectionBusy) {
        supplyError('busy');
        return;
      }
      mouse = [false, false];
      if (typeof mouseSmoothingState !== 'undefined') mouseSmoothingState = [0, 0, -Infinity];
      const h = (supplyHeld = { x: 0, y: 0, choice: -1, open: false, ids: [] });
      h.timer = setTimeout(() => {
        if (supplyHeld !== h) return;
        if (!supplyEligible() || !supplyAllowed()) {
          closeSupplyMenu();
          return;
        }
        h.open = true;
        supplyMenuPaint();
      }, 180);
      return;
    }
    if (!supplyHeld && !supplyPick) return;
    if (e.code === 'Escape') {
      closeSupplyMenu();
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    if (!supplyHeld) {
      if (e.code === (keyboardBindings.Digit1 || 'Digit1')) closeSupplyMenu();
      return;
    }
    const n = /^Digit([1-5])$/.exec(e.code);
    if (!n) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!supplyHeld.open) return;
    const choice = Number(n[1]) - 1;
    supplyHeld.choice = supplyHeld.ids[choice] ? choice : -1;
    supplyMenuPaint(supplyHeld.ids);
  },
  true
);
document.addEventListener(
  'keyup',
  (e) => {
    if (e.code !== (keyboardBindings.KeyB || 'KeyB') || !supplyHeld) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const h = supplyHeld,
      id = h.ids[h.choice];
    closeSupplyMenu();
    if (
      !h.open ||
      !id ||
      !supplyEligible() ||
      !supplyAllowed() ||
      !shopEconomy.available(id, 'all') ||
      !shopEconomy.quantity(id)
    )
      return;
    mouse = [false, false];
    equip(3, true);
    if (slot !== 3) return;
    supplyPick = { id, owner: player, life: player.spawn, world: blocks, weaponSlot: 3 };
    if (netActive) send({ type: 'supplyVisual501', kind: id.slice(6), life: player.spawn });
    prepareSprayTicket(id);
    const item = shopEconomy.catalog.get(id);
    notice(
      collectionText(item.en, item.uk) +
        ' — ' +
        collectionText("LMB — PLACE / RMB — CANCEL", "ЛКМ — ВСТАНОВИТИ / ПКМ — СКАСУВАТИ"),
      3
    );
  },
  true
);
document.addEventListener(
  'mousemove',
  (e) => {
    if (!supplyHeld) return;
    if (!supplyEligible()) {
      closeSupplyMenu();
      return;
    }
    e.stopImmediatePropagation();
    if (!supplyHeld.open) return;
    const h = supplyHeld;
    h.x = Math.max(-100, Math.min(100, h.x + e.movementX));
    h.y = Math.max(-100, Math.min(100, h.y + e.movementY));
    const raw = spraySelectDirection(h.x, h.y),
      choice = h.ids[raw] ? raw : -1;
    if (h.choice !== choice) {
      h.choice = choice;
      supplyMenuPaint(h.ids);
    }
  },
  true
);
function supplyTarget() {
  const o = [player.x, player.y + eyeHeight(player), player.z],
    r = voxelRay(get, ...o, ...dir(player.yaw, player.pitch), BUILD_REACH);
  if (r.a === undefined || !r.last) return null;
  const v = [r.a, r.b, r.c],
    n = r.last.map((a, i) => a - v[i]),
    t = { x: v[0], y: v[1], z: v[2], n, type: get(...v) };
  return supplyPlacement(player, t, [player, ...bots], get, N, H) ? t : null;
}
function handleSupplyMouse(e) {
  if (e.type === 'mouseup' && supplyMouse.delete(e.button)) {
    e.preventDefault();
    e.stopImmediatePropagation();
    return true;
  }
  if (e.type !== 'mousedown') return false;
  if (!supplyHeld && !supplyPick) return false;
  if (!supplyEligible()) {
    closeSupplyMenu();
    return false;
  }
  e.preventDefault();
  e.stopImmediatePropagation();
  if (supplyMouse.has(e.button)) return true;
  supplyMouse.add(e.button);
  if (e.button === mouseButtonBindings.aim) {
    closeSupplyMenu();
    return true;
  }
  if (supplyHeld || e.button !== mouseButtonBindings.fire || collectionBusy)
    return true;
  if (!supplyPickValid()) {
    // Сигнал лише на спробу ЛКМ із поточним порожнім блоком постачання.
    if (supplyAllowed() && selectedSupply() && supplyPick.world === blocks &&
        shopEconomy.quantity(supplyPick.id) <= 0)
      sound('blockDepleted', .8);
    closeSupplyMenu();
    return true;
  }
  const t = supplyTarget();
  if (!t) {
    supplyError('placement');
    return true;
  }
  const id = supplyPick.id;
  void placeSupply(id, t);
  return true;
}
async function placeSupply(id, target) {
  if (!supplyEligible() || collectionBusy || !shopEconomy.quantity(id)) {
    supplyError('busy');
    return false;
  }
  if (netActive) {
    if (!onlineSupply || !window.accountService?.signedIn || !shopEconomy.collectionEnabled405) {
      supplyError('unavailable');
      return false;
    }
    return collectionOnlineAction(id, target);
  }
  return false;
}

window.addEventListener('blur', () => {
  closeSupplyMenu();
  supplyMouse.clear();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    closeSupplyMenu();
    supplyMouse.clear();
  }
});
document.addEventListener('pointerlockchange', () => {
  if (!supplyEligible()) {
    closeSupplyMenu();
    supplyMouse.clear();
  }
});
