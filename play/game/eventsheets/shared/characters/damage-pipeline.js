// Конвеєр шкоди й базові правила влучань та здоров’я.

'use strict';

// Конвеєр шкоди: дозволяє різним бойовим системам послідовно обробити удар перед зміною здоров’я.

function createDamagePipeline(base) {
  if (typeof base !== 'function') throw new TypeError('Missing base damage handler');
  let handler = base;
  const names = new Set();
  return Object.freeze({
    register(name, wrap) {
      if (typeof name !== 'string' || !name || names.has(name) || typeof wrap !== 'function')
        throw new TypeError('Invalid or duplicate damage layer: ' + name);
      const next = wrap(handler);
      if (typeof next !== 'function') throw new TypeError('Invalid damage handler: ' + name);
      names.add(name);
      handler = next;
    },
    apply(target, damage, attacker) {
      if (!target || typeof target !== 'object' || !Number.isFinite(damage) || damage < 0) return;
      return handler(target, damage, attacker);
    },
    list() {
      return [...names];
    }
  });
}

// Базова шкода та її конвеєр.

const combatDamagePipeline = createDamagePipeline(applyBaseDamage);
function registerDamageLayer(name, wrap) {
  combatDamagePipeline.register(name, wrap);
}
// працювали узгоджено.
function hurt(e, d, attacker) {
  if (e?.awaitingDeployment) return;
  const hp = e?.hp,
    live = e && !e.dead,
    r = combatDamagePipeline.apply(e, d, attacker);
  if (!netActive && live) {
    if (e.dead) matchDamage.delete(e);
    else matchRecordDamage(e, attacker, Math.max(0, hp - e.hp));
  }
  return r;
}
function applyBaseDamage(e, d, attacker) {
  if (e.dead) return;
  if (e === player) {
    let armor =
      typeof hitContext !== 'undefined' && (hitContext?.zone || hitContext?.gun === 'FALL')
        ? 0
        : ['KNIFE', 'SHOVEL'].includes(hitContext?.gun) && !attacker?.zombie
          ? 0
          : Math.min(e.armor, d * 0.55);
    e.armor -= armor;
    e.hp -= d - armor;
    damageFlash = 0.32;
    if (e.hp <= 0) {
      e.hp = 0;
      e.dead = modeIndex === 3 ? 99 : 3;
      deaths++;
      recordCombatStatistics(0, 1);
      if (attacker && attacker !== e) {
        e.deathCause328 = null;
        attacker.kills = (attacker.kills || 0) + 1;
        if (modeIndex !== 1 && modeIndex !== 2) scores[attacker.team]++;
        killFeed(attacker, e);
      } else ownDeathFeed(e, hitContext?.gun, hitContext?.special);
      clearBattleNotices();
    }
  } else {
    e.hp = Math.max(0, e.hp - d);
    if (e.hp <= 0) {
      e.dead = e.zombie ? 999 : 3.5;
      e.deaths++;
      if (!attacker || attacker === e) {
        ownDeathFeed(e, hitContext?.gun, hitContext?.special);
      } else if (attacker === player) {
        sound('kill');
        kills++;
        recordCombatStatistics(1, 0);
        if (modeIndex !== 1 && modeIndex !== 2) scores[player.team]++;
        killFeed(attacker, e);
      } else if (attacker) {
        attacker.kills = (attacker.kills || 0) + 1;
        if (modeIndex !== 1 && modeIndex !== 2) scores[attacker.team]++;
        killFeed(attacker, e);
      }
    }
  }
}
