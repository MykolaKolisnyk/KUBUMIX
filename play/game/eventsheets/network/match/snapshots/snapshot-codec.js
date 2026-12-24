// Кодування і декодування знімків мережевого стану.

'use strict';

const snapshotCodec = (() => {
  const maxKeys = 96,
    maxRows = 256,
    validKey = (k) =>
      typeof k === 'string' && /^[A-Za-z][A-Za-z0-9]*$/.test(k) && !['constructor', 'prototype'].includes(k);
  const snapshotFieldSchema = Object.freeze([
      'id',
      'name',
      'cls',
      'team',
      'x',
      'y',
      'z',
      'yaw',
      'pitch',
      'hp',
      'armor',
      'maxHp',
      'dead',
      'spawn',
      'kills',
      'deaths',
      'builds',
      'slot',
      'outfit',
      'helmet',
      'helmetIssued',
      'vest',
      'helmetType',
      'vestType',
      'helmetCharges',
      'respawnWaitSeconds',
      'killerInfo',
      'deathImpact',
      'killer102',
      'crouchAmount',
      'vy',
      'awaitingDeployment',
      'inputAckSequence',
      'reload',
      'reloadDurationSeconds',
      'reloadSlot',
      'spawnShieldSeconds',
      'ability95',
      'spottingTeam',
      'spotTimeRemaining',
      'teamSpotTimers',
      'zombie',
      'infectedKind',
      'infectedAppearance',
      'infectedTeam',
      'botControlled',
      'reportProof',
      'level142',
      'primaryWeaponClass',
      'weaponPickupSerial',
      'needsAmmoIndicator',
      'grenadeKind147',
      'snapshotGrenadeCount',
      'snapshotBlockCount',
      'snapshotMagazineAmmo',
      'snapshotReserveAmmo',
      'snapshotHasMedkit',
      'snapshotSpecialAmmo',
      'knife123',
      'specialKind147',
      'optic116',
      'sideOptic116',
      'side110',
      'finish110',
      'sideFinish110',
      'matchPoints',
      'assists',
      'redeployWait280',
      'redeployAck280',
      'redeployAccepted280',
      'battleCard520',
      'supplyVisual501',
      'premiumUntil',
      'aiming103'
    ]),
    knownSnapshotFields = new Set(snapshotFieldSchema);
  function compactPose(p) {
    const out = { ...p };
    for (const k of ['x', 'y', 'z', 'yaw', 'pitch', 'vy', 'crouchAmount', 'reload', 'reloadDurationSeconds'])
      if (Number.isFinite(out[k])) out[k] = Math.round(out[k] * 1000) / 1000;
    return out;
  }
  function pack(state, fixed = false) {
    const players = state.players;
    if (!Array.isArray(players) || players.length < (fixed ? 1 : 2) || players.length > maxRows) return state;
    let useFixed = fixed;
    if (useFixed)
      outer: for (const p of players)
        for (const k of Object.keys(p))
          if (p[k] !== undefined && !knownSnapshotFields.has(k)) {
            useFixed = false;
            break outer;
          }
    let keys = snapshotFieldSchema;
    if (!useFixed) {
      const actual = new Set();
      for (const p of players) for (const k of Object.keys(p)) if (p[k] !== undefined) actual.add(k);
      keys = [...actual];
    }
    if (!keys.length || keys.length > maxKeys || (!useFixed && !keys.every(validKey))) return state;
    const words = Math.ceil(keys.length / 32),
      rows = [];
    for (const p of players) {
      const row = new Array(words).fill(0);
      for (let i = 0; i < keys.length; i++) {
        const k = keys[i];
        if (Object.hasOwn(p, k)) {
          const value = p[k];
          if (value !== undefined) {
            row[i >>> 5] = (row[i >>> 5] | (1 << (i & 31))) >>> 0;
            row.push(value);
          }
        }
      }
      rows.push(row);
    }
    const out = useFixed ? { ...state, fixedPlayerRows: rows } : { ...state, dynamicPlayerRows: { keys, rows } };
    delete out.players;
    return out;
  }
  function unpack(state) {
    if (!state || typeof state !== 'object' || Array.isArray(state)) return null;
    const fixed = Object.hasOwn(state, 'fixedPlayerRows'),
      dynamic = Object.hasOwn(state, 'dynamicPlayerRows');
    if ((fixed && dynamic) || ((fixed || dynamic) && Object.hasOwn(state, 'players'))) return null;
    if (!fixed && !dynamic) return state;
    const { keys, rows } = fixed ? { keys: snapshotFieldSchema, rows: state.fixedPlayerRows } : state.dynamicPlayerRows || {};
    if (
      !Array.isArray(keys) ||
      !keys.length ||
      keys.length > maxKeys ||
      (!fixed && (new Set(keys).size !== keys.length || !keys.every(validKey))) ||
      !Array.isArray(rows) ||
      rows.length > maxRows
    )
      return null;
    const words = Math.ceil(keys.length / 32),
      players = [];
    for (const row of rows) {
      if (!Array.isArray(row) || row.length < words || row.length > words + keys.length) return null;
      for (let i = 0; i < words; i++) {
        const v = row[i];
        if (!Number.isInteger(v) || v < 0 || v > 0xffffffff) return null;
      }
      const rem = keys.length % 32;
      if (rem && row[words - 1] >>> rem) return null;

      let n = words,
        p = {};
      for (let w = 0; w < words; w++) {
        let bits = row[w];
        while (bits) {
          const bit = 31 - Math.clz32(bits & -bits);
          if (n >= row.length) return null;
          const key = keys[w * 32 + bit], value = row[n++];
          p[key] = value;
          bits = (bits & (bits - 1)) >>> 0;
        }
      }
      if (n !== row.length || typeof p.id !== 'string') return null;
      players.push(p);
    }
    const out = { ...state, players };
    delete out.dynamicPlayerRows;
    delete out.fixedPlayerRows;
    return out;
  }
  // Decoder належить одному мережевому сеансу. Delta ніколи не залежить
  // від попереднього delta; опорний повний рядок ізольовано від мутацій гри.
  function createPlayerRowDecoder() {
    let base = null;
    const words = Math.ceil(snapshotFieldSchema.length / 32);
    const reset = () => { base = null; };
    function decode(state) {
      if (!state || typeof state !== 'object') return null;
      const keyframe = Object.hasOwn(state, 'playerRowsKeyframe');
      const delta = Object.hasOwn(state, 'playerRowsDelta');
      if (!keyframe && !delta) return unpack(state);
      if (keyframe && delta) return null;
      const seq = state.snapshotSequence;
      if (!Number.isSafeInteger(seq) || seq <= 0 || !Number.isSafeInteger(state.round)) return null;
      if (keyframe) {
        if (state.playerRowsKeyframe !== seq || !Array.isArray(state.fixedPlayerRows) ||
            (base && seq <= base.sequence)) return null;
        const decoded = unpack(state);
        if (!decoded) return null;
        base = { sequence: seq, round: state.round, rows: structuredClone(state.fixedPlayerRows) };
        delete decoded.playerRowsKeyframe;
        return decoded;
      }
      const patch = state.playerRowsDelta;
      if (!base || !patch || patch.base !== base.sequence || seq <= base.sequence ||
          state.round !== base.round || Object.hasOwn(state, 'fixedPlayerRows') ||
          Object.hasOwn(state, 'dynamicPlayerRows') || Object.hasOwn(state, 'players') ||
          !Array.isArray(patch.changes) || patch.changes.length > base.rows.length) return null;
      const rows = structuredClone(base.rows);
      let previous = -1;
      for (const change of patch.changes) {
        if (!Array.isArray(change) || change.length < 2) return null;
        const index = change[0];
        if (!Number.isInteger(index) || index <= previous || index >= rows.length) return null;
        previous = index;
        if (change.length === 2 && Array.isArray(change[1])) {
          if (change[1][words] !== rows[index][words]) return null;
          rows[index] = change[1];
          continue;
        }
        if (change.length % 2 !== 1 || change.length > 2 * snapshotFieldSchema.length + 1) return null;
        let cell = words;
        for (let i = 1; i < change.length; i += 2) {
          const position = change[i];
          if (!Number.isInteger(position) || position <= cell || position >= rows[index].length) return null;
          cell = position;
          rows[index][position] = change[i + 1];
        }
      }
      const decoded = unpack({...state, fixedPlayerRows: rows});
      if (decoded) delete decoded.playerRowsDelta;
      return decoded;
    }
    return {decode, reset};
  }
  return Object.freeze({ pack, unpack, snapshotFieldSchema, compactPose, createPlayerRowDecoder });
})();
if (typeof module !== 'undefined' && module.exports) module.exports = snapshotCodec;

// Перевіряємо повну заміну світу до зміни поточного світу.
function decodeRoundWorld(packed, expected, materials, decoder = null) {
  if (typeof packed !== 'string' || !Number.isSafeInteger(expected) || expected <= 0 ||
      packed.length > expected * 4 + 32) throw Error('Invalid round world');
  const bytes = /^(raw|rle):/.test(packed)
    ? (decoder || unpackWorld)(packed, expected)
    : (() => {
        const raw = atob(packed);
        if (raw.length !== expected) throw Error('Round world size mismatch');
        const out = new Uint8Array(expected);
        for (let i = 0; i < expected; i++) out[i] = raw.charCodeAt(i);
        return out;
      })();
  if (bytes.length !== expected || bytes.some(t => t >= materials))
    throw Error('Invalid round world materials');
  return bytes;
}
function isValidTerrainEvent(e, n, h, materials) {
  const cell = (v, withMaterial = false) => Array.isArray(v) &&
    v.length === (withMaterial ? 4 : 3) &&
    Number.isInteger(v[0]) && Number.isInteger(v[1]) && Number.isInteger(v[2]) &&
    v[0] >= 0 && v[0] < n && v[1] >= 0 && v[1] < h && v[2] >= 0 && v[2] < n &&
    (!withMaterial || (Number.isInteger(v[3]) && v[3] > 0 && v[3] < materials));
  if (e.type === 'block') return cell(e.v) && Number.isInteger(e.value) &&
    e.value >= 0 && e.value < materials;
  if (e.type === 'fallStart' || e.type === 'fallLand') {
    const cells = e.type === 'fallStart' ? e.cells : e.placed;
    return Number.isSafeInteger(e.id) && e.id > 0 &&
      Array.isArray(cells) && cells.length <= 8192 &&
      cells.every(v => cell(v, true)) &&
      (e.type !== 'fallLand' || (Number.isInteger(e.drop) && e.drop >= 0 && e.drop < h));
  }
  return true;
}
// Підготовлений світ належить лише конкретній події поточного знімка.
// Не приймаємо масив байтів із мережевого пакета: його створює власний декодер.
const preparedRoundWorld = new WeakMap();
function prepareSnapshotTerrain(events, n, h, expected, materials) {
  let rounds = null;
  for (const e of events) {
    if (!isValidTerrainEvent(e, n, h, materials)) throw Error('Invalid terrain event');
    if (e.type === 'round') {
      const bytes = decodeRoundWorld(e.world, expected, materials);
      (rounds ??= []).push([e, { packed: e.world, expected, materials, bytes }]);
    }
  }
  // Якщо наступна подія невалідна, підготовлені світи не публікуються.
  if (rounds) for (const [event, data] of rounds) preparedRoundWorld.set(event, data);
  return rounds;
}
function discardRoundWorlds(rounds) {
  if (rounds) for (const [event] of rounds) preparedRoundWorld.delete(event);
}
function takeRoundWorld(event, expected, materials) {
  const ready = preparedRoundWorld.get(event);
  preparedRoundWorld.delete(event);
  if (ready && ready.packed === event.world && ready.expected === expected &&
      ready.materials === materials) return ready.bytes;
  // Внутрішній виклик поза транспортом або інші розміри — повна перевірка.
  return decodeRoundWorld(event.world, expected, materials);
}
const snapshotNumericFields = Object.freeze([
  'hp', 'armor', 'maxHp', 'dead', 'spawn', 'kills', 'deaths', 'builds', 'vy', 'reload'
]);
// Рівно два значення вже перевірено; дірки, NaN і від'ємні запаси відхиляємо.
function validSnapshotAmmo(a) {
  return Number.isFinite(a[0]) && a[0] >= 0 && Number.isFinite(a[1]) && a[1] >= 0;
}
function validBattleSnapshot(m, id, round, lastSeq = 0) {
  if (
    !m ||
    m.type !== 'state' ||
    !Array.isArray(m.players) ||
    m.players.length > 256 ||
    !Array.isArray(m.events) ||
    m.events.length > 8192 ||
    !Array.isArray(m.scores) ||
    m.scores.length !== 4 ||
    !Number.isFinite(m.elapsed) ||
    m.elapsed < 0
  )
    return 'invalid';
  if (m.round !== undefined && (!Number.isSafeInteger(m.round) || m.round < 1)) return 'invalid';
  if (Number.isSafeInteger(m.round) && Number.isSafeInteger(round) && m.round < round) return 'stale';
  if (
    Number.isSafeInteger(m.round) &&
    Number.isSafeInteger(round) &&
    m.round > round &&
    !m.events.some((e) => e?.type === 'round')
  )
    return 'stale';
  if (m.snapshotSequence !== undefined && (!Number.isSafeInteger(m.snapshotSequence) || m.snapshotSequence <= 0))
    return 'invalid';
  if (Number.isSafeInteger(m.snapshotSequence) && m.snapshotSequence <= lastSeq) return 'stale';
  const ids = new Set();
  for (const p of m.players) {
    if (
      !p ||
      typeof p.id !== 'string' ||
      !p.id ||
      ids.has(p.id) ||
      !Number.isFinite(p.x) ||
      !Number.isFinite(p.y) ||
      !Number.isFinite(p.z) ||
      !Number.isFinite(p.yaw) ||
      !Number.isFinite(p.pitch)
    )
      return 'invalid';
    for (const k of snapshotNumericFields)
      if (p[k] !== undefined && !Number.isFinite(p[k])) return 'invalid';
    if (p.team !== undefined && p.team !== null && (!Number.isInteger(p.team) || p.team < 0 || p.team > 3))
      return 'invalid';
    if (p.slot !== undefined && (!Number.isInteger(p.slot) || p.slot < 1 || p.slot > 8)) return 'invalid';
    ids.add(p.id);
  }
  if (
    m.own != null &&
    (!Array.isArray(m.own.mag) ||
      m.own.mag.length !== 2 ||
      !Array.isArray(m.own.reserve) ||
      m.own.reserve.length !== 2 ||
      !validSnapshotAmmo(m.own.mag) ||
      !validSnapshotAmmo(m.own.reserve))
  )
    return 'invalid';
  if (
    !ids.has(id) ||
    m.events.some((e) => !e || typeof e.type !== 'string' ||
      (e.type === 'round' && (!Number.isSafeInteger(e.round) || e.round < 1 ||
        (m.round !== undefined && e.round !== m.round) || typeof e.world !== 'string'))) ||
    m.scores.some((v) => !Number.isFinite(v))
  )
    return 'invalid';
  return 'ok';
}
if (typeof module !== 'undefined' && module.exports)
  module.exports = { ...module.exports, validBattleSnapshot, decodeRoundWorld129: decodeRoundWorld, validTerrainEvent129: isValidTerrainEvent };
