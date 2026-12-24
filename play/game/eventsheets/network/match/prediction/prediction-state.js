// Мережеві можливості хоста та стан прогнозування руху.

'use strict';

let supportsStamina = false,
  supportsAirStamina = false,
  supportsUpdatedPhysics = false,
  supportsEdgeJump = false,
  supportsWaterSwim = false,
  supportsExtendedGrenades = false,
  supportsProtectionVariants = false,
  supportsManualRespawn = false;
const movementPrediction = {
  snap: null,
  at: 0,
  corrections: 0,
  lastError: 0,
  RTT: null,
  packetAt: 0,
  offset: { x: 0, y: 0, z: 0 },
  applied: { x: 0, y: 0, z: 0 },
  jitter: 0,
  interval: 50,
  serverTick: null,
  serverLoad: null,
  serverTickMs: null,
  serverSnapshotHz: null,
  serverDroppedMs: null,
  stalled: false,
  blockedSince: null,
  blockedAt: null,
  supportBlocked581: false,
  verticalSince: null,
  recoveries: 0,
  history: [],
  mismatchSince: null,
  mismatchCount: 0,
  ackClock290: null
};
