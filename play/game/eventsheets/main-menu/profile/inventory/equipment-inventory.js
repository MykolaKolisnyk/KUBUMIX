// Синхронізація вибору спорядження та інтерфейс інвентарю.
'use strict';

function syncSelectors() {
  normalizeEquipmentCatalog();
  for (let s of [
    $('class'),
    document.querySelector('.battleLayout-online-loadout select'),
    $('prepClass')
  ].filter(Boolean)) {
    s.replaceChildren(...ownedEquipmentState.primary.map((k) => new Option(primaryName(k), k)));
    s.value = equipped;
  }
}
new MutationObserver(() => {
  let s = $('prepClass');
  if (s && [...s.options].some((o) => !ownedEquipmentState.primary.includes(o.value))) syncSelectors();
}).observe($('modalBody'), { childList: true, subtree: true });
const classSelectEquipmentCatalog = $('class');
classSelectEquipmentCatalog.addEventListener('change', () => {
  if (!ownedEquipmentState.primary.includes(classSelectEquipmentCatalog.value))
    classSelectEquipmentCatalog.value = equipped;
  else {
    equipped = classSelectEquipmentCatalog.value;
    equippedSkin = activeFinish(equipped);
    saveLoadout();
    refreshProfile();
  }
});
const tabBar = $('inventoryTabs');
tabBar.querySelector('[data-slot="3"]').hidden = true;
tabBar.querySelector('[data-slot="5"]').textContent = "EQUIPMENT";
const workLink = buttonEquipmentCatalog('Weapon workshop', () =>
  openWeaponWork(inventorySlot === 2 ? selectedSide : inspected)
);
$('equipWeapon').after(workLink);
function inventoryRows() {
  if (inventorySlot === 1) return ownedEquipmentState.primary.map((k) => [k, primaryName(k), k === inspected]);
  if (inventorySlot === 2)
    return ownedEquipmentState.sidearms.map((k) => [k, sideCatalog[k].name, k === selectedSide]);
  if (inventorySlot === 6) return ownedEquipmentState.operators.map((i) => [i, outfits[i].name, i === previewOutfit]);
  if (inventorySlot === 4) return [[4, knifeLabel(knifeChoice, gameLanguage === 'uk'), true]];
  return [
    ...(ownedEquipmentState.helmet ? [['helmet', 'Combat helmet', true]] : []),
    ...(ownedEquipmentState.vest ? [['vest', 'Body armor', true]] : []),
    [
      'grenade',
      grenadeTypes.gx01[gameLanguage === 'uk' ? 'uk' : 'name'] + ' x' + ownedEquipmentState.grenades,
      false
    ]
  ];
}
renderArsenal = function () {
  normalizeEquipmentCatalog();
  for (let b of tabBar.children) b.classList.toggle('active', +b.dataset.slot === inventorySlot);
  let l = $('weaponList'),
    s = $('skinList'),
    stats = $('weaponStats'),
    equipBtn = $('equipWeapon');
  l.replaceChildren();
  s.replaceChildren();
  stats.replaceChildren();
  let isGun = inventorySlot === 1 || inventorySlot === 2,
    k = inventorySlot === 1 ? inspected : selectedSide,
    c = inventorySlot === 1 ? getPrimaryWeaponStats(k) : sideStats(k);
  for (let [id, name, active] of inventoryRows()) {
    let b = buttonEquipmentCatalog(name, () => {
      if (inventorySlot === 1) {
        inspected = id;
        inspectedSkin = activeFinish(id);
      } else if (inventorySlot === 2) {
        selectedSide = id;
        preview48State.delete($('weaponPreview'));
      } else if (inventorySlot === 6) previewOutfit = id;
      renderArsenal();
    });
    b.className = 'weaponitem' + (active ? ' active' : '');
    l.append(b);
  }
  $('weaponClass').textContent =
    inventorySlot === 1
      ? 'PRIMARY'
      : inventorySlot === 2
        ? 'SIDEARM'
        : inventorySlot === 6
          ? 'OPERATOR'
          : inventorySlot === 4
            ? 'MELEE'
            : 'EQUIPMENT';
  $('weaponName').textContent = isGun
    ? inventorySlot === 1
      ? primaryName(k)
      : c.name
    : inventorySlot === 6
      ? outfits[previewOutfit].name
      : inventorySlot === 4
        ? knifeLabel(knifeChoice, gameLanguage === 'uk')
        : "EQUIPMENT";
  s.hidden = !isGun;
  workLink.hidden = !isGun;
  equipBtn.hidden = false;
  equipBtn.disabled = false;
  equipBtn.textContent = "EQUIP";
  $('skinList').previousElementSibling.textContent = isGun ? "OWNED FINISHES" : "APPEARANCE";
  if (isGun) {
    for (let [title, val] of [
      ['Damage', c.dmg],
      ['Range', formatBlockDistance(c.range)],
      ['Magazine', inventorySlot === 1 ? c.cap : 12],
      ['Rate / min', Math.round(60 / c.rate)],
      [equipmentMobilityLabel(), formatEquipmentMobility(equipmentMobilitySpeed(inventorySlot === 1 ? 'primary' : 'side', k, equipped))]
    ]) {
      let a = nodeEquipmentCatalog('div', undefined, 'ui-equipmentCatalog-a-div');
      a.append(
        nodeEquipmentCatalog('small', title, 'ui-equipmentCatalog-a-small'),
        nodeEquipmentCatalog('strong', val, 'ui-equipmentCatalog-a-strong')
      );
      stats.append(a);
    }
    for (let [i, skin] of skins.entries()) {
      if (!ownsFinish(k, i)) continue;
      let b = buttonEquipmentCatalog(skin.name, () => {
        ownedEquipmentState.selected[k] = i;
        inspectedSkin = i;
        if (k === equipped) equippedSkin = i;
        renderArsenal();
      });
      b.className = 'skinitem' + (activeFinish(k) === i ? ' active' : '');
      s.append(b);
    }
    equipBtn.disabled = inventorySlot === 1 ? equipped === k : ownedEquipmentState.side === k;
    equipBtn.onclick = () => {
      if (inventorySlot === 1) {
        equipped = k;
        equippedSkin = activeFinish(k);
        syncSelectors();
      } else {
        ownedEquipmentState.side = k;
      }
      renderArsenal();
      refreshProfile();
    };
    $('equipStatus').textContent = equipBtn.disabled ? "EQUIPPED" : "READY TO EQUIP";
  } else if (inventorySlot === 6) {
    equipBtn.disabled = outfit === previewOutfit;
    equipBtn.onclick = () => {
      outfit = previewOutfit;
      accountStore.setItem('selected_outfit', String(outfit));
      renderArsenal();
      refreshProfile();
    };
    $('equipStatus').textContent = equipBtn.disabled ? "EQUIPPED" : "READY TO EQUIP";
  } else {
    if (inventorySlot === 4) {
      const a = nodeEquipmentCatalog('div', undefined, 'ui-equipmentCatalog-a-div');
      a.append(nodeEquipmentCatalog('small', equipmentMobilityLabel(), 'ui-equipmentCatalog-a-small'),
        nodeEquipmentCatalog('strong', formatEquipmentMobility(equipmentMobilitySpeed('knife', knifeChoice, equipped)), 'ui-equipmentCatalog-a-strong'));
      stats.append(a);
    }
    equipBtn.hidden = true;
    $('equipStatus').textContent =
      inventorySlot === 4 ? "ALWAYS EQUIPPED" : "GRENADES: G";
  }
};
