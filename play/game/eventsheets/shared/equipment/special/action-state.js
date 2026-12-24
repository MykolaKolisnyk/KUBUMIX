// Стан спеціальної дії, підтвердження від сервера та повідомлення.
'use strict';

// Синхронізація спеціальних дій, підготовка й попередній перегляд встановлення мін.

let minePlacementAction = null;
let specialAction = null,
  specialActionSerial = 0,
  supportsSpecialActions = false;
const specialNetworkHandler = handleNet;
handleNet = function (m) {
  if (m.type === 'joined') supportsSpecialActions = m.specialEquipmentProtocol === 1;
  if (m.type === 'specialAck266' && netActive) {
    handleSpecialActionEvent(m.event || {});
    return;
  }
  return specialNetworkHandler(m);
};
function handleSpecialActionEvent(e) {
  if (e.type !== 'specialActionReady' && e.type !== 'specialActionResult') return false;
  const a = specialAction;
  if (
    a &&
    e.target === myId &&
    e.actionId === a.id &&
    e.spawn === a.life &&
    (e.round == null || e.round === a.round) &&
    a.waitType === e.type
  )
    a.resolve?.(e);
  return true;
}
function awaitSpecialAction(a, type, packet) {
  return new Promise((resolve) => {
    a.waitType = type;
    const timer = setTimeout(() => {
      a.resolve = null;
      resolve(null);
    }, type === 'specialActionResult' && netServer?.official && !shopEconomy.hasReservedBattleStock() ? 6500 : 3000);
    a.resolve = (e) => {
      clearTimeout(timer);
      a.resolve = null;
      resolve(e);
    };
    send(packet);
  });
}
function specialActionNotice(reason) {
  const uk = gameLanguage === 'uk';
  notice(
    reason === 'roof'
      ? uk
        ? 'Для міномета потрібне відкрите небо'
        : 'Mortar requires open sky'
      : reason === 'placement'
        ? uk
          ? 'Немає вільної поверхні або напрям заблоковано'
          : 'No clear placement or launch path'
        : reason === 'timeout'
          ? uk
            ? 'Сервер не підтвердив дію'
            : 'Server did not confirm the action'
          : reason === 'ammo'
            ? uk
              ? 'Набої вибраного спорядження вичерпано'
              : 'Selected equipment is out of ammunition'
            : reason === 'reload'
              ? uk
                ? 'Зачекайте завершення перезаряджання'
                : 'Wait for reload to finish'
              : reason === 'stance'
                ? uk
                  ? 'Для міномета потрібно присісти'
                  : 'Crouch to use the mortar'
                : reason === 'inventory'
                  ? uk
                    ? 'Не вдалося використати предмет з інвентарю'
                    : 'Could not consume the inventory item'
                  : uk
                    ? 'Спорядження зараз недоступне'
                    : 'Equipment is currently unavailable',
    1.8
  );
}
