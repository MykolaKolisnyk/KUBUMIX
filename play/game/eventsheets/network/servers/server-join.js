// Вхід, створення хоста, повторне підключення і підготовка до матчу.

'use strict';

function createServerJoin(serverContext) {
  function remoteJoin(r, m, e) {
      return new Promise((resolve, reject) => {
        let c,
          done = false,
          t;
        const fail = (err) => {
          if (done) return;
          done = true;
          clearTimeout(t);
          if (serverContext.joinFailureReason?.fail === fail) serverContext.joinFailureReason = null;
          c?.close();
          reject(err);
        };
        const recoverUnexpectedSync = (err) => {
          // Відхилений Promise обробника пакета не повинен залишити вхід
          // назавжди незавершеним або зупинити новий, уже інший сеанс.
          if (e !== serverContext.epoch || serverContext.link !== c) return;
          window.lastBattleLoadError = {stage:'SYNC', message:String(err?.message || err)};
          console.error('KUBUMIX unexpected match synchronization failure', err);
          netActive = false;
          serverContext.shutdown();
          menu();
          if (onlineSelected) connectList();
          showGameError(
            serverContext.translateServerText("LOADING ERROR", "ПОМИЛКА ЗАВАНТАЖЕННЯ"),
            serverContext.translateServerText(
              "COULD NOT START OR SYNCHRONIZE THE BATTLE. TRY JOINING AGAIN.",
              "НЕ ВДАЛОСЯ ЗАПУСТИТИ АБО СИНХРОНІЗУВАТИ БІЙ. СПРОБУЙТЕ ПІДКЛЮЧИТИСЯ ПОВТОРНО."
            ),
            () => serverContext.retryServer(r)
          );
        };
        try {
          c = serverContext.peer.connect(r.id, {
            reliable: true, serialization: 'binary', metadata: { kind: 'join', protocol: 184 }
          });
          serverContext.joinFailureReason = { id: r.id, fail };
          t = setTimeout(() => fail(Error('Host did not answer (relay timeout)')), 8000);
          c.on('open', async () => {
            if (done) return;
            if (e !== serverContext.epoch) return fail(Error('Cancelled'));
            clearTimeout(t);
            t = setTimeout(() => fail(Error('Host connected, but map transfer timed out')), 30000);
            try {
              const id = serverContext.peer.id;
              const requestAdminSkinTicket = () => window.accountService?.adminSkinTicket501?.(id) || '';
              let adminSkinTicket = await requestAdminSkinTicket();
              if (e !== serverContext.epoch || done) return;
              if (m.loadout?.outfit === 21 && !adminSkinTicket) {
                adminSkinTicket = await requestAdminSkinTicket();
                if (e !== serverContext.epoch || done) return;
                if (!adminSkinTicket) return fail(Error(serverContext.translateServerText(
                  "COULD NOT VERIFY COMMANDER SKIN. PLEASE TRY AGAIN.",
                  "НЕ ВДАЛОСЯ ПІДТВЕРДИТИ СКІН КОМАНДИРА. СПРОБУЙТЕ ЩЕ РАЗ."
                )));
              }
              c.send({ ...m, premiumTicket: '', adminSkinTicket501: adminSkinTicket });
            } catch (err) {
              fail(err);
            }
          });
          c.on('data', async (msg) => {
            if (e !== serverContext.epoch || (done && serverContext.link !== c)) {
              c.close();
              return;
            }
            if (msg?.type === 'joined' && !done) {
              if (msg.room?.official !== true || msg.room.id !== r.id) return fail(Error('Invalid official server'));
              done = true;
              clearTimeout(t);
              serverContext.joinFailureReason = null;
              serverContext.link = c;
              rankedOnline = !!(
                r.official &&
                r.relayConfirmed &&
                r.id.startsWith('official-') &&
                msg.room?.id === r.id &&
                msg.room?.official === true
              );
              try {
                await serverContext.emit(msg);
              } catch (err) {
                recoverUnexpectedSync(err);
              } finally {
                // Звичайними помилками керує бойовий завантажувач; додаткове
                // відхилення теж завершує Promise входу й звільняє індикатор.
                resolve();
              }
              return;
            }
            if (msg?.type === 'error' && !done) {
              fail(Error(msg.errorCode348 === 'inventory_unavailable'
                ? serverContext.translateServerText("COULD NOT VERIFY EQUIPMENT. PLEASE TRY AGAIN.", "НЕ ВДАЛОСЯ ПЕРЕВІРИТИ СПОРЯДЖЕННЯ. СПРОБУЙТЕ ЩЕ РАЗ.")
                : msg.message));
              return;
            }
            if (done && serverContext.link === c) {
              try {
                await serverContext.emit(msg);
              } catch (err) {
                recoverUnexpectedSync(err);
              }
            }
          });
          c.on('close', (detail) => {
            if (!done) fail(Error('Host connection closed'));
            else if (e === serverContext.epoch && serverContext.link === c && (netActive || serverContext.joinPreparationState)) {
              const info = Object.freeze({
                source: detail?.source || 'unknown', code: detail?.code || 0,
                reason: detail?.reason || '', clean: detail?.clean ?? null,
                bufferedBytes: detail?.bufferedBytes ?? c.dataChannel?.bufferedAmount ?? 0,
                room: r.id, fps: perf.fps, frameP95Ms: frameTiming.p95,
                effects: window.combatEffectsDiagnostics320?.() || null,
                lastSnapshotAgeMs: Math.max(0, Math.round(performance.now() - serverContext.lastStateAt)),
                at: new Date().toISOString()
              });
              // Лише локальний звіт; ніякої додаткової телеметрії на сервер.
              window.kubumixLastDisconnect = info;
              console.warn('KUBUMIX match disconnected', info);
              const diagnostic = info.code ? 'WS ' + info.code :
                ({'host-link':'HOST','send-queue':'QUEUE','send-error':'SEND','ws-error':'WS','relay-error':'RELAY'}[info.source] || 'NET');
              netActive = false;
              serverContext.shutdown();
              menu();
              if (onlineSelected) connectList();
              showGameError(
                serverContext.translateServerText("CONNECTION CLOSED", "З’ЄДНАННЯ ЗАКРИТО"),
                serverContext.translateServerText(
                  "THE CONNECTION TO THE SERVER ENDED. TRY JOINING AGAIN.",
                  "З’ЄДНАННЯ ІЗ СЕРВЕРОМ ЗАВЕРШЕНО. СПРОБУЙТЕ ПІДКЛЮЧИТИСЯ ПОВТОРНО."
                ) + " (" + diagnostic + ")",
                () => serverContext.retryServer(r)
              );
            }
          });
          c.on('error', fail);
        } catch (err) {
          fail(err);
        }
      });
    }

  function makeServerRetry(server) {
    return server?.id ? () => serverContext.retryServer({ ...server }) : () => connectList();
  }

  async function retryServer(target) {
      if (window.gameMaintenance && !window.gameMaintenance.allowNewMatch()) return;
      if (!target?.id || netActive || serverContext.joining || serverContext.isServerRetryActive || state !== 'menu') return;
      if (page !== 'servers') go('servers');
      if (!onlineSelected) switchMode(true);
      const token = ++serverContext.serverRetryToken,
        connectLimit = serverContext.RELAY_CONNECT_TIMEOUT,
        directoryLimit = serverContext.RELAY_DIRECTORY_TIMEOUT,
        startRevision = serverContext.directoryRevision,
        connectDeadline = performance.now() + (connectLimit + 3000);
      let directoryDeadline = 0;
      const current = () =>
        token === serverContext.serverRetryToken && state === 'menu' && page === 'servers' &&
        onlineSelected && $('modal').hidden && !netActive && !serverContext.joining;
      const transportReady = () => !!serverContext.peer?.open;
      serverContext.isServerRetryActive = true;
      const matchLoadingToken = window.gameLoading?.beginMatch();
      serverContext.queuePaint();
      try {
        if (!transportReady()) connectList();
        else serverContext.requestDirectoryNow();
        status(serverContext.translateServerText("RECONNECTING…", "ПОВТОРНЕ ПІДКЛЮЧЕННЯ…"));
        while (current()) {
          const now = performance.now();
          if (transportReady()) {
            if (!directoryDeadline) directoryDeadline = now + (directoryLimit + 2000);
            // Повторна спроба не повинна використовувати застарілий запис мережевого каталогу.
            const fresh = serverContext.directoryRevision !== startRevision;
            if (fresh) {
              const live = servers.find((r) => r.id === target.id);
              if (live && serverRules.fresh(live) && serverRules.joinable(live)) {
                serverContext.isServerRetryActive = false;
                return requestJoin(live.id);
              }
              break; // Сервер підтверджено відсутній, заповнений або завершений.
            }
            if (now >= directoryDeadline) break;
          } else if (now >= connectDeadline) break;
          if (navigator.onLine === false) break;
          await new Promise((resolve) => setTimeout(resolve, 250));
        }
        if (current())
          showGameError(
            serverContext.translateServerText("CONNECTION ERROR", "ПОМИЛКА З’ЄДНАННЯ"),
            serverContext.translateServerText("THE SERVER IS NOT AVAILABLE. TRY AGAIN.", "СЕРВЕР НЕДОСТУПНИЙ. СПРОБУЙТЕ ЩЕ РАЗ."),
            () => retryServer(target)
          );
      } finally {
        if (token === serverContext.serverRetryToken) {
          serverContext.isServerRetryActive = false;
          window.gameLoading?.endMatch(matchLoadingToken);
          serverContext.queuePaint();
        }
      }
    }

  const requestJoin = async function (id) {
      if (!window.accountService?.signedIn) { location.reload(); return; }
      if (window.gameMaintenance && !window.gameMaintenance.allowNewMatch()) return;
      // Повторний виклик прихованої кнопки не повинен відкривати другий матч.
      if (netActive || serverContext.joining || serverContext.isServerRetryActive || !serverContext.isServerReady()) return;
      let r = servers.find((x) => x.id === id);
      if (!r || r.official !== true || !r.relayConfirmed || !/^official-[0-5]-[0-9]+$/.test(r.id) ||
          !serverRules.joinable(r) || !serverContext.peer?.open) return;
      serverContext.joining = true;
      const matchLoadingToken = window.gameLoading?.beginMatch();
      let e = serverContext.epoch;
      try {
        $('start').disabled = true;
        status(serverContext.translateServerText("CONNECTING TO SERVER: ", "ПІДКЛЮЧЕННЯ ДО СЕРВЕРА: ") + getServerDisplayName(r));
        let m = {
          type: 'join',
          protocol: 184,
          collectionProtocol405: 1,
          supplyLease350: 1,
          collectionLease351: 1,
          supportsDynamicPlayerRows: true,
          supportsFixedPlayerRows: true,
          supportsPlayerRowDeltas: true,
          catalogWorld: 1,
          manualRespawn: 1,
          level142: progression.info(xp).level,

          name: $('nickname').value,
          cls: $('class').value,
          loadout: getNetworkLoadout(),
          chooseTeam111: true,
          team: teamChoice
        };
        let error;
        if (!serverContext.peer?.open) throw Error('Internet signaling unavailable');
          for (let attempt = 0; attempt < 2; attempt++) {
            if (e !== serverContext.epoch) return;
            try {
              await serverContext.remoteJoin(r, m, e);
              error = null;
              break;
            } catch (err) {
              error = err;
              if (
                err.type === "maintenance" ||
                /full|finished|no longer available|could not load|version/i.test(
                  err.message
                )
              )
                break;
              if (attempt === 0) {
                status("CONNECTION INTERRUPTED. RETRYING ONCE…");
                await new Promise((ok) => setTimeout(ok, 650));
              }
            }
          }
          if (error) throw error;
      } catch (err) {
        if (e === serverContext.epoch) {
          if (err.type === 'maintenance') { window.gameMaintenance?.rejectJoin(); return; }
          status('SERVER ERROR: ' + err.message);
          showGameError(
            serverContext.translateServerText("CONNECTION ERROR", "ПОМИЛКА З’ЄДНАННЯ"),
            serverContext.translateServerText(
              "COULD NOT CONNECT TO THE SERVER. TRY AGAIN.",
              "НЕ ВДАЛОСЯ ПІДКЛЮЧИТИСЯ ДО СЕРВЕРА. СПРОБУЙТЕ ЩЕ РАЗ."
            ),
            () => serverContext.retryServer(r)
          );
        }
      } finally {
        window.gameLoading?.endMatch(matchLoadingToken);
        if (e === serverContext.epoch) {
          serverContext.joining = false;
          if (!netActive) {
            renderServers();
            serverContext.scan();
          }
        }
      }
    };

  const joinOnline = function () {
      unlockAudio();
      if (!chosen || !serverContext.isServerReady()) return;
      const r = servers.find((x) => x.id === chosen);
      if (!serverRules.joinable(r)) return;
      requestJoin(r.id);
    };

  const leaveOnline = function () {
      shopEconomy.setReservedBattleStock(null);
      let was = netActive || serverContext.joining;
      if (was) {
        const reusable = netActive && !serverContext.joining && !!serverContext.peer?.open;
        if (netActive && serverContext.link?.open)
          try {
            serverContext.link.send({ type: 'leave' });
          } catch {}
        netActive = false;
        if (reusable) {
          const matchLink = serverContext.link;
          serverContext.link = null;
          matchLink?.close();
          clearInterval(serverContext.inputTimer);
          serverContext.inputTimer = null;
          clearInterval(serverContext.watchdog);
          serverContext.watchdog = null;
          serverContext.lastStateAt = 0;
          serverContext.lastSentInput = null;
          serverContext.lastInputConnection = null;
          serverContext.lastInputAt = 0;
          rankedOnline = false;
          serverContext.relayDirectoryPendingUntil = 0;
          serverContext.lastScan = -Infinity;
          serverContext.awaitDirectory();
        } else serverContext.shutdown();
      }
      if (was) resetMatchChat();
      $('netHud').hidden = true;
      myId = null;
      netServer = null;
      netEnded = false;
      serverRoster = [];
      $('matchChat').hidden = true;
      $('chatForm').hidden = true;
      $('matchChat').classList.remove('editing');
      if (was && onlineSelected) window.resumeServerDirectory223();
    };
  return { remoteJoin, makeServerRetry, retryServer, requestJoin, joinOnline, leaveOnline };
}
