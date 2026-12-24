// Власна бойова здібність класу: ціль, перезаряджання, ефект і зворотний зв’язок.
'use strict';

const assaultAbility = {
  ability: {"cool": 16, "en": "COMBAT RECOVERY", "uk": "БОЙОВЕ ВІДНОВЛЕННЯ"},
  // Колір, тривалість і форма сигналу здібності.
  feedback: { rgb: '70,255,164', color: [0.24, 1, 0.6], duration: 900, shape: 'rise' },
  unavailable(p, gear) {
    return gear.armor(p) > 0
      ? labelClassAbilities("HEALTH AND ARMOR FULL", "ЗДОРОВ’Я ТА БРОНЯ ПОВНІ")
      : labelClassAbilities("HEALTH FULL", "ЗДОРОВ’Я ПОВНЕ");
  },
  // Вибір цілі для здібності цього класу.
  plan(p, actors, see, gear) {
      return p.hp < (p.maxHp || 100) || (p.armor || 0) < gear.armor(p) ? p : null;
  },
  // Зміна стану лише після успішного вибору цілі.
  apply(p, q, gear) {
      const before = p.hp;
      p.hp = abilityRefill(p.hp, p.maxHp || 100, 20);
      p.armor = abilityRefill(p.armor || 0, gear.armor(p), 20);
      return p.hp - before;
  }
};
