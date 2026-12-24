// Індикатори здоров'я та броні.

'use strict';
const healthHud = $('hp').parentElement,
  armorHud = $('armor').parentElement;
function makeVitalMeter(parent) {
  const box = document.createElement('span');
  box.className = 'vitalMeterSegments';
  box.setAttribute('role', 'meter');
  box.setAttribute('aria-valuemin', '0');
  box.setAttribute('aria-valuemax', '100');
  parent.append(box);
  return box;
}
const healthMeter = makeVitalMeter(healthHud),
  armorMeter = makeVitalMeter(armorHud),
  helmetMeter = makeVitalMeter(helmetHudIndicator);
function setVitalMeter(box, ratio, count, label) {
  ratio = vitalsRatio(ratio, 1);
  count = Math.max(0, Math.min(5, count | 0));
  // Без спорядження шкала прихована. Екіпіровані предмети мають 1–3 секції.
  const slots = count,
    color = vitalsColor(ratio),
    pct = Math.round(ratio * 100);
  const key = [ratio, count, label].join('|');
  if (box.vitalMeterRenderKey === key) return;
  box.vitalMeterRenderKey = key;
  if (box.children.length !== slots) {
    box.replaceChildren();
    for (let i = 0; i < slots; i++) {
      const cell = document.createElement('span'),
        fill = document.createElement('i');
      cell.append(fill);
      box.append(cell);
    }
  }
  box.style.setProperty('--vital-segment-fill', color);
  box.parentElement.style.setProperty('--vital-segment-fill', color);
  box.dataset.empty = String(pct === 0);
  box.setAttribute('aria-valuenow', String(pct));
  box.setAttribute('aria-label', label);
  if (box.title !== label) box.title = label;
  for (let i = 0; i < slots; i++)
    box.children[i].firstChild.style.width = Math.max(0, Math.min(1, ratio * slots - i)) * 100 + '%';
}
const vitalsHud = updateHUD;
updateHUD = function () {
  const result = vitalsHud();
  if (!player) return result;
  const p = player,
    uk = gameLanguage === 'uk';
  const hpMax = p.maxHp || classDef.hp || 100,
    hp = vitalsRatio(p.hp, hpMax);
  const vest = protectionId('vest', p.vestType, p.vest ?? p.armor > 0),
    vestMax = Math.round(classDef.armor * protectionCatalog.vest[vest].capacity),
    ar = vitalsRatio(p.armor, vestMax);
  const h = protectionId('helmet', p.helmetType, p.helmetIssued ?? p.helmet),
    helmet = protectionCatalog.helmet[h],
    old = netActive && netServer?.protectionDurability281 !== 1;
  const charges = old ? (h === 'heavy' ? 2 : h === 'none' ? 0 : 1) : helmet.charges;
  const left = p.helmet ? (Number.isFinite(p.helmetCharges) ? p.helmetCharges : charges) : 0,
    hr = vitalsRatio(left, charges);
  const vestIssued = vest !== 'none',
    helmetIssued = h !== 'none' && p.helmetIssued !== false;
  armorHud.hidden = !vestIssued;
  armorHud.dataset.depleted = String(vestIssued && ar <= 0);
  // Не повертаємо каску у HUD, якщо інший стан (спектатор/смерть) уже приховав її.
  helmetHudIndicator.hidden = helmetHudIndicator.hidden || !helmetIssued;
  const pct = (x) => Math.round(x * 100) + '%';
  setVitalMeter(healthMeter, hp, 5, (uk ? 'Здоров’я: ' : 'Health: ') + Math.ceil(p.hp) + '/' + hpMax);
  setVitalMeter(
    armorMeter,
    ar,
    protectionSegments(vest),
    (uk ? protectionCatalog.vest[vest].uk : protectionCatalog.vest[vest].en) +
      ': ' +
      Math.ceil(p.armor) +
      '/' +
      vestMax +
      ' — ' +
      pct(protectionCatalog.vest[vest].block) +
      ' ' +
      (uk ? 'поглинання' : 'absorption')
  );
  const title =
    (uk ? helmet.uk : helmet.en) +
    ': ' +
    pct(hr) +
    ' — ' +
    pct(helmet.block) +
    ' ' +
    (uk ? 'поглинання' : 'absorption');
  setVitalMeter(helmetMeter, hr, protectionSegments(h), title);
  if (helmetHudIndicator.title !== title) helmetHudIndicator.title = title;
  if (helmetHudIndicator.getAttribute('aria-label') !== title) helmetHudIndicator.setAttribute('aria-label', title);
  return result;
};
