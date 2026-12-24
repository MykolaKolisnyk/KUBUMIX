// Власні винятки поведінки цього типу об'єкта.
'use strict';
const vx90Behavior = {
  "damageForHit": function (zone, target, distance = 0) {
    const gun = 'VX90';
    if (gun === 'VX91' && !target?.zombie) {
      const protectedHead = zone === 'head' && target?.helmetCharges > 0,
        protectedBody =
          ['chest', 'abdomen', 'body', 'torso'].includes(zone) &&
          target?.vestType === 'heavy' &&
          target?.armor > 0;
      return protectedHead || protectedBody ? 99 : Math.max(100, Math.ceil((target?.hp || 100) / 0.55) + 2);
    }
    const base = this.damage * (gun === 'VX90' ? 1 : 1.1),
      range = this.range,
      fall = Math.max(0.7, 1 - (0.3 * Math.max(0, distance / range - 0.35)) / 0.65);
    if (target?.zombie && target.maxHp >= 3000)
      return gun === 'VX90' ? 600 : Math.round(base * (zone === 'head' ? 2 : 1));
    let d = Math.round(
      base * ({ head: 1.65, chest: 1, abdomen: 0.94, arm: 0.76, leg: 0.78 }[zone] || 1) * fall
    );
    if (gun === 'VX90' && ['head', 'chest'].includes(zone) && !(target?.armor > 0)) return 100;
    return Math.min(gun === 'VX90' ? 100 : 90, d);
  }
};
