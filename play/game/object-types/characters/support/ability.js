// Власна бойова здібність класу: ціль, перезаряджання, ефект і зворотний зв’язок.
'use strict';

const supportAbility = {
  ability: {"cool": 13, "en": "SUPPLY AMMUNITION", "uk": "ПОПОВНИТИ НАБОЇ"},
  // Колір, тривалість і форма сигналу здібності.
  feedback: { rgb: '113,184,255', color: [0.4, 0.71, 1], duration: 850, shape: 'supply' },
  unavailable(p, gear) {
    return labelClassAbilities("NO ALLY NEEDS AMMO NEARBY", "НІКОМУ ПОРУЧ НЕ ПОТРІБНІ НАБОЇ");
  },
  // Вибір цілі для здібності цього класу.
  plan(p, actors, see, gear) {
      const valid = (a) => gear.needsAmmo(a);
      return classTarget(p, actors, 6, false, valid, see) || (valid(p) ? p : null);
  },
  // Зміна стану лише після успішного вибору цілі.
  apply(p, q, gear) {
      gear.ammo(q);
      return 0;
  }
};
