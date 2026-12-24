// Правила серверів та заповнення кімнат.

'use strict';

const serverRules = Object.freeze({
  // Гравці в очікуванні не резервують місця команди; кожен прийнятий вибір використовує поточні кількості.
  teamFull(team, counts, capacity) {
    return Number.isInteger(capacity) && capacity > 0 && counts[team] >= Math.ceil(capacity / counts.length);
  },
  chooseTeam(team, counts, capacity) {
    if (Number.isInteger(team) && team >= 0 && team < counts.length && !this.teamFull(team, counts, capacity)) return team;
    const least = counts.indexOf(Math.min(...counts));
    return least >= 0 && !this.teamFull(least, counts, capacity) ? least : -1;
  },
  survivalRunning(room) {
    return room?.mode === 3 && (room.status === 'playing' || room.phase === 'active');
  },
  joinable(room) {
    return (
      !!room && room.status !== 'finished' && !this.survivalRunning(room) && !(room.players >= room.capacity)
    );
  },

  occupancyOrder(a, b) {
    const count = (r) => (Number.isInteger(r?.players) && r.players >= 0 ? r.players : -1);
    const n = count(b) - count(a);
    if (n) return n;
    return Number(this.joinable(b)) - Number(this.joinable(a));
  },
  fresh(room, now = Date.now()) {
    return (
      !!room && Number.isFinite(room.seen) && room.seen > 0 && now - room.seen < 120000 && room.seen <= now
    );
  },
  quickEligible(room, now = Date.now()) {
    return (
      !!room &&
      room.official === true &&
      typeof room.id === 'string' &&
      room.id.startsWith('official-') &&
      Number.isInteger(room.players) &&
      room.players >= 0 &&
      Number.isInteger(room.capacity) &&
      room.capacity > 0 &&
      ['waiting', 'warmup', 'playing'].includes(room.status) &&
      this.fresh(room, now) &&
      this.joinable(room)
    );
  },
  quickServer(servers, now = Date.now()) {
    // Надаємо перевагу заповненим ігровим кімнатам; порожня кімната Контри може початися одразу.
    const readiness = (r) =>
      r.status === 'playing' ||
      r.players >= this.minimum(r.mode) ||
      (r.mode !== 0 && r.mode !== 3 && r.players + 1 >= this.minimum(r.mode))
        ? 2
        : r.mode === 0
          ? 1
          : 0;
    const order = (a, b) =>
      readiness(b) - readiness(a) ||
      this.occupancyOrder(a, b) ||
      this.minimum(a.mode) - this.minimum(b.mode) ||
      a.mode - b.mode ||
      (a.number || 0) - (b.number || 0) ||
      a.id.localeCompare(b.id);
    return servers.filter((r) => this.quickEligible(r, now)).sort(order)[0] || null;
  },
  minimum(mode) {
    return [1, 2, 3, 5].includes(mode) ? 8 : 1;
  },
  mapCapacity(size) {
    return !Number.isFinite(size) || size >= 100
      ? 32
      : size >= 96
        ? 24
        : size >= 80
          ? 16
          : size >= 64
            ? 12
            : 8;
  },
  capacities(mode, size) {
    return [2, 4, 6, 8, 12, 16, 24, 32].filter((n) => n >= this.minimum(mode) && n <= this.mapCapacity(size));
  },
  normalize(mode, raw = {}, size) {
    raw = raw || {};
    size ??=
      (typeof mapSize === 'function' && Number.isInteger(raw.map) ? mapSize(raw.map) : undefined);
    const allowed = this.capacities(mode, size),
      limit = allowed.at(-1),
      capacity = allowed.includes(raw.capacity)
        ? raw.capacity
        : Number.isInteger(raw.capacity) && raw.capacity > limit
          ? limit
          : 8;
    const pick = (value, options, fallback) => (options.includes(value) ? value : fallback);
    const scored = [0, 1, 2].includes(mode);
    return {
      capacity,
      scoreLimit: scored ? pick(raw.scoreLimit, [100, 250, 500, 1000], mode === 0 ? 250 : 500) : 0,
      duration: mode === 5 ? 300 : 0,
      // Виживання без обмеження хвиль; поле збережено для сумісності протоколу.
      waveLimit: 0
    };
  },
  clock(seconds) {
    const n = Math.max(0, Math.ceil(seconds));
    return String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');
  }
});
function gameScoreLimit() {
  return netActive ? serverRules.normalize(modeIndex, netServer).scoreLimit : modes[modeIndex].limit;
}
function gameDuration() {
  return netActive ? serverRules.normalize(modeIndex, netServer).duration : modeIndex === 5 ? 300 : 0;
}
