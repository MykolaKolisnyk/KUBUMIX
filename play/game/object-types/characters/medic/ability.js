// Власна бойова здібність класу: ціль, перезаряджання, ефект і зворотний зв’язок.
'use strict';

const medicAbility = {
  ability: {"cool": 7, "en": "HEAL ALLY OR SELF", "uk": "ЛІКУВАТИ СОЮЗНИКА АБО СЕБЕ"},
  // Колір, тривалість і форма сигналу здібності.
  feedback: { rgb: '150,255,103', color: [0.6, 1, 0.35], duration: 1040, shape: 'medical' },
  unavailable(p, gear) {
    return labelClassAbilities("NO INJURED ALLY NEARBY", "НЕМАЄ ПОРАНЕНИХ СОЮЗНИКІВ ПОРУЧ");
  },
  // Вибір цілі для здібності цього класу.
  plan(p, actors, see, gear) {
      const valid = (a) => a.hp < (a.maxHp || 100);
      return classTarget(p, actors, 5, false, valid, see) || (valid(p) ? p : null);
  },
  // Зміна стану лише після успішного вибору цілі.
  apply(p, q, gear) {
      const before = q.hp;
      q.hp = abilityRefill(q.hp, q.maxHp || 100, 50);
      return q.hp - before;
  }
};
