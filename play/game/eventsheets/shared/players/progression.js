// Досвід, рівні та прогрес гравця.

'use strict';

const progression = Object.freeze({
  // Спільне правило допомоги онлайн і офлайн: фактична шкода HP та минулі секунди.
  assistMinDamage: 30,
  assistWindowSeconds: 8,
  normalize(v) {
    return Math.min(500000000, Math.max(0, Math.floor(Number(v) || 0)));
  },
  threshold(level) {
    const n = Math.max(0, Math.floor(level) - 1);
    return 1000 * n + 250 * n * (n - 1);
  },
  info(v) {
    const total = this.normalize(v);
    let n = Math.floor((Math.sqrt(750 ** 2 + 1000 * total) - 750) / 500);
    while (this.threshold(n + 2) <= total) n++;
    while (this.threshold(n + 1) > total) n--;
    const level = n + 1,
      start = this.threshold(level),
      need = this.threshold(level + 1) - start,
      earned = total - start;
    return { level, total, need, earned, percent: (100 * earned) / need };
  },
  killReward(weapon, head = false, special = '', bot = false, assist = false) {
    const w = String(weapon || '').toUpperCase(),
      s = String(special || '').toLowerCase();
    let pair;
    if (s === 'qx01' || s === 'qx02' || s === 'qx03' || w.includes('MINE')) pair = [80, 80];
    else if (s === 'lx10' || w === 'LAUNCHER') pair = [60, 60];
    else if (s === 'gx02') return 0;
    else if (s || w === 'GRENADE' || w === 'BLAST') pair = [60, 60];
    else if (['KNIFE', 'SHOVEL'].includes(w)) pair = [90, 90];
    else if (['MELEE', 'HANDS', 'FISTS', 'ZOMBIE'].includes(w)) pair = [40, 40];
    else if (
      [
        'SIDEARM',
        'PX01',
        'PX02',
        'PX03',
        'PX04',
        'PX05',
        'PX06',
        'PX07',
        'PX12',
        'PX17',
        'PX20'
      ].includes(w)
    )
      pair = [20, 50];
    else if (['VX90', 'VX42', 'VX91', 'VX19', 'VX10', 'VX24', 'VX55', 'VX62'].includes(w)) pair = [60, 80];
    else if (['EX08', 'EX16', 'EX24', 'EX32', 'EX44', 'EX60'].includes(w)) pair = [40, 60];
    else if (['MX09', 'MX13', 'MX21', 'MX05', 'MX30', 'MX38', 'MX47'].includes(w)) pair = [40, 60];
    else if (['HX36', 'HX44', 'HX25', 'HX52', 'HX64', 'HX80'].includes(w)) pair = [50, 70];
    else if (['KX12', 'EX11', 'KX24', 'KX07', 'KX18', 'KX31', 'KX42', 'KX50', 'KX66', 'KX77'].includes(w))
      pair = [50, 70];
    else return 0;
    return Math.round(pair[head && !assist ? 1 : 0] / (bot ? 2 : 1) / (assist ? 2 : 1));
  },
  // Профільний досвід не залежить від зброї або зони тіла, крім підтвердженого хедшота.
  killXp(head, bot, online) {
    if (!online) return 0;
    return (head === true ? 70 : 50) / (bot ? 2 : 1);
  },
  premiumBonus(online) { return online ? 50 : 0; },
  reward(head, bot, premium, online, level = 1, assist = false) {
    const base = this.killXp(assist ? false : head, bot, online, level) * (assist ? 0.5 : 1);
    return Math.round(base * (premium ? 1 + this.premiumBonus(online, level) / 100 : 1));
  }
});
let rankedOnline = false,
  officialAuthority = false;
function progressAllowed() {
  if (window.accountService?.isGuest || window.accountService?.signedIn && officialAuthority) return false;
  return (
    modeIndex !== TRAINING_MODE_ID &&
    netActive && rankedOnline && netServer?.official === true &&
    String(netServer?.id || '').startsWith('official-')
  );
}
let battleExperience = 0,
  lastRewardedKill = 0;
// Матчеві очки: окремі від балансу профільного XP; використовують чинну таблицю нагород.
let matchLocalStats = new WeakMap(),
  matchDamage = new WeakMap(),
  matchAssistEpoch = new WeakMap(),
  matchOnlineStats = new Map();
function matchLocalEntry(actor) {
  let value = matchLocalStats.get(actor);
  if (!value) {
    value = { points: 0, assists: 0 };
    matchLocalStats.set(actor, value);
  }
  return value;
}
// Зміна команди скасовує попередні вхідні та вихідні записи без обходу всіх акторів.
function forgetLocalAssistActor(actor) {
  if (!actor) return;
  matchDamage.delete(actor);
  matchAssistEpoch.set(actor, (matchAssistEpoch.get(actor) || 0) + 1);
}
// Допомога: фактична шкода ворогу, якого союзник усунув протягом 8 секунд.
function matchRecordDamage(victim, attacker, amount) {
  if (!victim || !attacker || victim === attacker || attacker.team === victim.team || !(amount > 0)) return;
  let entries = matchDamage.get(victim);
  if (!entries) {
    entries = new Map();
    matchDamage.set(victim, entries);
  }
  const now = performance.now(), epoch = matchAssistEpoch.get(attacker) || 0,
    prior = entries.get(attacker);
  entries.set(attacker, {
    amount: (prior && prior.epoch === epoch && now - prior.at <= progression.assistWindowSeconds * 1000 ? prior.amount : 0) + amount,
    at: now, epoch
  });
}
function matchRecordLocalKill(killer, victim, weapon, head, special) {
  if (!killer || !victim || killer === victim || killer.team === victim.team) {
    if (victim) matchDamage.delete(victim);
    return [];
  }
  matchLocalEntry(killer).points += progression.killReward(weapon, head, special, victim !== player);
  const now = performance.now();
  let best = null;
  for (const [actor, hit] of matchDamage.get(victim) || []) {
    if (actor !== killer && actor.team === killer.team &&
        hit.epoch === (matchAssistEpoch.get(actor) || 0) &&
        hit.amount >= progression.assistMinDamage && now - hit.at <= progression.assistWindowSeconds * 1000 &&
        (!best || hit.amount > best.amount || (hit.amount === best.amount && hit.at > best.at))) {
      best = { actor, amount: hit.amount, at: hit.at };
    }
  }
  matchDamage.delete(victim);
  // Один асист за одну загибель: лише найвагоміший внесок, без нарахування іншим.
  if (!best) return [];
  const entry = matchLocalEntry(best.actor);
  entry.assists++;
  entry.points += progression.killReward(weapon, false, special, victim !== player, true);
  return [best.actor];
}
// Унікальний номер події нових серверів; старі сервери використовують лічильник вбивств.
function onlineKillKey(e) {
  return Number.isSafeInteger(e.killEvent180) && e.killEvent180 > 0
    ? 'event:' + e.killEvent180 : 'kill:' + e.xpKill197;
}
// Сервер передає одного асистента; у старих пакетах список уже впорядковано за шкодою.
function matchNetworkAssistant(e) {
  return (Array.isArray(e.assist178) ? e.assist178 : []).find(helper =>
    helper?.id && helper.id !== e.source && helper.id !== e.target && helper.team === e.killerTeam) || null;
}
// Мережеві очки відтворюємо лише з підтверджених подій; неповні дані не вигадуємо.
function matchRecordNetworkKill(e) {
  if (
    e.warmup ||
    e.source === e.target ||
    e.killerTeam === e.victimTeam ||
    !e.source ||
    !Number.isSafeInteger(e.xpKill197) ||
    e.xpKill197 < 1
  )
    return;
  let value = matchOnlineStats.get(e.source);
  if (!value) {
    value = { kills: new Set(), points: 0 };
    matchOnlineStats.set(e.source, value);
  }
  const key = onlineKillKey(e);
  if (value.kills.has(key)) return;
  value.kills.add(key);
  value.points += progression.killReward(
    e.xpWeapon197 || e.weapon,
    e.head,
    e.special,
    e.targetBot197 === true || !!findRemoteActor(e.target)?.botControlled
  );
  const helper = matchNetworkAssistant(e);
  if (helper) {
    let entry = matchOnlineStats.get(helper.id);
    if (!entry) matchOnlineStats.set(helper.id, entry = { kills: new Set(), points: 0 });
    entry.points += progression.killReward(e.xpWeapon197 || e.weapon, false, e.special,
      e.targetBot197 === true || !!findRemoteActor(e.target)?.botControlled, true);
  }
  return true;
}
// До таблиці повертаємо лише відомі значення; підтримуємо майбутні серверні лічильники.
function matchTableStats(actor, self = false) {
  if (!netActive) return { ...(matchLocalStats.get(actor) || { points: 0, assists: 0 }) };
  const id = self ? myId : actor.id,
    entry = matchOnlineStats.get(id),
    count = self ? kills : Number(actor.kills) || 0;
  return {
    points:
      Number.isSafeInteger(actor.matchPoints) && actor.matchPoints >= 0
        ? actor.matchPoints
        : entry?.kills.size === count
          ? entry.points
          : count === 0 ? 0 : '—',
    assists: Number.isSafeInteger(actor.assists) && actor.assists >= 0 ? actor.assists : '—'
  };
}
// Ця статистика не записується до профілю або до сервера.

function resetBattleExperience() {
  matchLocalStats = new WeakMap();
  matchDamage = new WeakMap();
  matchAssistEpoch = new WeakMap();
  matchOnlineStats.clear();
  battleExperience = 0;
  lastRewardedKill = 0;
  if (typeof resetStreak === 'function') resetStreak();
}
function awardKillExperience(head, bot) {
  return awardCombatExperience(head, bot, false);
}
function awardAssistExperience(bot) {
  return awardCombatExperience(false, bot, true);
}
function awardCombatExperience(head, bot, assist) {
  // Обидві нагороди додаються до одного профілю й XP матчу; допомога не змінює кількість вбивств.
  const eligible = ['play', 'chat', 'spectate', 'pause', 'teamselect'];
  if (!eligible.includes(state) || !player || player.awaitingDeployment ||
      (netActive && (onlineRoundPhase !== 'active' || onlineWarmup())) ||
      !progressAllowed()) return 0;
  const amount = progression.reward(head, bot, shopEconomy.premium.active, netActive, 1, assist),
    old = progression.normalize(xp);
  xp = progression.normalize(old + amount);
  const granted = xp - old;
  if (!granted) return 0;
  battleExperience += granted;
  save();
  // Облік нагород не змінюється; бойовий HUD об'єднує їх візуально.
  if (typeof showKillXp === 'function') showKillXp(granted);
  return granted;
}
function recordBattleExperience(h) {
  if (!h || Object.hasOwn(h, 'xpEarned')) return;
  h.xpEarned = battleExperience;
}

// Єдині формати досвіду для профілю та нагород.
function formatXpProgress(earned, need) {
  return String(earned) + '/' + String(need) + ' XP';
}
function formatXpGain(value) {
  return '+' + String(value) + 'XP';
}
