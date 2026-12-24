// Стан раунду, розминка, мінімальна кількість учасників і статистика.

'use strict';

// Мережевий стан раунду та статистика.

let onlineRoundPhase = 'active',
  onlineReadyPlayers = 0,
  onlineMinPlayers = 0,
  onlineStartCountdown = null;
function onlineWarmup() {
  return netActive && modeIndex !== 0 && onlineRoundPhase !== 'active';
}
function syncOnlinePhase(m) {
  onlineRoundPhase = m.phase || m.room?.phase || 'active';
  onlineReadyPlayers = m.readyPlayers ?? m.room?.readyPlayers ?? 0;
  onlineMinPlayers = m.minPlayers ?? m.room?.minPlayers ?? 0;
  onlineStartCountdown = m.countdown ?? m.room?.countdown ?? null;
}
let onlineCombatStatistics = { round: 0, kills: 0, deaths: 0 };
function trackOnlineStatistics(m, self) {
  if (m.phase && m.phase !== 'active') return;
  const round = Number(m.round) || onlineCombatStatistics.round;
  if (round < onlineCombatStatistics.round) return;
  if (round > onlineCombatStatistics.round) onlineCombatStatistics = { round, kills: 0, deaths: 0 };
  const k = Math.max(0, Number(self.kills) || 0),
    d = Math.max(0, Number(self.deaths) || 0);
  const addKills = Math.max(0, k - onlineCombatStatistics.kills),
    addDeaths = Math.max(0, d - onlineCombatStatistics.deaths);
  // Знімки без зміни рахунку не запускають обробку прогресу.
  if (addKills || addDeaths) recordCombatStatistics(addKills, addDeaths);
  onlineCombatStatistics.kills = Math.max(onlineCombatStatistics.kills, k);
  onlineCombatStatistics.deaths = Math.max(onlineCombatStatistics.deaths, d);
}
