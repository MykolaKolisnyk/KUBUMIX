// Локальні метрики мережі, інтервали пакетів та підтвердження.

'use strict';

// Локальна діагностика сеансу без ідентифікаторів гравців чи вихідної телеметрії.
const networkTiming = { at: null, packets: 0, receivedHz: null, maxGap: null, gap: 0, soft: 0, hard: 0, stalls: 0, lastReason: null, repeatedAck290: 0 };
function resetNetworkTiming() {
  Object.assign(networkTiming, { at: null, packets: 0, receivedHz: null, maxGap: null, gap: 0, soft: 0, hard: 0, stalls: 0, lastReason: null, repeatedAck290: 0 });
  resetNetworkWorkMetrics();
}
function sampleNetworkTiming(now, gap) {
  const n = networkTiming;
  if (n.at === null || now < n.at) { n.at = now; n.packets = 0; n.gap = 0; return; }
  n.packets++;
  n.gap = Math.max(n.gap, gap);
  if (now - n.at >= 1000) {
    n.receivedHz = n.packets * 1000 / (now - n.at);
    n.maxGap = n.gap;
    n.at = now; n.packets = 0; n.gap = 0;
  }
}
function recordNetworkCorrection(reason, hard = false) {
  networkTiming.lastReason = reason;
  if (hard) networkTiming.hard++; else networkTiming.soft++;
}

// Локальний профіль мережевої роботи: лише останні 120 прийнятих знімків
// і інтервалів надсилання. Сортування виконується тільки за запитом діагностики.
const networkWorkMetrics = {
  decode: new Float32Array(120), apply: new Float32Array(120),
  input: new Float32Array(120), ack: new Float32Array(120),
  snapshotCount: 0, inputCount: 0, ackCount: 0, lastInput: null,
  inputSent: 0, inputSkipped: 0, queuePeak: 0,
  lastAck: null
};
function resetNetworkWorkMetrics() {
  networkWorkMetrics.snapshotCount = networkWorkMetrics.inputCount = networkWorkMetrics.ackCount = 0;
  networkWorkMetrics.lastInput = null;
  networkWorkMetrics.inputSent = networkWorkMetrics.inputSkipped = networkWorkMetrics.queuePeak = 0;
  networkWorkMetrics.lastAck = null;
}
function sampleSnapshotProcessing(decode, apply) {
  const w = networkWorkMetrics, i = w.snapshotCount++ % w.decode.length;
  w.decode[i] = Math.max(0, decode);
  w.apply[i] = Math.max(0, apply);
}
function sampleSentNetworkInput(now, packet) {
  const w = networkWorkMetrics;
  w.inputSent++;
  if (w.lastInput !== null && now >= w.lastInput)
    w.input[w.inputCount++ % w.input.length] = now - w.lastInput;
  w.lastInput = now;
  // Для ACK потрібен фактичний час передачі, а не створення пакета.
  const sample = sentPose.get(packet?.inputCommandSequence);
  if (sample) sample.transmittedAt298 = now;
}
// Час від відправлення до першого знімка з новим ACK (не односторонній пінг).
// Повторні ACK, інший раунд і попереднє життя не додають вимірів.
function sampleNetworkAcknowledgement(snapshot, round, now) {
  if (!Number.isSafeInteger(snapshot?.inputAckSequence) || !Number.isSafeInteger(snapshot.spawn)) return;
  const w = networkWorkMetrics, seq = snapshot.inputAckSequence, spawn = snapshot.spawn, prior = w.lastAck;
  if (prior && prior.round === round && prior.spawn === spawn && seq <= prior.seq) return;
  w.lastAck = { seq, spawn, round, at: now };
  const sample = sentPose.get(seq);
  if (Number.isFinite(sample?.transmittedAt298) && sample.spawn === spawn && now >= sample.transmittedAt298)
    w.ack[w.ackCount++ % w.ack.length] = now - sample.transmittedAt298;
}
// Локальні лічильники поточної сесії: повтори та піковий bufferedAmount при input.
function sampleNetworkQueue(queued, skipped = false) {
  const w = networkWorkMetrics;
  w.queuePeak = Math.max(w.queuePeak, queued);
  if (skipped) w.inputSkipped++;
}
function summarizeNetworkWork(values, count) {
  const n = Math.min(count, values.length);
  if (!n) return null;
  const sorted = Array.from(values.subarray(0, n)).sort((a, b) => a - b);
  return { samples: n, mean: sorted.reduce((a, b) => a + b, 0) / n,
    p95: sorted[Math.ceil(n * 0.95) - 1], max: sorted[n - 1] };
}
