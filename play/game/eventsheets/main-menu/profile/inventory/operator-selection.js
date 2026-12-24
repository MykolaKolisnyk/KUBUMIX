// Каталог зовнішнього вигляду операторів і вибір у профілі.

'use strict';

let fallenView;
const outfits = [
  { name: 'Ranger', c: [0.33, 0.39, 0.29], helmet: [0.19, 0.23, 0.16], type: 0 },
  { name: 'Arctic', c: [0.72, 0.77, 0.79], helmet: [0.4, 0.49, 0.55], type: 1 },
  { name: 'Ghost', c: [0.16, 0.19, 0.23], helmet: [0.08, 0.1, 0.12], type: 2 },
  { name: 'Sapper', c: [0.49, 0.36, 0.21], helmet: [0.35, 0.27, 0.16], type: 3 },
  { name: 'Medic', c: [0.65, 0.68, 0.62], helmet: [0.32, 0.39, 0.34], type: 4 },
  { name: 'Woodland', c: [0.25, 0.36, 0.19], helmet: [0.29, 0.36, 0.17], type: 5 },
  { name: 'Night ops', c: [0.15, 0.21, 0.3], helmet: [0.12, 0.15, 0.24], type: 6 },
  { name: 'Desert ops', c: [0.67, 0.52, 0.31], helmet: [0.52, 0.4, 0.24], type: 7 },
  { name: 'Rescue', c: [0.7, 0.36, 0.13], helmet: [0.88, 0.57, 0.18], type: 8 },
  { name: 'Frost Patrol', c: [0.76, 0.8, 0.84], helmet: [0.32, 0.38, 0.43], type: 9 },
  { name: 'Urban Sentinel', c: [0.12, 0.15, 0.18], helmet: [0.16, 0.2, 0.23], type: 10 },
  { 'name': 'Thunder', 'c': [0.26, 0.29, 0.31], 'helmet': [0.21, 0.24, 0.27], 'type': 11 },
  { 'name': 'Phantom', 'c': [0.13, 0.18, 0.19], 'helmet': [0.12, 0.15, 0.17], 'type': 12 },
  { 'name': 'Guardian', 'c': [0.61, 0.66, 0.65], 'helmet': [0.35, 0.44, 0.45], 'type': 13 },
  { 'name': 'Smith', 'c': [0.49, 0.36, 0.23], 'helmet': [0.26, 0.24, 0.2], 'type': 14 },
  { 'name': 'Bastion', 'c': [0.2, 0.22, 0.27], 'helmet': [0.15, 0.17, 0.23], 'type': 15 },
  { 'name': 'Wolf', 'c': [0.28, 0.39, 0.2], 'helmet': [0.15, 0.23, 0.12], 'type': 16 },
  { 'name': 'Mirage', 'c': [0.68, 0.56, 0.36], 'helmet': [0.36, 0.28, 0.16], 'type': 17 },
  { 'name': 'Polar', 'c': [0.81, 0.84, 0.85], 'helmet': [0.41, 0.49, 0.52], 'type': 18 },
  { 'name': 'Storm', 'c': [0.42, 0.46, 0.48], 'helmet': [0.22, 0.25, 0.27], 'type': 19 },
  { 'name': 'Titan', 'c': [0.13, 0.16, 0.2], 'helmet': [0.07, 0.1, 0.13], 'type': 20 },
  { 'name': 'Commander', 'c': [0.055, 0.055, 0.055], 'helmet': [0.045, 0.045, 0.045], 'type': 21 },
  { 'name': 'Pumpkin Raider', 'c': [0.85, 0.31, 0.055], 'helmet': [0.15, 0.09, 0.06], 'type': 22 },
  { 'name': 'Night Spirit', 'c': [0.22, 0.18, 0.35], 'helmet': [0.08, 0.07, 0.16], 'type': 23 },
  { 'name': 'Field Alchemist', 'c': [0.38, 0.48, 0.14], 'helmet': [0.17, 0.12, 0.28], 'type': 24 },
  { 'name': 'Shadow Mechanic', 'c': [0.38, 0.22, 0.15], 'helmet': [0.1, 0.08, 0.12], 'type': 25 },
  { 'name': 'Grave Sentinel', 'c': [0.13, 0.15, 0.2], 'helmet': [0.065, 0.07, 0.09], 'type': 26 },
  { 'name': 'Ice Assault', 'c': [0.78, 0.14, 0.18], 'helmet': [0.43, 0.09, 0.1], 'type': 27 },
  { 'name': 'Winter Shadow', 'c': [0.2, 0.51, 0.66], 'helmet': [0.07, 0.2, 0.34], 'type': 28 },
  { 'name': 'Snow Rescuer', 'c': [0.78, 0.82, 0.83], 'helmet': [0.64, 0.13, 0.18], 'type': 29 },
  { 'name': 'Frost Mechanic', 'c': [0.16, 0.52, 0.31], 'helmet': [0.11, 0.28, 0.18], 'type': 30 },
  { 'name': 'Polar Guard', 'c': [0.19, 0.27, 0.5], 'helmet': [0.09, 0.15, 0.29], 'type': 31 },
  // Операторки магазину: окремий ID і клас, без зміни бойових характеристик.
  {"name":"Valkyrie","c":[0.27,0.34,0.28],"helmet":[0.18,0.22,0.19],"type":32},
  {"name":"Raven","c":[0.18,0.24,0.23],"helmet":[0.115,0.16,0.17],"type":33},
  {"name":"Sable","c":[0.61,0.66,0.63],"helmet":[0.29,0.35,0.34],"type":34},
  {"name":"Ember","c":[0.48,0.38,0.25],"helmet":[0.27,0.21,0.16],"type":35},
  {"name":"Aegis","c":[0.25,0.29,0.33],"helmet":[0.15,0.18,0.23],"type":36}
];
let outfit = 0,
  previewOutfit = 0;
try {
  outfit = clamp(+accountStore.getItem('selected_outfit') || 0, 0, outfits.length - 1);
} catch {}
previewOutfit = outfit;
const prevArsenal = renderArsenal;
renderArsenal = function () {
  if (inventorySlot !== 6) {
    $('skinList').hidden = false;
    $('equipWeapon').textContent = "EQUIP";
    $('equipWeapon').onclick = equipGun;
    return prevArsenal();
  }
  for (let b of $('inventoryTabs').querySelectorAll('button'))
    b.classList.toggle('active', +b.dataset.slot === 6);
  $('weaponList').replaceChildren();
  for (let [i, o] of outfits.entries()) {
    let b = document.createElement('button');
    b.className = 'weaponitem' + (i === previewOutfit ? ' active' : '');
    let sw = document.createElement('i');
    sw.className = 'outfitSwatch';
    sw.style.background = rgb(o.c);
    let t = uiElement('span', 'ui-playerClient-t-span');
    t.textContent = o.name;
    b.append(sw, t);
    b.onclick = () => {
      previewOutfit = i;
      renderArsenal();
    };
    $('weaponList').append(b);
  }
  $('weaponClass').textContent = "OPERATORS";
  $('weaponName').textContent = outfits[previewOutfit].name;
  $('weaponStats').replaceChildren();
  $('skinList').hidden = true;
  $('equipWeapon').disabled = false;
  $('equipWeapon').textContent = "EQUIP";
  $('equipWeapon').onclick = () => {
    outfit = previewOutfit;
    try {
      accountStore.setItem('selected_outfit', String(outfit));
    } catch {}
    renderArsenal();
    $('equipStatus').textContent = "LOADOUT SAVED";
  };
  $('equipStatus').textContent = previewOutfit === outfit ? "EQUIPPED" : '';
};
const equipGun = $('equipWeapon').onclick;
