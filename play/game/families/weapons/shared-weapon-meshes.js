// Спільні деталі геометрії зброї.

'use strict';

// Геометрію і хват визначає власний weapon.js кожної моделі.
const specs = weaponMeshSpecs();
Object.assign(grips, weaponGripStage('model'));

const geom = new WeakMap(),
  geomOld = previewGeometry;
previewGeometry = function (actor, model, ...rest) {
  if (actor || !model) return geomOld(actor, model, ...rest);
  let g = geom.get(model);
  if (!g) {
    g = geomOld(false, model, ...rest);
    geom.set(model, g);
  }
  return g;
};


let compactActorGeometry = false;

// Воксельний переріз моделі першої особи.
function firstPersonArmFit(palm, tip = 0.092, neutralDepth = null, width = 0.26, fov = 70) {
  tip = Math.max(0.035, Math.min(0.092, tip));
  const angle = fov;
  const fovScale =
    Math.tan((Math.max(55, Math.min(90, angle)) * Math.PI) / 360) / Math.tan((70 * Math.PI) / 360);
  return {
    uniform: true,
    textureScale: fovScale,
    width: width * fovScale,
    depth: width * 0.94 * fovScale,
    back: (0.187 - tip) * fovScale,
    tip: tip * fovScale,
    viewCorrection: Number.isFinite(neutralDepth) ? Math.min(1.75, Math.max(0.6, neutralDepth / 0.83)) : 1
  };
}
// Контактну геометрію надає авторський GLB шаблону рук.
let voxelArmProfile = null;

function paintedSkinShapeKey(base, part, variant = 0) {
  return (
    (part === 'glove' ? 'worldGlovePaint507_' : part === 'boot' ? 'boot177Paint507_' : 'paintedUniform507_') +
    base +
    '_' +
    part +
    '_' +
    variant
  );
}
function paintedSkinShape(base) {
  return base;
}
// Геометрію рук встановлює model-first-person.js до рендеру гри.
function continuousVoxelArm() {
  return null;
}

meshPreviewCache.clear();
const oldArsenal = renderArsenal;
renderArsenal = function () {
  oldArsenal();
  const c = $('weaponPreview');
  preview48State.delete(c);
  c.dataset.rendered = '0';
};

let equipmentSharedWeaponMeshes = null;
// Контейнери заповнюються готовими GLB до запуску меню.
const equipMeshes = { helmet: [], vest: [], grenade: [] };

const invSharedWeaponMeshes = renderArsenal;
renderArsenal = function () {
  invSharedWeaponMeshes();
  if (inventorySlot !== 5) return;
  let items = inventoryRows();
  if (!items.some((a) => a[0] === equipmentSharedWeaponMeshes))
    equipmentSharedWeaponMeshes = items[0]?.[0] ?? 'grenade';
  let selected = items.find((a) => a[0] === equipmentSharedWeaponMeshes);
  $('weaponName').textContent = selected?.[1] || "EQUIPMENT";
  [...$('weaponList').children].forEach((b, i) => {
    b.classList.toggle('active', items[i][0] === equipmentSharedWeaponMeshes);
    b.onclick = () => {
      equipmentSharedWeaponMeshes = items[i][0];
      renderArsenal();
    };
  });
};
