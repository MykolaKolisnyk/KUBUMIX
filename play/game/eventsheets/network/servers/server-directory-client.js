// Публічний каталог серверів, оновлення, перевірки присутності та фільтрація кімнат.

'use strict';

function createServerDirectory(serverContext) {
  const DIRECTORY_UI_TIMEOUT_MS = 12000;
  function setDirectory(phase) {
      clearTimeout(serverContext.directoryDeadlineTimer);
      serverContext.directoryDeadlineTimer = null;
      serverContext.directoryPhase = phase;
      serverContext.queuePaint();
    }

  function awaitDirectory(explicit = false) {
      // Фонові перепідключення не ховають помилку новим безкінечним індикатором.
      if (serverContext.directoryPhase === 'error' && !explicit) return;
      if (serverContext.directoryPhase === 'loading' && serverContext.directoryDeadlineTimer != null) return;
      serverContext.setDirectory('loading');
      const e = serverContext.epoch;
      serverContext.directoryDeadlineTimer = setTimeout(
        () => {
          if (e === serverContext.epoch && serverContext.directoryPhase === 'loading') {
            serverContext.setDirectory('error');
            serverContext.finishRefresh('error');
          }
        },
        DIRECTORY_UI_TIMEOUT_MS
      );
    }

  function finishRefresh(result) {
      if (serverContext.serverRefreshPhase !== 'busy') return;
      clearTimeout(serverContext.serverRefreshTimer);
      serverContext.serverRefreshPhase = result;
      serverContext.queuePaint();
      clearTimeout(serverContext.clearServerRefresh);
      serverContext.clearServerRefresh = setTimeout(() => {
        serverContext.serverRefreshPhase = 'idle';
        serverContext.queuePaint();
      }, 4500);
    }

  function refreshServerDirectory() {
      if (serverContext.joining || netActive) return;
      if (serverContext.serverRefreshPhase === 'busy') return;
      clearTimeout(serverContext.clearServerRefresh);
      serverContext.serverRefreshPhase = 'busy';
      if (serverContext.directoryPhase !== 'ready') serverContext.awaitDirectory(true);
      serverContext.serverRefreshTimer = setTimeout(
        () => serverContext.finishRefresh('error'),
        DIRECTORY_UI_TIMEOUT_MS
      );
      serverContext.queuePaint();
      try {
        if (navigator.onLine === false) {
          serverContext.setDirectory('error');
          serverContext.finishRefresh('error');
          return;
        }
        if (serverContext.directoryInterrupted || (serverContext.peer?.relay136 && serverContext.missedDirectoryResponses >= 3)) {
          // Явний повтор застарілого з'єднання каталогу відкриває новий сокет.
          connectList(true);
        } else if (serverContext.peer?.open) {
          serverContext.requestDirectoryNow();
        } else {
          clearTimeout(serverContext.relayRetryTimer);
          serverContext.relayRetryTimer = null;
          if (serverContext.relayConnectionState !== 'connecting') connectList();
        }
      } catch {
        serverContext.finishRefresh('error');
      }
    }

  function requestDirectoryNow() {
      clearTimeout(serverContext.directoryRequestTrigger);
      if (!serverContext.peer?.open || serverContext.joining || netActive) return;
      if (!serverContext.peer.relay136) { serverContext.scan(); return; }
      const gen = serverContext.epoch;
      const wait = Math.max(0, 1150 - (performance.now() - serverContext.lastScan));
      serverContext.directoryRequestTrigger = setTimeout(() => {
        if (gen !== serverContext.epoch || !serverContext.peer?.open || serverContext.joining || netActive || !onlineSelected) return;
        // Якщо запит уже очікує відповіді, використовуємо її, а не дублюємо запит.
        if (performance.now() < serverContext.relayDirectoryPendingUntil) return;
        serverContext.scan();
      }, wait);
    }

  function queuePaint() {
      if (serverContext.paintPending) return;
      serverContext.paintPending = true;
      requestAnimationFrame(() => {
        serverContext.paintPending = false;
        if (onlineSelected && !netActive) renderServers();
      });
    }

  function upsert(slot, info) {
      if (
        !info ||
        (info.protocol != null && info.protocol !== 184) ||
        info.id !== slot.id ||
        !Number.isInteger(info.map) ||
        !Number.isInteger(info.mode) ||
        !mapsByGameMode[info.mode]?.includes(info.map) ||
        ![0, 1, 2, 3, 5].includes(info.mode) ||
        !Number.isInteger(info.players) ||
        info.players < 0 ||
        info.players > serverRules.normalize(info.mode, info).capacity
      )
        return false;
      if (info.official !== true || !/^official-[0-5]-[0-9]+$/.test(info.id)) return false;
      const item = {
        id: slot.id,
        name: chatModeration.label(String(info.name || mapDefs[info.map].name).slice(0, 40), 'Server', 40),
        map: info.map,
        mode: info.mode,

        players: info.players,
        ...serverRules.normalize(info.mode, info),
        official: true,
        region: 'EU',
        nextMap: mapsByGameMode[info.mode].includes(info.nextMap) ? info.nextMap : null,
        rotationLength: mapsByGameMode[info.mode].length,
        status:
          info.status === 'finished'
            ? 'finished'
            : info.status === 'warmup'
              ? 'warmup'
              : info.players
                ? 'playing'
                : 'waiting',
        relayConfirmed: !!serverContext.peer?.relay136,
        number: Number.isInteger(info.number) && info.number > 0 ? info.number : null,
        seen: Date.now()
      };
      let old = servers.find((x) => x.id === slot.id);
      if (old) Object.assign(old, item);
      else servers.push(item);
      slot.seen = item.seen;
      slot.empty = 0;
      serverContext.queuePaint();
      return true;
    }


  async function scan() {
      if (serverContext.joining || netActive) return;
      serverContext.queuePaint();
      if (serverContext.peer?.relay136) {
        const now = performance.now();
        if (serverContext.peer.open && now >= serverContext.relayDirectoryPendingUntil) {
          if (serverContext.relayDirectoryPendingUntil) {
            serverContext.missedDirectoryResponses++;
            // Спочатку повтор на тому самому сокеті; повторні збої каталогу потребують нового з'єднання навіть за відповіді транспортного heartbeat.
            if (serverContext.missedDirectoryResponses >= 4) {
              connectList(true);
              return;
            }
          }
          serverContext.lastScan = now;
          serverContext.relayDirectoryPendingUntil = now + Math.min(15000, 5000 + serverContext.missedDirectoryResponses * 2500);
          try {
            if (!serverContext.peer.list()) {
              serverContext.relayDirectoryPendingUntil = now + 3000;
              serverContext.finishRefresh('error');
            }
          } catch {
            serverContext.relayDirectoryPendingUntil = now + 3000;
            serverContext.finishRefresh('error');
          }
        }
        return;
      }
    }

  const connectList = async function (force = false) {
      if (netActive || serverContext.joining) return;
      force = force === true || serverContext.directoryInterrupted;
      if (serverContext.relayConnectionState === 'connecting' && !force) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        serverContext.relayConnectionState = 'retrying';
        serverContext.setDirectory('error');
        serverContext.finishRefresh('error');
        return;
      }
      if (serverContext.peer?.open && !force) {
        serverContext.scan();
        return;
      }
      const previousDirectory = serverContext.directoryPhase;
      serverContext.directoryInterrupted = false;
      serverContext.shutdown();
      serverContext.missedDirectoryResponses = 0;
      serverContext.relayConnectionState = 'connecting';
      // Дедлайн стартує ДО створення WebSocket; після тайм-ауту транспорт може
      // дочекатися холодного старту сервера у фоні.
      if (previousDirectory === 'error') serverContext.setDirectory('error');
      else serverContext.awaitDirectory();
      let e = serverContext.epoch;
      servers = [];
      chosen = null;
      serverContext.queuePaint();
      try {
        status("CONNECTING TO INTERNET…");
        await Promise.all([serverContext.load(), serverContext.isRelayClosing]);
        if (e !== serverContext.epoch) return;
        serverContext.peer = serverContext.newPeer(undefined);
        serverContext.peer.on('latency180', () => {
          if (e === serverContext.epoch && !netActive && !serverContext.joining) serverContext.queuePaint();
        });
        serverContext.peer.on('server-directory', (items) => {
          if (e !== serverContext.epoch || netActive || serverContext.joining || !Array.isArray(items)) return;
          const known = new Set();
          for (const info of items) {
            if (!info || typeof info.id !== 'string') continue;
            try {
              if (serverContext.upsert({ id: info.id }, info)) known.add(info.id);
            } catch (err) {
              console.warn('Invalid directory row', err);
            }
          }
          // Порожня відповідь валідна; непорожня без жодного валідного рядка — ні.
          // Не скидаємо очікування/лічильник повторів при некоректній відповіді.
          if (items.length && !known.size) {
            serverContext.setDirectory('error');
            serverContext.finishRefresh('error');
            return;
          }
          serverContext.relayDirectoryPendingUntil = 0;
          serverContext.missedDirectoryResponses = 0;
          servers = servers.filter((r) => r.official && known.has(r.id));
          serverContext.directoryRevision++;
          serverContext.setDirectory('ready');
          status(serverContext.getConnectionStatus() + ', ' + known.size + ' servers');
          serverContext.finishRefresh('done');
          serverContext.queuePaint();
        });
        serverContext.peer.on('error', (err) => {
          if (e !== serverContext.epoch) return;
          let type = err.type;
          if (type === 'peer-unavailable') {
            let message = String(err.message);
            if (serverContext.joining && serverContext.joinFailureReason && message.includes(serverContext.joinFailureReason.id)) {
              serverContext.joinFailureReason.fail(Error('Host is no longer available'));
              return;
            }
          } else if (!netActive && !serverContext.joining) status('Signaling error: ' + type);
        });
        let id = await serverContext.waitPeer(serverContext.peer);
        if (e !== serverContext.epoch) return;
        serverContext.relayConnectionState = 'connected';
        serverContext.relayRetryCount = 0;
        if (serverContext.directoryPhase !== 'ready') serverContext.awaitDirectory();
        socket = { readyState: 1, close: serverContext.shutdown };
        serverContext.peer.on('disconnected', () => {
          if (e !== serverContext.epoch) return;
          serverContext.relayConnectionState = 'retrying';
          const attempt = serverContext.relayRetryCount++,
            retryDelay = Math.min(30000, 3000 * 2 ** Math.min(attempt, 4));
          serverContext.setDirectory('error');
          serverContext.finishRefresh('error');
          if (!netActive) {
            servers = [];
            chosen = null;
            status("SIGNALING DISCONNECTED, RECONNECTING…");
            socket = null;
            serverContext.queuePaint();
          }
          serverContext.retryConnection(e, retryDelay);
        });
        serverContext.peer.on('open', () => {
          if (e === serverContext.epoch && !netActive && !serverContext.joining) {
            clearTimeout(serverContext.relayRetryTimer);
            serverContext.relayRetryTimer = null;
            serverContext.relayConnectionState = 'connected';
            serverContext.relayRetryCount = 0;
            serverContext.awaitDirectory();
            socket = { readyState: 1, close: serverContext.shutdown };
            serverContext.queuePaint();
            serverContext.scan();
          }
        });
        serverContext.queuePaint();
        serverContext.scan();
      } catch (err) {
        if (e === serverContext.epoch) {
          const versionMismatch = err.type === 'version';
          serverContext.relayConnectionState = versionMismatch ? 'version' : 'retrying';
          const retryDelay = Math.min(30000, 3000 * 2 ** Math.min(serverContext.relayRetryCount++, 4));
          if (versionMismatch) serverContext.relayRetryCount = 2;
          serverContext.setDirectory('error');
          let failed = serverContext.peer;
          serverContext.peer = null;
          socket = null;
          failed?.destroy();
          status(serverContext.getConnectionStatus() + ', ' + err.message);
          serverContext.finishRefresh('error');
          serverContext.queuePaint();
          if (!versionMismatch) serverContext.retryConnection(e, retryDelay);
        }
      }
    };

  function serverDirectoryCountdownText(now = performance.now(), uk = gameLanguage === 'uk') {
      if (serverContext.isServerRetryActive || !serverContext.peer?.open ||
          now < serverContext.relayDirectoryPendingUntil || serverContext.serverRefreshPhase === 'busy') return '';
      const seconds = Math.max(
        0,
        Math.min(
          SERVER_DIRECTORY_REFRESH_MS / 1000,
          Math.ceil((serverContext.lastScan + SERVER_DIRECTORY_REFRESH_MS - now) / 1000)
        )
      );
      return seconds > 0
        ? (uk ? 'Оновлення серверів через: ' : 'Server refresh in: ') + seconds + (uk ? 'с' : 's')
        : '';
    }

  function updateServerDirectoryCountdown() {
      if (!serverDirectoryVisible()) return;
      const note = document.getElementById('serverDirectoryCountdown');
      if (note) {
        const next = serverContext.serverDirectoryCountdownText();
        if (note.textContent !== next) note.textContent = next;
      }
    }

  const listServers = () => {
      if (
        !serverDirectoryVisible() ||
        serverContext.joining ||
        (typeof navigator !== 'undefined' && navigator.onLine === false)
      )
        return;
      if (serverContext.directoryInterrupted) {
        connectList(true);
        return;
      }
      if (!serverContext.peer?.open) {
        // Несумісний реліз не виправиться без оновлення клієнта. Не відкриваємо
        // новий WebSocket щосекунди; явний RETRY залишається доступним.
        if (!['connecting', 'version'].includes(serverContext.relayConnectionState) && !serverContext.relayRetryTimer) connectList();
        return;
      }
      // Запит, який перевищив дедлайн, повторюємо навіть під час ручного оновлення.
      if (
        serverContext.serverRefreshPhase === 'busy' &&
        !(serverContext.peer?.relay136 && serverContext.relayDirectoryPendingUntil && performance.now() >= serverContext.relayDirectoryPendingUntil)
      )
        return;
      const now = performance.now();
      if (
        serverContext.relayDirectoryPendingUntil
          ? now < serverContext.relayDirectoryPendingUntil
          : now - serverContext.lastScan < SERVER_DIRECTORY_REFRESH_MS
      )
        return;
      serverContext.scan();
    };
  return { setDirectory, awaitDirectory, finishRefresh, refreshServerDirectory, requestDirectoryNow, queuePaint, upsert, scan, connectList, serverDirectoryCountdownText, updateServerDirectoryCountdown, listServers };
}
