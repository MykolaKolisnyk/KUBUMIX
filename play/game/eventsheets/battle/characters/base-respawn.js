// Базова логіка відродження.

'use strict';

// Відновлює гравця після смерті. Очищає тимчасові стани руху, здоров’я, перезарядки та спорядження, але не
// змінює налаштування профілю.
function respawn() {
  restoreLoot();
  let { x, y, z } = localSpawnPosition(player.team, player);
  resetPlayerMovement(player);
  Object.assign(player, {
    x,
    y,
    z,
    vy: 0,
    yaw: spawnYaw(player.team),
    pitch: 0,
    crouchAmount: 0,
    jumpHeld107: false,
    actorMotionState: null,
    actorSpreadState: null,
    actorRecoilState: null,
    hp: classDef.hp,
    armor: classDef.armor,
    dead: 0
  });
  cool = 0;
  recoil = 0;
  mag = [getLocalMagazineCapacity(0), getLocalMagazineCapacity(1)];
  reserve = [getLocalMagazineCapacity(0) * 4, sideAmmo(ownedEquipmentState.side).reserve];
  slot = 1;
  reload = 0;
  cancelAimOnEquip();
  const kit = getClassEquipmentKit(equipped);
  blocksLeft = kit.blocks;
  resetCombatSupplies();
  ownedEquipmentState.medkit = false;
  medCooldown = 0;
  grenadeLast = -Infinity;
  clearBattleNotices();
}
// Єдина точка входу для шкоди. Передає удар у конвеєр захисту й правил режиму, щоб різні джерела шкоди
