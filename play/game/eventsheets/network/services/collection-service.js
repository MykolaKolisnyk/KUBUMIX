// Мережевий обмін даними колекції та предметів профілю.

'use strict';
let onlineCollection = false,
  collectionBusy = null;
const collectionEndpoint = () =>
  String(window.ACCOUNT_SERVICE_URL || '').replace(/account$/, 'collection');
async function checkCollectionUsage(ticket, peer, item, request, attempt, op = 'use') {
  const payload = { action: 'check', op, ticket, peer, item, request, attempt };
  for (let i = 0; i < 2; i++)
    try {
      const r = await fetch(collectionEndpoint(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(6500)
      });
      const v = await r.json();
      if (r.status < 500) return v;
    } catch {}
  return { error: 'unavailable' };
}
let collectionSerial = 0;
async function collectionOnlineAction(item, target) {
  if (
    !['spray', 'block'].includes(shopEconomy.catalog.get(item)?.kind) ||
    !onlineCollection ||
    !netActive ||
    !window.accountService?.signedIn ||
    !shopEconomy.collectionEnabled405 ||
    !shopEconomy.available(item, 'all')
  )
    return false;
  if (collectionBusy) return true;
  const prepared = takeSprayTicket(item);
  if (!prepared) return false;
  const { p, round, life, request, world } = prepared;
  const leased = shopEconomy.hasReservedCollectionStock();
  const pending = (collectionBusy = { request, item, p, round, life, world, target, ticket: null, leased });
  if (item.startsWith('block:'))
    notice(collectionText("PLACING SUPPLY BLOCK", "ВСТАНОВЛЕННЯ БЛОКА ПОСТАЧАННЯ"), 1.5);
  else sprayFeedback(collectionText("APPLYING SPRAY", "НАНЕСЕННЯ СПРЕЮ"), true);
  try {
    const v = leased ? { ticket: request } : await prepared.ready;
    if (
      collectionBusy !== pending ||
      !netActive ||
      player !== p ||
      p.dead ||
      p.spawn !== life ||
      world !== blocks ||
      onlineCollectionRound !== round
    )
      throw Error('match_changed');
    if (!v.ticket) throw Error(v.error || 'unavailable');
    pending.ticket = v.ticket;
    // Якщо гравець змінив позицію і обрана грань уже недоступна, не відправляємо платну дію.
    if (
      !(item.startsWith('block:') ? supplyTargetVisible : sprayTargetVisible)(
        get,
        [p.x, p.y + eyeHeight(p), p.z],
        target
      )
    )
      throw Error('placement_changed');
    // Передаємо напрямок на момент кліку та точну грань для перевірки хостом.
    send({ ...inputPacket(false), fire: false, alt: false, tap: false });
    const packet = {
      type: 'collectionAction405',
      item,
      request,
      ticket: v.ticket,
      ...(leased ? { seq351: ++collectionSerial } : {}),
      round,
      life,
      target: { x: target.x, y: target.y, z: target.z, n: target.n, type: target.type }
    };
    pending.packet = packet;
    send(packet);
    pending.retry = setTimeout(() => {
      if (collectionBusy === pending && netActive) send(packet);
    }, leased ? 1300 : 6000);
    pending.timeout = setTimeout(() => {
      if (collectionBusy === pending) {
        collectionBusy = null;
        if (!leased) void shopEconomy.refresh(true);
        (item.startsWith('block:') ? supplyError : sprayFailure)('unavailable');
      }
    }, leased ? 4500 : 18000);
  } catch (error) {
    if (collectionBusy === pending) collectionBusy = null;
    if (!leased) void shopEconomy.refresh(true);
    (item.startsWith('block:') ? supplyError : sprayFailure)(error?.message);
  }
  return true;
}
function handleCollectionAcknowledgment(m) {
  const p = collectionBusy;
  if (!p || p.request !== m.request) return;
  clearTimeout(p.retry);
  clearTimeout(p.timeout);
  collectionBusy = null;
  if (!p.leased) void shopEconomy.refresh(true);
  if (p.item.startsWith('block:')) {
    if (m.ok) blockAt = performance.now();
    if (m.ok) notice(collectionText("SUPPLY BLOCK PLACED", "БЛОК ПОСТАЧАННЯ ВСТАНОВЛЕНО"), 1.6);
    else supplyError(m.reason);
  } else if (m.ok) startSprayCooldown();
  else sprayFailure(m.reason);
}
let onlineCollectionRound = 0;
function installCollectionOnline(m) {
  onlineCollection = m.collectionProtocol405 === 1;
  onlineCollectionRound = m.round;
  preparedSpray = null;
  if (collectionBusy) {
    clearTimeout(collectionBusy.retry);
    clearTimeout(collectionBusy.timeout);
    collectionBusy = null;
    void shopEconomy.refresh(true);
  }
  for (const decal of m.collectionSprays405 || []) receiveCollectionSpray(decal);
}
function receiveCollectionSpray(s) {
  const i = shopEconomy.catalog.get(s?.id);
  if (
    i?.kind !== 'spray' ||
    ![s.x, s.y, s.z].every(Number.isInteger) ||
    !sprayNormal(s.n) ||
    get(s.x, s.y, s.z) !== s.type
  )
    return;
  const key = [s.x, s.y, s.z].join(',') + ':' + s.n.join(',');
  storeSpray(collectionSprays, key, { id: s.id, x: s.x, y: s.y, z: s.z, n: s.n.slice(), type: s.type });
  prepareCollectionSpray(i);
}
