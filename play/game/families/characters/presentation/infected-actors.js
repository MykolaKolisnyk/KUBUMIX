// Зовнішність і поведінка заражених персонажів.

'use strict';

function zombiePalette(actor, P = {}) {
  const mode = P.zombieMode ?? modeIndex, survival = mode === 3;
  const cloth = survival ? [0.34, 0.30, 0.23] : [0.25, 0.31, 0.26];
  return {
    n: 0, skinVariant: 0, class167: 'assault', characterClassPaletteResolved: true,
    zombie: true, zombieMode: mode, zombieWounds: !survival,
    cloth, team: cloth, skin: survival ? [0.36, 0.45, 0.29] : [0.46, 0.61, 0.34],
    dark: [0.105, 0.12, 0.11], hair: [0.055, 0.052, 0.052],
    vest: cloth, helmet: cloth, helmetOn: false, vestOn: false,
    helmetType: 'none', vestType: 'none', corpseInfectedActors: !!P.corpseInfectedActors
  };
}
function zombieArmStyle(actor) {
  const P = zombiePalette(actor);
  return {skin: P.skin, shirt: P.cloth, arm: 0.275};
}
function zombieRig(p, P, emit, actor, type = 'KX12', detail = true) {
  drawClassVoxelBody(p, zombiePalette(actor, P), emit, false, false, type, undefined, detail);
}
function rigParts(p, P, emit, armed = false, preview = false, type = 'KX12', color, detail = true) {
  if (!P.zombie) return drawClassVoxelBody(p, P, emit, armed, preview, type, color, detail);
  return zombieRig(p, P, emit, actorEquipment, type, detail);
}
const priorZombieBody = createBody;
createBody = function (a) {
  const b = priorZombieBody(a), source = a.sourceMeshRuntime || a;
  if (source.zombie && b.localActorAppearance)
    b.localActorAppearance = zombiePalette(null, {zombieMode: modeIndex, corpseInfectedActors: true});
  return b;
};
