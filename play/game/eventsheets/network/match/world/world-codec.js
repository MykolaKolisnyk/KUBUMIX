// Стиснення та відновлення воксельного світу, резервні імена учасників.

'use strict';

// Стискає і відновлює двійковий стан воксельного світу для мережі.
function packWorld(bytes) {
  let pairs = new Uint8Array(Math.min(8192, bytes.length)), used = 0, rle = bytes.length > 0;
  for (let i = 0; i < bytes.length;) {
    let n = 1;
    while (i + n < bytes.length && bytes[i + n] === bytes[i] && n < 65535) n++;
    if (used + 3 >= bytes.length) {
      rle = false;
      break;
    }
    if (used + 3 > pairs.length) {
      const next = new Uint8Array(Math.min(bytes.length, Math.max(used + 3, pairs.length * 2)));
      next.set(pairs);
      pairs = next;
    }
    pairs[used++] = bytes[i];
    pairs[used++] = n & 255;
    pairs[used++] = n >> 8;
    i += n;
  }
  const src = rle ? pairs.subarray(0, used) : bytes, chunks = [];
  for (let i = 0; i < src.length; i += 8192)
    chunks.push(String.fromCharCode(...(src.subarray ? src.subarray(i, i + 8192) : src.slice(i, i + 8192))));
  return (rle ? 'rle:' : 'raw:') + btoa(chunks.join(''));
}
function unpackWorld(packed, expected) {
  if (typeof packed !== 'string' || packed.length > expected * 4 + 32) throw Error('Invalid arena packet');
  const rle = packed.startsWith('rle:'),
    raw = atob(packed.slice(4)),
    out = new Uint8Array(expected);
  if (!rle) {
    if (!packed.startsWith('raw:') || raw.length !== expected) throw Error('Map size mismatch');
    for (let i = 0; i < expected; i++) out[i] = raw.charCodeAt(i);
    return out;
  }
  if (raw.length % 3) throw Error('Invalid arena runs');
  let at = 0;
  for (let i = 0; i < raw.length; i += 3) {
    let n = raw.charCodeAt(i + 1) + 256 * raw.charCodeAt(i + 2);
    if (!n || at + n > expected) throw Error('Map size mismatch');
    out.fill(raw.charCodeAt(i), at, at + n);
    at += n;
  }
  if (at !== expected) throw Error('Map size mismatch');
  return out;
}

// Спільні дані мережевого матчу та сумісність пакетів попереднього протоколу.

// Спільні дані учасників, резервні імена й формати стану мережевого матчу.
function battleFallbackName(id) {
  let h = 2166136261;
  for (const c of String(id || '')) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return 'Player' + String((h >>> 0) % 1000000).padStart(6, '0');
}
function getHostBattleDisplayName(id, name) {
  const clean = String(name ?? '')
    .trim()
    .slice(0, 24);
  return !clean || clean === '—' || /^player$/i.test(clean) ? battleFallbackName(id) : clean;
}
