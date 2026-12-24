// Єдина перевірка перед завантаженням мережевого бою або полігону.
'use strict';

let battlePreflight = null;
function cancelBattlePreflight() {
  const attempt = battlePreflight;
  battlePreflight = null;
  if (attempt?.token) window.gameLoading?.endMatch(attempt.token);
}
async function verifyBattleSelection(map, mode, range) {
  if (!range && (!Number.isInteger(mode) || !Number.isInteger(map) ||
      !mapsByGameMode[mode]?.includes(map) || !mapFileNames[map]))
    throw Error('Invalid mode/map selection');
  // Метадані лише обраної карти; кеш використає наступний екран loadBattle.
  await loadMapMetadata(range ? 'studio-range' : mapFileNames[map]);
}
async function startBattlePreflight(run, options) {
  if (resourceLoadingInProgress || battlePreflight) return;
  prepBusy = true;
  const attempt = {...options, token: window.gameLoading?.beginMatch(options.online)};
  battlePreflight = attempt;
  const current = () => battlePreflight === attempt;
  // Перевірку чинного дозволу повторюємо після асинхронного читання карти.
  const allowed = () => {
    if (!window.accountService?.signedIn) {
      if (attempt.online || attempt.range || state !== 'menu') menu();
      location.reload();
      return false;
    }
    // Не починаємо наступний бій з прогресом, який не можна безпечно записати.
    // Поточний бій не перериваємо, полігон не нараховує прогрес.
    if (!attempt.range && window.accountService?.progressSyncBlocked) {
      if (attempt.online || state !== 'menu') menu();
      else { cancelBattlePreflight(); prepBusy = false; }
      gameNotice(gameText(
        "CONFLICTING PROGRESS IS NOT SAVED. SIGN IN AGAIN BEFORE STARTING ANOTHER MATCH.",
        "КОНФЛІКТНИЙ ПРОГРЕС НЕ ЗБЕРЕЖЕНО. УВІЙДІТЬ ДО АКАУНТА ПОВТОРНО ПЕРЕД НАСТУПНИМ БОЄМ."
      ));
      return false;
    }
    if (window.gameMaintenance && !window.gameMaintenance.allowNewMatch()) {
      if (attempt.online || attempt.range || state !== 'menu') menu();
      return false;
    }
    return true;
  };
  try {
    unlockAudio();
    // Спільний фірмовий індикатор має з'явитися, але немає мінімального часу очікування.
    await waitForPaint();
    if (!current() || !allowed()) return;
    await verifyBattleSelection(attempt.map, attempt.mode, attempt.range);
    if (!current() || !allowed()) return;
    mapIndex = attempt.map;
    modeIndex = attempt.mode;
    // Передача другій фазі без проміжного кадру меню. loadBattle сам знімає індикатор.
    battlePreflight = null;
    return loadBattle(run, attempt.online, !!attempt.autoDeploy, attempt.online ? attempt.retry : null);
  } catch (error) {
    if (!current()) return;
    console.error('Battle preflight:', error);
    window.lastBattleLoadError = {stage: attempt.online ? 'ONLINE_PREFLIGHT' : 'RANGE_PREFLIGHT',
      message: String(error?.message || error)};
    // Після збою онлайн-з'єднання/полігона повертаємо весь стан у меню.
    if (attempt.online || attempt.range || state !== 'menu') menu();
    const uk = gameLanguage === 'uk';
    showGameError(uk ? 'Помилка підготовки бою' : 'Battle preparation error',
      uk ? 'Не вдалося перевірити карту або режим. Спробуйте ще раз.'
         : 'Could not verify the map or game mode. Try again.', attempt.retry);
  } finally {
    if (current()) {
      cancelBattlePreflight();
      prepBusy = false;
    }
  }
}
function startRangePreflight(run) {
  const range = studioRangeSession;
  if (!range || modeIndex !== TRAINING_MODE_ID) return false;
  const retry = () => startStudioRange(range.kind, range.k, range.look, range.onReturn, range.onEnter);
  return startBattlePreflight(run, {online: false, map: mapIndex, mode: modeIndex, range, retry});
}
