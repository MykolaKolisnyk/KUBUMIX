// Власна бойова здібність класу: ціль, перезаряджання, ефект і зворотний зв’язок.
'use strict';
// Інженер визначає можливість відновлення виданої каски.
function abilityHelmetCapacity(a) {
  const id = protectionId(
    'helmet',
    a.helmetType,
    a.helmetIssued ?? a.helmet ?? roleKey(a.cls || a.role) !== 'recon'
  );
  return a.helmetIssued === false ? 0 : protectionCatalog.helmet[id].charges;
}
const engineerAbility = {
  ability: {"cool": 15, "en": "REPAIR EQUIPMENT", "uk": "РЕМОНТ СПОРЯДЖЕННЯ"},
  // Колір, тривалість і форма сигналу здібності.
  feedback: { rgb: '255,192,79', color: [1, 0.7, 0.25], duration: 950, shape: 'repair' },
  unavailable(p, gear) {
    return labelClassAbilities("NO EQUIPMENT TO REPAIR NEARBY", "НЕМАЄ СПОРЯДЖЕННЯ ДЛЯ РЕМОНТУ");
  },
  // Вибір цілі для здібності цього класу.
  plan(p, actors, see, gear) {
      const valid = (a) => {
        const cap = abilityHelmetCapacity(a);
        return (a.armor || 0) < gear.armor(a) ||
          (cap > 0 && (!a.helmet || (a.helmetCharges ?? cap) < cap)) || !!gear.canBlocks?.(a);
      };
      return classTarget(p, actors, 5, false, valid, see) || (valid(p) ? p : null);
  },
  // Зміна стану лише після успішного вибору цілі.
  apply(p, q, gear) {
      const before = q.armor || 0;
      q.armor = abilityRefill(before, gear.armor(q), 40);
      const cap = abilityHelmetCapacity(q);
      if (cap > 0) {
        q.helmet = true;
        q.helmetCharges = cap;
      }
      gear.blocks(q, 45);
      return q.armor - before;
  }
};
