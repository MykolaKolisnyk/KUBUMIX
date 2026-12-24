// Обробляє спреї в бою: вибір, нанесення на поверхню та їх відображення.

'use strict';
// Графіті існують тільки в межах поточного матчу; збережені карти не змінюються.
const collectionSprays = new Map();
let collectionSprayReadyAt = 0,
  sprayCooldownShown = 0;
// Єдиний інтервал між успішними нанесеннями; абсолютний час не залежить від FPS.
const sprayInterval = 15000;
const sprayCooldownRemaining = () =>
  Math.max(0, Math.ceil((collectionSprayReadyAt - performance.now()) / 1000));
function startSprayCooldown() {
  collectionSprayReadyAt = performance.now() + sprayInterval;
  updateSprayCooldownHud();
}
// Перемальовуємо рядок лише при зміні секунди і видаляємо його після нуля.
function updateSprayCooldownHud() {
  const seconds = sprayCooldownRemaining();
  if (!seconds) {
    if (sprayCooldownShown && sprayStatusNotice) sprayStatusNotice.hidden = true;
    sprayCooldownShown = 0;
    return;
  }
  if (seconds === sprayCooldownShown && sprayStatusNotice && !sprayStatusNotice.hidden) return;
  sprayCooldownShown = seconds;
  sprayFeedback(
    collectionText("NEXT SPRAY IN ", "НАСТУПНИЙ СПРЕЙ ЧЕРЕЗ ") + seconds + collectionText("S", "С"),
    true,
    true
  );
}
function resetCollectionMatch() {
  preparedSpray = null;
  collectionSprays.clear();
  closeSprayWheel();
  closeSprayPlacement();
  if (sprayStatusNotice) sprayStatusNotice.hidden = true;
  sprayCooldownShown = 0;
}
function removeCollectionSprays(x, y, z) {
  for (const [k, s] of collectionSprays)
    if (s.x === x && s.y === y && s.z === z) collectionSprays.delete(k);
}
let preparedSpray = null;
function prepareSprayTicket(item) {
  if (!netActive || !window.accountService?.signedIn || !shopEconomy.collectionEnabled405) return null;
  const online = !!netActive,
    p = player,
    world = blocks,
    life = p?.spawn,
    round = online ? onlineCollectionRound : null;
  const prev = preparedSpray;
  if (
    prev &&
    !prev.failed &&
    prev.item === item &&
    prev.online === online &&
    prev.p === p &&
    prev.life === life &&
    prev.world === world &&
    prev.round === round &&
    performance.now() < prev.until
  )
    return prev;
  const request = crypto.randomUUID(),
    peer = String(myId);
  const ticket = { item, online, p, life, world, round, request, peer, until: performance.now() + 32000 };
  preparedSpray = ticket;
  // Для офіційного резерву UUID лише ідентифікує дію, а не квиток у БД.
  if (online && shopEconomy.hasReservedCollectionStock()) {
    ticket.ready = Promise.resolve({ ticket: request });
    return ticket;
  }
  ticket.ready = (async () => {
    try {
      const r = await window.accountService.collection({ action: 'issue', peer, request, item });
      if (r?.ticket) return { ticket: r.ticket };
      ticket.failed = true;
      return { error: r?.error || 'unavailable' };
    } catch (e) {
      ticket.failed = true;
      return { error: e?.details?.error || e?.message || 'unavailable' };
    }
  })();
  return ticket;
}
function takeSprayTicket(item) {
  const ready = prepareSprayTicket(item);
  if (preparedSpray === ready) preparedSpray = null;
  return ready;
}
function sprayFaceStillOpen(t) {
  return !!t && get(t.x, t.y, t.z) === t.type && !get(t.x + t.n[0], t.y + t.n[1], t.z + t.n[2]);
}
function sprayFailure(reason) {
  if (reason === 'cooldown') {
    startSprayCooldown();
    return;
  }
  const messages = {
    out_of_stock: ["NO SPRAYS LEFT", "СПРЕЇ ЗАКІНЧИЛИСЯ"],
    placement: ["AIM AT A NEARBY SURFACE", "НАВЕДІТЬ ПРИЦІЛ НА ПОВЕРХНЮ ПОРУЧ"],
    placement_changed: ["THE SELECTED SURFACE CHANGED", "ВИБРАНА ПОВЕРХНЯ ЗМІНИЛАСЯ"],
    match_changed: ["MATCH CHANGED", "МАТЧ ЗМІНИВСЯ"],
    rate_limit: ["TRY AGAIN SHORTLY", "СПРОБУЙТЕ ТРОХИ ПІЗНІШЕ"],
    busy: ["WAIT AND TRY AGAIN", "ЗАЧЕКАЙТЕ ТА СПРОБУЙТЕ ЩЕ РАЗ"],
    unauthorized: ["SIGN IN AGAIN", "УВІЙДІТЬ В АКАУНТ ПОВТОРНО"],
    invalid_ticket: ["SPRAY REQUEST EXPIRED, TRY AGAIN", "ЗАПИТ СПРЕЮ ПРОСТРОЧЕНО, СПРОБУЙТЕ ЩЕ РАЗ"]
  };
  sprayFeedback(
    collectionText(
      ...(messages[reason] || [
        "COULD NOT CONFIRM SPRAY, TRY AGAIN",
        "НЕ ВДАЛОСЯ ПІДТВЕРДИТИ НАНЕСЕННЯ СПРЕЮ, СПРОБУЙТЕ ЩЕ РАЗ"
      ])
    )
  );
}
function tickCollection() {
  updateSprayCooldownHud();
  if (sprayHeld && (!sprayEligible() || !usableSpraySlots().some(Boolean))) closeSprayWheel();
  if (sprayHeld?.open) {
    const seconds = sprayCooldownRemaining(),
      locked = seconds > 0,
      stock = sprayWheelStock();
    if (sprayHeld.stock !== stock || sprayHeld.locked !== locked) {
      sprayHeld.x = sprayHeld.y = 0;
      sprayHeld.choice = -1;
      paintSprayWheel();
    } else if (locked) {
      const center = sprayWheelElement?.querySelector('.radialWheelCenter'),
        text = seconds + collectionText("S", "С");
      if (center && center.textContent !== text) center.textContent = text;
    }
  }
  if (sprayPlacement && !sprayPlacementValid()) closeSprayPlacement();
}
// Нативні текстури міток належать конкретному пристрою, а не збереженню гри.
const nativeSprayTextures = new WeakMap();
function nativeSprayCache(owner) {
  let cache=nativeSprayTextures.get(owner);
  if(!cache){cache=new Map();nativeSprayTextures.set(owner,cache);}
  return cache;
}
function prepareNativeSpray(i,owner=nativeGameFrame) {
  prepareNativeDecal(i.id,sprayAsset(i),owner);
}
function prepareNativeDecal(id,url,owner=nativeGameFrame) {
  const cache=nativeSprayCache(owner);
  if(cache.has(id))return;
  cache.set(id,null);
  const img=new Image();
  img.onload=()=>{
    if(nativeGameFrame!==owner||owner.renderer.destroyed)return;
    try {
      const c=document.createElement('canvas');c.width=c.height=512;
      const ctx=c.getContext('2d');ctx.drawImage(img,0,0,512,512);
      const data=ctx.getImageData(0,0,512,512).data;
      cache.set(id,owner.renderer.environment.uploadDecal(512,512,new Uint8Array(data.buffer,data.byteOffset,data.byteLength)));
    }catch(e){cache.delete(id);console.warn('Spray texture unavailable',e);}
  };
  img.onerror=()=>cache.delete(id);
  img.src=url;
}
// Авторські графіті карти не витрачають інвентар. Декаль поділена
// по комірках: зникла цеглина не залишає у повітрі частину напису.
function appendMapGraffiti(data, spec, sample) {
  const {x,y,z,width,height,material}=spec;
  for(let row=0;row<height;row++)for(let col=0;col<width;col++){
    const bx=x+col,by=y+row;
    if(sample(bx,by,z)!==material||sample(bx,by,z+1))continue;
    for(const [p,uv] of sprayDecalVertices)
      data.push(bx+.5+p[0],by+.5+p[1],z+1.004+p[2],
        (col+uv[0])/width,(height-1-row+uv[1])/height);
  }
}
function drawMapGraffiti(eye,owner,cache) {
  const metadata=mapMetadataCache.get(mapFileNames[mapIndex]);
  for (const spec of metadata?.mapGraffiti||[]) {
    if(eye[2]<=spec.z+1||Math.hypot(eye[0]-spec.x-spec.width*.5,eye[1]-spec.y-spec.height*.5,eye[2]-spec.z)>getRenderViewDistance()+4)continue;
    const id='map-graffiti:'+mapIndex+':'+spec.id;
    if(!cache.has(id))prepareNativeDecal(id,spec.texture,owner);
    const texture=cache.get(id);if(!texture)continue;
    const data=[];appendMapGraffiti(data,spec,get);
    if(data.length)owner.decal(new Float32Array(data),texture,1);
  }
}
function drawNativeSprays(eye) {
  const owner=nativeGameFrame,cache=nativeSprayCache(owner),batches=new Map();
  drawMapGraffiti(eye,owner,cache);
  function texture(id) {
    if(!cache.has(id)){const item=shopEconomy.catalog.get(id);if(item)prepareNativeSpray(item,owner);}
    return cache.get(id);
  }
  for(const {s} of visibleCollectionSprays(eye)){
    const t=texture(s.id);if(!t)continue;
    if(!batches.has(t))batches.set(t,[]);
    appendSprayQuad(batches.get(t),s);
  }
  for(const [t,data] of batches)owner.decal(new Float32Array(data),t,1);
  const preview=sprayPreview(),t=preview&&texture(preview.id);
  if(t){const data=[];appendSprayQuad(data,preview);owner.decal(new Float32Array(data),t,.58);}
}
function prepareCollectionSpray(i){if(nativeGameFrame)prepareNativeSpray(i);}
function sprayTarget(yaw = player.yaw, pitch = player.pitch) {
  return sprayTargetFromRay(get, [player.x, player.y + eyeHeight(player), player.z], dir(yaw, pitch));
}
// Спрей можна наносити на будь-яку видиму грань, включно з підлогою та стелею.
function applyCollectionSpray(id, target) {
  if (!sprayEligible() || collectionBusy) return false;
  if (sprayCooldownRemaining() > 0) {
    updateSprayCooldownHud();
    return false;
  }
  const i = shopEconomy.catalog.get(id);
  if (!i || !shopEconomy.available(id, 'all')) {
    sprayFeedback(
      collectionText("EMPTY SLOT OR NO SPRAYS LEFT", "СЛОТ ПОРОЖНІЙ АБО СПРЕЇ ЗАКІНЧИЛИСЯ")
    );
    return false;
  }
  if (!target) {
    sprayFeedback(collectionText("AIM AT A NEARBY SURFACE", "НАВЕДІТЬ ПРИЦІЛ НА ПОВЕРХНЮ ПОРУЧ"));
    return false;
  }
  // Передаємо саме координати вибраної грані, не новий промінь після асинхронної покупки.
  if (!sprayTargetVisible(get, [player.x, player.y + eyeHeight(player), player.z], target)) return false;
  const { x, y, z, n, type, key } = target;
  if (netActive) {
    if (!window.accountService?.signedIn) {
      sprayFeedback(
        collectionText("SIGN IN TO USE SPRAYS ONLINE", "УВІЙДІТЬ В АКАУНТ, ЩОБ НАНОСИТИ СПРЕЇ ОНЛАЙН")
      );
      return false;
    }
    if (!onlineCollection) {
      sprayFeedback(
        collectionText(
          "THIS SERVER USES AN OLDER SPRAY PROTOCOL",
          "ЦЕЙ СЕРВЕР ВИКОРИСТОВУЄ ЗАСТАРІЛИЙ ПРОТОКОЛ СПРЕЇВ"
        )
      );
      return false;
    }
    if (!shopEconomy.collectionEnabled405) {
      sprayFeedback(
        collectionText("SPRAY INVENTORY IS NOT AVAILABLE YET", "ІНВЕНТАР СПРЕЇВ ПОКИ НЕДОСТУПНИЙ")
      );
      return false;
    }
    void collectionOnlineAction(id, target);
    return true;
  }
  return false;
}
// Спільне відсікання: графіті існує лише на цілому блоці та видно лише з лицьового боку.
function* visibleCollectionSprays(eye) {
  for (const [key, s] of collectionSprays) {
    if (get(s.x, s.y, s.z) !== s.type) {
      collectionSprays.delete(key);
      continue;
    }
    if (Math.hypot(s.x + 0.5 - eye[0], s.y + 0.5 - eye[1], s.z + 0.5 - eye[2]) > 32) continue;
    const n = s.n,
      v = [s.x, s.y, s.z],
      axis = n.findIndex(Boolean);
    if (n[axis] * (eye[axis] - v[axis] - 0.5) <= 0) continue;
    yield { s };
  }
  // Нанесені графіті на рухомій конструкції мають той самий вертикальний зсув, що і її блоки.
  const groups = netActive ? [...remoteFalls.values()] : localStructure.groups;
  for (const g of groups)
    for (const original of g.sprays || []) {
      const item = shopEconomy.catalog.get(original.id);
      if (item) prepareCollectionSpray(item);
      const s = { ...original, y: original.y - g.drop },
        n = s.n,
        v = [s.x, s.y, s.z],
        axis = n.findIndex(Boolean);
      if (
        Math.hypot(s.x + 0.5 - eye[0], s.y + 0.5 - eye[1], s.z + 0.5 - eye[2]) <= 32 &&
        n[axis] * (eye[axis] - v[axis] - 0.5) > 0
      )
        yield { s };
    }
}
// Єдина UV-площина для прев’ю та нанесеного графіті; обидва мають однаковий розмір.
function appendSprayQuad(data, s) {
  const n = s.n,
    origin = [s.x, s.y, s.z],
    { axis, u, v, flip } = sprayAxes(n);
  // Вершини та UV завантажуються з моделі; поверхня лише повертається до блока.
  for (const [p, uv] of sprayDecalVertices) {
    const pos = origin.map(x => x + 0.5);
    pos[axis] += n[axis] * 0.504 + p[2] * n[axis];
    pos[u] += 0.8 * (flip ? -p[0] : p[0]);
    pos[v] += 0.8 * p[1];
    data.push(...pos, ...uv);
  }
}
// Прев’ю використовує поточний приціл, але не додається до колекції нанесених графіті.
function sprayPreview() {
  const pending = collectionBusy;
  if (
    pending?.target &&
    pending.p === player &&
    pending.world === blocks &&
    pending.life === player.spawn &&
    !player.dead &&
    sprayFaceStillOpen(pending.target)
  )
    return { ...pending.target, id: pending.item };
  if (!sprayPlacementValid() || sprayHeld || collectionBusy) return null;
  const target = sprayTarget();
  return target ? { ...target, id: sprayPlacement.id } : null;
}
// У звичайній графіці малюємо два трикутники на спрей і окремий напівпрозорий кандидат.
function drawCollectionSprayTextures(eye){drawNativeSprays(eye);}
// Утримання відкриває напрямлений вибір без звільнення курсора.
let sprayHeld = null,
  sprayWheelElement = null,
  sprayStatusNotice = null,
  sprayStatusTimer = 0;
// Активний режим нанесення та фізичні кнопки, які не повинні дійти до зброї.
let sprayPlacement = null;
const sprayMouseConsumed = new Set();
function sprayFeedback(message, persistent = false, cooldown = false) {
  // Таймер має пріоритет над тимчасовими підказками доки не спливуть 15 секунд.
  if (!cooldown && sprayCooldownRemaining() > 0) {
    updateSprayCooldownHud();
    return;
  }
  if (!persistent && !cooldown) {
    // Прибираємо попередній статус нанесення, щоб він не залишився після помилки.
    clearTimeout(sprayStatusTimer);
    if (sprayStatusNotice) sprayStatusNotice.hidden = true;
    notice(message, 2);
    return;
  }
  // Постійний таймер спрею залишається біля індикатора здібності.
  if (!sprayStatusNotice) {
    sprayStatusNotice = document.createElement('div');
    sprayStatusNotice.className = 'sprayStatusNotice';
    sprayStatusNotice.setAttribute('role', 'status');
    // Таймер і підказки спрею входять до тієї самої колонки, що й інші повідомлення.
    $('battleNoticeStack').append(sprayStatusNotice);
  }
  // Оновлюємо повідомлення та його місце після кожної спроби використати спрей.
  sprayStatusNotice.textContent = message;
  sprayStatusNotice.hidden = false;
  clearTimeout(sprayStatusTimer);
  sprayStatusTimer = persistent ? 0 : setTimeout(() => (sprayStatusNotice.hidden = true), 2000);
}
function sprayEligible() {
  return (
    netActive &&
    state === 'play' &&
    !!player &&
    !player.dead &&
    !player.zombie &&
    !player.awaitingDeployment &&
    !window.isBattleSettingsOpen?.() &&
    !window.studioRangeSession &&
    document.pointerLockElement === canvas &&
    !document.hidden
  );
}
function usableSpraySlots() {
  return collectionSelection().sprays.map((id) =>
    id && shopEconomy.quantity(id) > 0 && shopEconomy.available(id, 'all') ? id : null
  );
}
function sprayWheelStock() {
  return usableSpraySlots()
    .map((id) => (id ? id + ':' + shopEconomy.quantity(id) : ''))
    .join('|');
}
function spraySelectDirection(x, y) {
  if (Math.hypot(x, y) < 15) return -1;
  return Math.abs(x) > Math.abs(y) ? (x > 0 ? 1 : 3) : y > 0 ? 2 : 0;
}
// Спільне кругове меню бою: однаковий рендер і стилі для графіті та постачання.
function paintBattleWheel(root, ids, choice, centerText, icon, radial = false) {
  root.dataset.active = String(choice);
  root.replaceChildren();
  const count = ids.length;
  if (radial) {
    const sector = 360 / count,
      stops = [];
    for (let n = 0; n < count; n++) {
      const start = n * sector,
        end = (n + 1) * sector;
      const color = n === choice ? 'var(--spray-sector-active)' : n % 2 ? '#203747e8' : '#142535e8';
      stops.push(color + ' ' + start + 'deg ' + (end - (count > 1 ? 0.35 : 0)) + 'deg');
      if (count > 1) stops.push('#63788b ' + (end - 0.35) + 'deg ' + end + 'deg');
    }
    root.style.setProperty(
      '--wheel-background',
      count === 1
        ? choice === 0
          ? 'var(--spray-sector-active)'
          : '#142535e8'
        : 'conic-gradient(from ' + -sector / 2 + 'deg,' + stops.join(',') + ')'
    );
  }
  for (const [n, id] of ids.entries()) {
    const item = shopEconomy.catalog.get(id),
      cell = document.createElement('div');
    cell.className = 'radialWheelChoice';
    cell.classList.toggle('active', n === choice);
    if (radial) {
      const a = (2 * Math.PI * n) / count,
        r = count === 5 ? 33 : 31;
      cell.style.setProperty('--wheel-x', 50 + Math.sin(a) * r + '%');
      cell.style.setProperty('--wheel-y', 50 - Math.cos(a) * r + '%');
    } else cell.dataset.slot = String(n);
    if (item) {
      const im = document.createElement('img');
      paintIcon(im, icon(item));
      im.alt = collectionText(item.en, item.uk);
      cell.append(im);
    } else {
      const plus = document.createElement('strong');
      plus.textContent = '+';
      cell.append(plus);
    }
    const label = document.createElement('span');
    label.textContent = item
      ? collectionText(item.en, item.uk) + ' (' + shopEconomy.quantity(item.id) + ')'
      : '—';
    cell.append(label);
    root.append(cell);
  }
  const center = document.createElement('div');
  center.className = 'radialWheelCenter';
  center.textContent = centerText;
  root.append(center);
}
function paintSprayWheel() {
  if (!sprayHeld) return;
  const h = sprayHeld,
    slots = usableSpraySlots();
  if (!slots.some(Boolean)) {
    closeSprayWheel();
    return;
  }
  h.stock = sprayWheelStock();
  if (h.choice >= 0 && !slots[h.choice]) h.choice = -1;
  if (!sprayWheelElement) {
    sprayWheelElement = document.createElement('div');
    sprayWheelElement.className = 'radialSelectionWheel';
    document.body.append(sprayWheelElement);
  }
  sprayWheelElement.hidden = false;
  const locked = sprayCooldownRemaining() > 0;
  h.locked = locked;
  if (locked) {
    h.choice = -1;
    h.x = h.y = 0;
  }
  sprayWheelElement.dataset.locked = String(locked);
  paintBattleWheel(
    sprayWheelElement,
    slots,
    h.choice,
    locked ? sprayCooldownRemaining() + collectionText("S", "С") : sprayKeyLabel(),
    sprayAsset
  );
}
function closeSprayWheel() {
  if (sprayHeld) clearTimeout(sprayHeld.timer);
  sprayHeld = null;
  if (sprayWheelElement) sprayWheelElement.hidden = true;
}
// Режим прив’язаний до поточного гравця, життя, світу і предмета в руках.
function sprayPlacementValid() {
  const p = sprayPlacement;
  return (
    !!p &&
    sprayEligible() &&
    p.owner === player &&
    p.life === player.spawn &&
    p.world === blocks &&
    p.weaponSlot === slot &&
    shopEconomy.available(p.id, 'all')
  );
}
function closeSprayPlacement() {
  if (!sprayPlacement) return;
  sprayPlacement = null;
  if (sprayStatusNotice) {
    clearTimeout(sprayStatusTimer);
    sprayStatusNotice.hidden = true;
  }
}
// Вибір лише готує спрей і текстуру; графіті не наноситься до натискання ЛКМ.
function beginSprayPlacement(choice) {
  const id = usableSpraySlots()[choice],
    i = shopEconomy.catalog.get(id);
  if (!i || !shopEconomy.available(id, 'all')) {
    sprayFeedback(
      collectionText("EMPTY SLOT OR NO SPRAYS LEFT", "СЛОТ ПОРОЖНІЙ АБО СПРЕЇ ЗАКІНЧИЛИСЯ")
    );
    return;
  }
  if (sprayCooldownRemaining() > 0) {
    updateSprayCooldownHud();
    return;
  }
  if (collectionBusy) return;
  if (
    netActive &&
    (!window.accountService?.signedIn || !onlineCollection || !shopEconomy.collectionEnabled405)
  ) {
    sprayFeedback(
      collectionText("SPRAYS UNAVAILABLE ON THIS SERVER", "НА ЦЬОМУ СЕРВЕРІ СПРЕЇ НЕДОСТУПНІ")
    );
    return;
  }
  if (!netActive && window.accountService?.signedIn && !shopEconomy.collectionEnabled405) {
    sprayFeedback(
      collectionText("SPRAYS UNAVAILABLE, TRY AGAIN SHORTLY", "СПРЕЇ НЕДОСТУПНІ, СПРОБУЙТЕ ТРОХИ ПІЗНІШЕ")
    );
    return;
  }
  // Скидаємо натиснуті кнопки, щоб вибір не спричинив постріл.
  mouse = [false, false];
  sprayPlacement = { id, owner: player, life: player.spawn, world: blocks, weaponSlot: slot };
  prepareCollectionSpray(i);
  prepareSprayTicket(id);
  sprayFeedback(
    collectionText("LMB — APPLY SPRAY / RMB — CANCEL", "ЛКМ — НАНЕСТИ СПРЕЙ / ПКМ — СКАСУВАТИ"),
    true
  );
}
function sprayKeyDown(e) {
  if (e.code !== sprayKeyCode() || !sprayEligible() || window.isControlCaptureActive) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  if (e.repeat || sprayHeld) return;
  if (typeof closeSupplyMenu === 'function') closeSupplyMenu();
  if (sprayCooldownRemaining() > 0) updateSprayCooldownHud();
  if (collectionBusy) {
    sprayFeedback(collectionText("APPLYING SPRAY", "НАНЕСЕННЯ СПРЕЮ"), true);
    return;
  }
  closeSprayPlacement();
  if (!usableSpraySlots().some(Boolean)) {
    const hasStock = shopCatalog.some((i) => i.kind === 'spray' && shopEconomy.quantity(i.id) > 0);
    sprayFeedback(
      hasStock
        ? collectionText("EQUIP SPRAYS IN INVENTORY", "ЕКІПІРУЙТЕ СПРЕЇ В ІНВЕНТАРІ")
        : collectionText("NO SPRAYS LEFT", "НЕМАЄ СПРЕЇВ")
    );
    return;
  }
  const h = (sprayHeld = { x: 0, y: 0, choice: -1, open: false });
  h.timer = setTimeout(() => {
    if (sprayHeld === h && sprayEligible()) {
      h.open = true;
      paintSprayWheel();
    }
  }, 180);
  mouse = [false, false];
  if (typeof mouseSmoothingState !== 'undefined') mouseSmoothingState = [0, 0, -Infinity];
}
function sprayKeyUp(e) {
  if (e.code !== sprayKeyCode() || !sprayHeld) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  const h = sprayHeld;
  closeSprayWheel();
  if (!sprayEligible()) return;
  // Без явного вибору напрямку колесо закривається, режим нанесення не запускається.
  if (!h.open || h.choice < 0 || h.locked || sprayCooldownRemaining() > 0) return;
  beginSprayPlacement(h.choice);
}
// Фізична ЛКМ наносить спрей незалежно від переназначення кнопок зброї.
function handleSprayMouse(e) {
  const raw = e.button;
  if (e.type === 'mouseup') {
    if (!sprayMouseConsumed.delete(raw)) return false;
    mousePressed.delete(raw);
    e.preventDefault();
    e.stopImmediatePropagation();
    return true;
  }
  if (e.type !== 'mousedown' || (!sprayHeld && !sprayPlacement)) return false;
  e.preventDefault();
  e.stopImmediatePropagation();
  sprayMouseConsumed.add(raw);
  if (sprayHeld) return true;
  if (!sprayPlacementValid()) {
    closeSprayPlacement();
    return true;
  }
  if (raw === 2) {
    closeSprayPlacement();
    return true;
  }
  if (raw === 0) {
    const target = sprayTarget(),
      id = sprayPlacement.id;
    if (!target) {
      sprayFeedback(
        collectionText(
          "AIM AT A NEARBY SURFACE / RMB — CANCEL",
          "НАВЕДІТЬ ПРИЦІЛ НА ПОВЕРХНЮ / ПКМ — СКАСУВАТИ"
        ),
        true
      );
      return true;
    }
    closeSprayPlacement();
    applyCollectionSpray(id, target);
  }
  return true;
}
function sprayMove(e) {
  if (!sprayHeld) return;
  if (!sprayEligible()) {
    closeSprayWheel();
    return;
  }
  e.stopImmediatePropagation();
  if (!sprayHeld.open) return;
  const h = sprayHeld;
  if (sprayCooldownRemaining() > 0 || h.locked) return;
  h.x = Math.max(-100, Math.min(100, h.x + e.movementX));
  h.y = Math.max(-100, Math.min(100, h.y + e.movementY));
  const direction = spraySelectDirection(h.x, h.y),
    choice = direction >= 0 && usableSpraySlots()[direction] ? direction : -1;
  if (h.choice !== choice) {
    h.choice = choice;
    paintSprayWheel();
  }
}
document.addEventListener('keydown', sprayKeyDown, true);
document.addEventListener('keyup', sprayKeyUp, true);
document.addEventListener('mousemove', sprayMove, true);
// Втрата фокусу, блокування миші чи Escape завершують режим без нанесення.
document.addEventListener('pointerlockchange', () => {
  if (!sprayEligible()) {
    closeSprayWheel();
    closeSprayPlacement();
    sprayMouseConsumed.clear();
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    closeSprayWheel();
    closeSprayPlacement();
    sprayMouseConsumed.clear();
  }
});
window.addEventListener('blur', () => {
  closeSprayWheel();
  closeSprayPlacement();
  sprayMouseConsumed.clear();
});
window.addEventListener(
  'keydown',
  (e) => {
    if (e.code === 'Escape' && (sprayHeld || sprayPlacement)) {
      closeSprayWheel();
      closeSprayPlacement();
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },
  true
);
