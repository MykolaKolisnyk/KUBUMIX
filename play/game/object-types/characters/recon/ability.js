// Власна бойова здібність класу: ціль, перезаряджання, ефект і зворотний зв’язок.
'use strict';

const reconAbility = {
  ability: {"cool": 11, "en": "SPOT ENEMY", "uk": "ПОЗНАЧИТИ ВОРОГА"},
  // Колір, тривалість і форма сигналу здібності.
  feedback: { rgb: '75,229,255', color: [0.22, 0.89, 1], duration: 740, shape: 'scan' },
  unavailable(p, gear) {
    return labelClassAbilities("AIM AT AN UNMARKED ENEMY", "НАВЕДІТЬ ПРИЦІЛ НА НЕПОЗНАЧЕНОГО ВОРОГА");
  },
  // Вибір цілі для здібності цього класу.
  plan(p, actors, see, gear) {
      return classTarget(p, actors, 40, true, (a) => !spotted(a, p.team), see);
  },
  // Зміна стану лише після успішного вибору цілі.
  apply(p, q, gear) {
      if (!Array.isArray(q.teamSpotTimers)) q.teamSpotTimers = [0, 0, 0, 0];
      q.teamSpotTimers[p.team] = 8;
      q.spottingTeam = p.team;
      q.spotTimeRemaining = 8;
      return 0;
  }
};
