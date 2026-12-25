// З’єднання, обмін пакетами, приймання та контроль навантаження каналу.

'use strict';

// KUBUMIX: адреса і політика авторизації належать грі, а не транспортному механізму.
function relayURL() { return 'wss://kubumix-server.onrender.com/ws'; }

// Створення з’єднань, очікування транспорту, локальна вкладка та завершення сеансу.

function createServerConnection(serverContext) {
  function newPeer(id) {
    if (!window.accountService?.signedIn) throw Error('Account verification required');
    return new RelayConnection(
      id || (serverContext.relayClientIdentifier ??= 'client-' + relayToken()), relayURL(), {
        register: (ws, clientId) => window.accountService?.registerOfficialRelay(ws, clientId),
        acceptRegistered: message => message.release === GAME_VERSION && (window.accountService?.isGuest ? message.guestVerified782 === true : message.accountVerified326 === true),
        maintenance: value => window.gameMaintenance?.apply(value),
        rejectJoin: value => window.gameMaintenance?.rejectJoin(value)
      }
    );
  }

  function waitPeer(p) {
      if (p.open) return Promise.resolve(p.id);
      return new Promise((ok, fail) => {
        let done = false,
          t;
        const finish = (err, id) => {
          if (done) return;
          done = true;
          clearTimeout(t);
          serverContext.pendingPeerWaits.delete(p);
          p.off?.('open', opened);
          p.off?.('error', failed);
          p.off?.('disconnected', disconnected);
          err ? fail(err) : ok(id);
        };
        const opened = (id) => finish(null, id),
          failed = (e) => {
            if (e.type !== 'peer-unavailable') finish(e);
          },
          disconnected = () => finish(Error('Signaling disconnected'));
        serverContext.pendingPeerWaits.set(p, () => finish(Error('Cancelled')));
        t = setTimeout(() => finish(Error('Signaling service did not respond')), serverContext.RELAY_CONNECT_TIMEOUT);
        p.on('open', opened);
        p.on('error', failed);
        p.on('disconnected', disconnected);
      });
    }

  function retryConnection(e, delay) {
      clearTimeout(serverContext.relayRetryTimer);
      serverContext.relayRetryTimer = setTimeout(
        () => {
          serverContext.relayRetryTimer = null;
          if (
            e === serverContext.epoch &&
            serverDirectoryVisible() &&
            !serverContext.joining &&
            !serverContext.peer?.open &&
            (typeof navigator === 'undefined' || navigator.onLine !== false)
          )
            connectList();
        },
        Math.round(delay * (0.85 + Math.random() * 0.3))
      );
    }

  function shutdown() {
      if (serverContext.shuttingDown) return;
      serverContext.shuttingDown = true;
      try {
        serverContext.relayConnectionState = 'idle';
        serverContext.setDirectory('idle');
        serverContext.relayDirectoryPendingUntil = 0;
        serverContext.lastScan = -Infinity;
        rankedOnline = false;
        serverContext.epoch++;
        clearTimeout(serverContext.relayRetryTimer);
        serverContext.relayRetryTimer = null;
        clearTimeout(serverContext.directoryRequestTrigger);
        for (const cancel of [...serverContext.pendingPeerWaits.values()]) cancel();
        serverContext.joinFailureReason?.fail(Error('Cancelled'));
        serverContext.joinFailureReason = null;
        clearInterval(serverContext.watchdog);
        serverContext.watchdog = null;
        serverContext.lastStateAt = 0;
        clearInterval(serverContext.inputTimer);
        serverContext.inputTimer = null;
        serverContext.joining = false;
        serverContext.joinPreparationState = null;
        let oldLink = serverContext.link,
          oldPeer = serverContext.peer;
        serverContext.link = null;
        serverContext.peer = null;
        oldLink?.close();
        if (oldPeer?.relay136 && oldPeer.ws && oldPeer.ws.readyState !== 3) {
          serverContext.isRelayClosing = new Promise(resolve => {
            const timer = setTimeout(resolve, 1600);
            oldPeer.ws.addEventListener('close', () => { clearTimeout(timer); resolve(); }, { once: true });
          });
        }
        oldPeer?.destroy();
        socket = null;
        servers = [];
        chosen = null;
        netPing = null;
      } finally {
        serverContext.shuttingDown = false;
      }
    }

  function getConnectionStatus() {
    return serverContext.peer?.open ? 'Online' : 'Offline';
  }
  return { newPeer, waitPeer, retryConnection, shutdown, getConnectionStatus };
}

// Ідентифікація мережевих учасників, приймання пакетів, доставка та контроль навантаження.

function createServerPacketHandler(serverContext) {
  const playerRows = snapshotCodec.createPlayerRowDecoder();
  async function emit(m) {
      // Асинхронне завантаження належить лише тому сеансу, який прийняв пакет.
      const packetEpoch = serverContext.epoch;
      if (serverContext.joinPreparationState) {
        const queue = serverContext.joinPreparationState.packets;
        // Зберігаємо всі знімки з подіями; для послідовних порожніх станів досить останнього.
        const previous = queue[queue.length - 1];
        if (m?.type === 'state' && previous?.type === 'state' && !m.events?.length && !previous.events?.length && !m.ended && !previous.ended && !Object.hasOwn(previous, 'playerRowsKeyframe') && !Object.hasOwn(m, 'playerRowsKeyframe') && m.round === previous.round)
          queue[queue.length - 1] = m;
        else if (queue.length < 1024) queue.push(m);
        else serverContext.joinPreparationState.overflow = true;
        return;
      }
      if (!m || typeof m.type !== 'string') {
        serverContext.invalidSnapshotCount++;
        return;
      }
      if (m.type === 'joined') {
        playerRows.reset();
        serverContext.receivedSnapshotSequence =
          serverContext.receivedSnapshotCount =
          serverContext.skippedSnapshotCount =
          serverContext.staleSnapshotCount =
          serverContext.invalidSnapshotCount =
          serverContext.snapshotFailureCount =
            0;
        pingAt = 0;
      }
      const decodeStarted = m.type === 'state' ? performance.now() : null;
      let preparedRounds = null;
      if (m?.type === 'state' && (Object.hasOwn(m, 'dynamicPlayerRows') || Object.hasOwn(m, 'fixedPlayerRows') || Object.hasOwn(m, 'playerRowsDelta') || Object.hasOwn(m, 'playerRowsKeyframe'))) {
        m = playerRows.decode(m);
        if (!m) {
          serverContext.invalidSnapshotCount++;
          return;
        }
      }
      if (m?.type === 'state') {
        if (!netActive) return;
        const valid = validBattleSnapshot(m, myId, serverRound, serverContext.receivedSnapshotSequence);
        if (valid !== 'ok') {
          if (valid === 'stale') serverContext.staleSnapshotCount++;
          else serverContext.invalidSnapshotCount++;
          return;
        }
        // Не застосовуємо часткову зміну світу чи некоректне структурне оновлення. Перевіряємо до підтвердження послідовності й оновлення гравців та подій.
        try {
          preparedRounds = prepareSnapshotTerrain(m.events, N, H, blocks.length, blockCatalog.length);
        } catch {
          serverContext.invalidSnapshotCount++;
          return;
        }
      }
      if (m?.type === 'state' && Number.isSafeInteger(m.snapshotSequence)) {
        const seq = m.snapshotSequence;
        if (seq <= serverContext.receivedSnapshotSequence) {
          serverContext.staleSnapshotCount++;
          discardRoundWorlds(preparedRounds);
          return;
        }
        if (serverContext.receivedSnapshotSequence) serverContext.skippedSnapshotCount += seq - serverContext.receivedSnapshotSequence - 1;
        serverContext.receivedSnapshotSequence = seq;
        serverContext.receivedSnapshotCount++;
      }
      try {
        if (m.type === 'joined' && !mapsByGameMode[m.room?.mode]?.includes(m.room?.map))
          throw Error('Map is not assigned to this game mode');
        if (m.type === 'joined') {
          const preparation = { packets: [], overflow: false, epoch: serverContext.epoch };
          serverContext.joinPreparationState = preparation;
          let prepared;
          try {
            if (serverContext.peer?.relay136) serverContext.peer.unlist?.();
            prepared = await handleNet(m);
          } finally {
            if (serverContext.joinPreparationState === preparation) serverContext.joinPreparationState = null;
          }
          if (preparation.epoch !== serverContext.epoch || !netActive) return false;
          // Успішна підготовка є обов'язковою: не залишаємо видимий матч без
          // heartbeat, якщо якась обгортка знову втратить Promise/результат.
          if (prepared !== true) throw Error('Match preparation did not complete');
          if (preparation.overflow) throw Error('Match preparation packet queue exceeded');
          for (const packet of preparation.packets) {
            if (preparation.epoch !== serverContext.epoch || !netActive) return false;
            await emit(packet);
          }
          // Останній пакет теж міг завершити сеанс; не запускаємо старі таймери.
          if (packetEpoch !== serverContext.epoch || !netActive) return false;
        } else {
          const applyStarted = m.type === 'state' ? performance.now() : null;
          handleNet(m);
          if (applyStarted !== null && typeof sampleSnapshotProcessing === 'function')
            sampleSnapshotProcessing(applyStarted - decodeStarted, performance.now() - applyStarted);
        }
        if (m.type === 'state' || m.type === 'joined') {
          serverContext.lastStateAt = performance.now();
          serverContext.snapshotFailureCount = 0;
        }
        if (m.type === 'joined') {
          clearInterval(serverContext.watchdog);
          serverContext.watchdog = setInterval(() => {
            if (!netActive || document.hidden) return;
            let age = performance.now() - serverContext.lastStateAt;
            if (age > 50000) {
              const retry = serverContext.makeServerRetry(netServer);
              netActive = false;
              serverContext.shutdown();
              menu();
              if (onlineSelected) connectList();
              showGameError(
                serverContext.translateServerText("CONNECTION LOST", "З’ЄДНАННЯ ВТРАЧЕНО"),
                serverContext.translateServerText(
                  "HOST IS NOT RESPONDING. TRY JOINING AGAIN.",
                  "СЕРВЕР НЕ ВІДПОВІДАЄ. СПРОБУЙТЕ ПІДКЛЮЧИТИСЯ ПОВТОРНО."
                ),
                retry
              );
            } else if (age > 5000) $('netHud').textContent = "WAITING FOR HOST…";
          }, 1000);
          clearInterval(serverContext.inputTimer);
          serverContext.inputTimer = setInterval(() => {
            if (!document.hidden) serverContext.sendClientInput();
          }, 33);
          return true;
        }
      } catch (e) {
        // Запізніла помилка скасованої підготовки не стосується нового матчу.
        if (packetEpoch !== serverContext.epoch) return false;
        console.error(e);
        status('Synchronization error: ' + e.message);
        if (m.type === 'joined' || (m.type === 'state' && ++serverContext.snapshotFailureCount >= 3)) {
          window.lastBattleLoadError = { stage: 'SYNC', message: String(e?.message || e) };
          const retry = serverContext.makeServerRetry(m.room || netServer);
          netActive = false;
          serverContext.shutdown();
          menu();
          if (onlineSelected) connectList();
          showGameError(
            serverContext.translateServerText("LOADING ERROR", "ПОМИЛКА ЗАВАНТАЖЕННЯ"),
            serverContext.translateServerText("COULD NOT START THE BATTLE. STAGE: SYNC", "НЕ ВДАЛОСЯ ЗАПУСТИТИ БІЙ. КОД ЕТАПУ: SYNC"),
            retry
          );
        }
      } finally {
        // Звільняємо підготовлені, але не застосовані світи навіть при помилці обробника.
        discardRoundWorlds(preparedRounds);
      }
    }

  function sendClientInput() {
      if (!netActive || !player) return;
      sampleOnlinePing();
      send(inputPacket(netEnded || !isMovementInputFocused()));
      reloadRequested = false;
    }

  function runBackgroundNetwork(now) {
      // У видимій вкладці працює лише штатний 33-мс інтервал.
      // Не надсилаємо фонові пакети після завершення сеансу.
      if (document.hidden && netActive && player && serverContext.inputTimer !== null &&
          now - serverContext.lastBackgroundInputTime >= 30) {
        serverContext.lastBackgroundInputTime = now;
        serverContext.sendClientInput();
      }
    }

  // Незмінний список полів: не створюємо масив на кожному input.
  const repeatInputKeys = [
    'autoReload', 'f', 's', 'slot', 'run', 'jump', 'crouch', 'fire',
    'alt', 'inputIdle', 'inputBlocked', 'round', 'spawnSequence', 'firePressSequence'
  ];
  function repeatInput(a, b) {
      return (
        a &&
        b &&
        a.type === 'input' &&
        b.type === 'input' &&
        !a.ability95 &&
        !b.ability95 &&
        !a.tap &&
        !b.tap &&
        !a.reload &&
        !b.reload &&
        // Спочатку дешеві порівняння. Перевірка допустимих полів
        // залишається обов'язковою для всіх потенційних повторів.
        repeatInputKeys.every((k) => a[k] === b[k]) &&
        Object.keys(a).every((k) => serverContext.inputPacketFields.has(k)) &&
        Object.keys(b).every((k) => serverContext.inputPacketFields.has(k))
      );
    }

  // Обчислюємо кут лише у гілках, де він впливає на рішення про відправлення.
  function sameInputAim(previous, next) {
    return Math.abs(Math.atan2(Math.sin(next.yaw - previous.yaw), Math.cos(next.yaw - previous.yaw))) < 0.002 &&
      Math.abs(next.pitch - previous.pitch) < 0.002;
  }
  function shouldSkipRepeatedInput(previous, next, queuedBytes, elapsed, now = performance.now()) {
      if (!serverContext.repeatInput(previous, next)) return false;
      // Після негайної зміни клавіші найближчий heartbeat може дублювати її.
      // Лише точний повтор до 24 мс; зміни прицілу, зупинка, tap та reload не затримуються.
      if (elapsed >= 0 && elapsed < 24 && next.yaw === previous.yaw && next.pitch === previous.pitch)
        return true;
      // Зміни керування, постріли-натискання, перезаряджання та здібності
      // вже виключені repeatInput. Хост утримує рух 400 мс, але fire лише 150 мс.
      const heldAction = next.fire || next.jump || next.alt;
      const moving = !!(next.f || next.s);
      if (queuedBytes > 65536) return elapsed < (next.fire || moving ? 120 : sameInputAim(previous, next) ? 250 : 120);
      if (queuedBytes > 16384) return elapsed < (next.fire || moving ? 90 : 120);
      // Раніше реагуємо на зростання черги, не затримуючи нові команди.
      if (queuedBytes > 4096 && !heldAction)
        return elapsed < (moving ? 66 : sameInputAim(previous, next) ? 120 : queuedBytes > 8192 ? 90 : 60);
      // Незмінне утримання вогню: сервер v337 сам стріляє за cooldown (60 Гц)
      // і скидає fire після 150 мс без нового input. Лише у здоровому каналі
      // з точнісінько тим самим прицілом та нерухомим гравцем пропускаємо
      // один 33-мс пакет; рух, зміни керування та tap передаються відразу.
      if (queuedBytes === 0 && netServer?.official === true && netServer.serverRelease === GAME_VERSION &&
          next.fire === true && (next.slot === 1 || next.slot === 2) &&
          !moving && !next.run && !next.jump && !next.inputIdle && !next.inputBlocked &&
          next.firePressSequence > 0 && Number.isFinite(next.yaw) && Number.isFinite(next.pitch) &&
          next.yaw === previous.yaw && next.pitch === previous.pitch &&
          movementPrediction.snap && !movementPrediction.stalled &&
          movementPrediction.interval <= 60 && movementPrediction.jitter <= 20 &&
          now >= movementPrediction.packetAt && now - movementPrediction.packetAt <= 100)
        return elapsed >= 0 && elapsed < 60;
      if (heldAction) return false;
      // У справному каналі не пропускаємо навіть малу зміну кута під час руху.
      // Рух надсилаємо кожні 33 мс у здоровому каналі: запас до timeout без довгого heartbeat.
      if (next.f || next.s)
        return false;
      return elapsed < 100 && sameInputAim(previous, next);
    }

  const send = function (m) {
      if (m.type === 'list') return serverContext.scan();
      if (serverContext.link?.open)
        try {
          const q = serverContext.link.dataChannel?.bufferedAmount || 0;
          if (serverContext.lastInputConnection !== serverContext.link) {
            serverContext.lastInputConnection = serverContext.link;
            serverContext.lastSentInput = null;
            serverContext.lastInputAt = 0;
          }
          const now = performance.now();
          // Від'єднання при критичному переповненні має пріоритет навіть для повторного input.
          if (q > 4 * 1024 * 1024) {
            if (m.type === 'input' && typeof sampleNetworkQueue === 'function') sampleNetworkQueue(q);
            serverContext.link.close(true, { source: 'send-queue', bufferedBytes: q });
            return;
          }
          const skip = serverContext.shouldSkipRepeatedInput(serverContext.lastSentInput, m, q, now - serverContext.lastInputAt, now);
          if (m.type === 'input' && typeof sampleNetworkQueue === 'function') sampleNetworkQueue(q, skip);
          if (skip) {
            sentPose.delete(m.inputCommandSequence);
            return;
          }
          serverContext.link.send(m);
          if (m.type === 'input') {
            if (typeof sampleSentNetworkInput === 'function') sampleSentNetworkInput(now, m);
            serverContext.lastSentInput = m;
            serverContext.lastInputAt = now;
          }
        } catch {
          serverContext.link?.close(true, { source: 'send-error' });
        }
    };
  return { emit, sendClientInput, runBackgroundNetwork, repeatInput, shouldSkipRepeatedInput, send };
}
