// Передавання повідомлень через мережевий ретранслятор.

'use strict';

// Випадковий ідентифікатор клієнта/каналу незалежно від вилученого хоста браузера.
function relayToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
}

class RelayConnection {
  constructor(id, url, protocol) {
    this.protocol = protocol;
    this.id = id || 'client-' + relayToken();
    this.handlers = new Map();
    this.channels = new Map();
    this.open = false;
    this.destroyed = false;
    this.disconnected = false;
    this.relay136 = true;
    this.url = url;
    this.rtt = null;
    this.pingTimer = null;
    this.pingNonce = null;
    this.lastPong = null;
    this.lastRx = 0;
    this.lastCheck = 0;
    this.wasHidden = false;
    this.errorTimer = null;
    this.ws = new WebSocket(url);
    this.ws.onopen = () => {
      if (!this.destroyed)
        try {
          // Єдиний довірений сервер; токени не передаємо стороннім серверам.
          if (!this.protocol.register(this.ws, this.id))
            throw Error('Account verification required');
        } catch {
          this.ws.close();
        }
    };
    this.ws.onmessage = (e) => {
      if (this.destroyed || this.disconnected) return;
      try {
        const m = JSON.parse(e.data);
        if (m && typeof m === 'object' && !Array.isArray(m) && typeof m.op === 'string')
          this.lastRx = performance.now();
        this.receive(m);
      } catch (err) {
        console.warn('Invalid relay packet', err);
      }
    };
    this.ws.onerror = () => {
      if (this.destroyed || this.disconnected) return;
      // Браузер зазвичай надсилає close після error. Чекаємо код,
      // інакше втратимо причину відключення до появи діалогу.
      if (this.errorTimer === null) this.errorTimer = setTimeout(() => {
        this.errorTimer = null;
        this.disconnect('WebSocket relay unavailable', { source: 'ws-error' });
        try { this.ws.close(); } catch {}
      }, 1500);
    };
    this.ws.onclose = (e) => {
      clearTimeout(this.errorTimer); this.errorTimer = null;
      this.closeCode = e?.code || 0;
      this.disconnect('Relay connection closed' + (this.closeCode ? ' (' + this.closeCode + ')' : ''),
        { source: 'ws-close', code: this.closeCode, reason: String(e?.reason || '').slice(0, 123), clean: !!e?.wasClean });
    };
  }
  disconnect(message, detail = { source: 'relay' }) {
    if (this.destroyed || this.disconnected) return;
    this.disconnected = true;
    this.open = false;
    this.stopPing();
    this.closeChannels(false, detail);
    console.warn(message, detail);
    if (!this.destroyed) {
      this.emit('error', Object.assign(Error(message), { type: 'network' }));
      if (!this.destroyed) this.emit('disconnected');
    }
  }
  on(n, f) {
    if (!this.handlers.has(n)) this.handlers.set(n, new Set());
    this.handlers.get(n).add(f);
    return this;
  }
  off(n, f) {
    const list = this.handlers.get(n);
    if (list) {
      list.delete(f);
      if (!list.size) this.handlers.delete(n);
    }
    return this;
  }
  emit(n, v) {
    let ok = true;
    for (const f of [...(this.handlers.get(n) || [])]) {
      try { f(v); } catch (e) { ok = false; console.warn('Relay listener failed', n, e); }
    }
    return ok;
  }
  tx(v) {
    if (this.destroyed || this.disconnected || this.ws.readyState !== 1) throw Error('Relay not connected');
    this.ws.send(JSON.stringify(v));
  }
  // Надсилаємо спільний знімок один раз; кожен отримувач усе одно одержує власний стан.
  channel(key, peer, metadata, open) {
    const self = this,
      h = new Map(),
      c = {
        key,
        peer,
        metadata,
        open,
        closed: false,
        dataChannel: this.ws,
        on(n, f) {
          if (!h.has(n)) h.set(n, new Set());
          h.get(n).add(f);
          return c;
        },
        emit(n, v) {
          for (const f of [...(h.get(n) || [])]) {
            try { f(v); } catch (e) { console.warn('Relay channel listener failed', n, e); }
          }
        },
        send(data) {
          if (!c.open || c.closed) throw Error('Channel closed');
          self.tx({ op: 'data', to: peer, key, data });
        },

        close(notify = true, detail = { source: 'local' }) {
          if (c.closed) return;
          c.closed = true;
          c.open = false;
          if (self.channels.get(key) === c) self.channels.delete(key);
          if (notify && self.open)
            try {
              self.tx({ op: 'close', to: peer, key });
            } catch {}
          try {
            c.emit('close', detail);
          } finally {
            h.clear();
          }
        }
      };
    this.channels.set(key, c);
    return c;
  }
  closeChannels(notify, detail) {
    for (const c of [...this.channels.values()])
      try {
        c.close(notify, detail);
      } catch (e) {
        console.warn('Relay channel cleanup', e);
      }
  }
  connect(peer, opts = {}) {
    if (!this.open || this.destroyed) throw Error('Relay not connected');
    const key = relayToken(),
      c = this.channel(key, peer, opts.metadata, false);
    try {
      this.tx({ op: 'connect', to: peer, key, metadata: opts.metadata });
      return c;
    } catch (e) {
      c.close(false);
      throw e;
    }
  }
  receive(m) {
    if (this.destroyed || this.disconnected || !m || typeof m !== 'object' || Array.isArray(m)) return;
    if (m.op === 'registered') {
      if (this.open) return;
      if (!this.protocol.acceptRegistered(m)) {
        this.emit('error', Object.assign(Error('Game and server versions do not match. Reload the game.'), { type: 'version' }));
        this.ws.close(1000, 'Version mismatch');
        return;
      }
      this.open = true;
      this.emit('open', this.id);
      if (this.open && !this.destroyed) this.startPing();
      return;
    }
    if (m.op === 'maintenance') { this.protocol.maintenance?.(m.maintenance); return; }
    if (m.op === 'error') {
      if (m.type === 'maintenance') this.protocol.rejectJoin?.(m.maintenance);
      const err = Object.assign(Error(m.message || 'Relay error'), {
        type: m.type || 'network'
      });
      if (m.key) {
        const c = this.channels.get(m.key);
        if (c) {
          try {
            c.emit('error', err);
          } finally {
            c.close(false, { source: 'relay-error', reason: err.type });
          }
        }
        return;
      }
      this.emit('error', err);
      return;
    }
    if (!this.open) return;
    if (m.op === 'pong') {
      if (this.pingNonce !== null && m.nonce === this.pingNonce) {
        const r = performance.now() - m.nonce;
        this.pingNonce = null;
        if (r >= 0 && r < 10000) {
          this.rtt = this.rtt === null ? r : this.rtt * 0.7 + r * 0.3;
          this.lastPong = performance.now();
          this.emit('latency180', this.rtt);
        }
      }
      return;
    }
    if (m.op === 'rooms') {
      if (Array.isArray(m.rooms)) this.emit('server-directory', m.rooms);
      return;
    }
    if (typeof m.key !== 'string' || !m.key || typeof m.from !== 'string' || !m.from) return;
    const c = this.channels.get(m.key);
    if (!c || c.peer !== m.from || c.closed) return;
    if (m.op === 'accept' && !c.open) {
      c.open = true;
      c.emit('open');
    } else if (m.op === 'data' && c.open) c.emit('data', m.data);
    else if (m.op === 'close') c.close(false, { source: 'host-link' });
  }
  startPing() {
    this.stopPing();
    if (!this.open || this.destroyed) return;
    this.lastRx = this.lastCheck = performance.now();
    this.wasHidden = !!document.hidden;
    const ping = () => {
      if (!this.open || this.destroyed) return;
      const now = performance.now(),
        gap = now - this.lastCheck,
        hidden = !!document.hidden;
      this.lastCheck = now;
      // Пристрої після сну та фонові вкладки отримують нове вікно спостереження.
      if (hidden || this.wasHidden || gap > 7000) {
        this.lastRx = now;
        this.pingNonce = null;
      }
      this.wasHidden = hidden;
      if (hidden) return;
      if (now - this.lastRx >= 45000) {
        try {
          this.ws.close(4000, 'Relay heartbeat timeout');
        } catch {}
        this.disconnect('Relay heartbeat timeout', { source: 'heartbeat', code: 4000 });
        return;
      }
      if (this.pingNonce !== null) {
        if (now - this.pingNonce < 9000) return;
        this.pingNonce = null;
        if (this.rtt !== null) {
          this.rtt = null;
          this.emit('latency180', null);
        }
      }
      if (this.lastPong !== null && now - this.lastPong > 12000 && this.rtt !== null) {
        this.rtt = null;
        this.emit('latency180', null);
      }
      if (this.ws.bufferedAmount > 65536) return;
      this.pingNonce = now;
      try {
        this.tx({ op: 'ping', nonce: now });
      } catch {
        this.pingNonce = null;
      }
    };
    this.pingTimer = setInterval(ping, 3000);
    ping();
  }
  stopPing() {
    clearInterval(this.pingTimer);
    this.pingTimer = null;
    this.pingNonce = null;
    this.rtt = null;
    this.lastPong = null;
  }
  list() {
    if (!this.open || this.ws.readyState !== 1) return false;

    this.tx({ op: 'list' });
    return true;
  }
  unlist() {
    if (this.open && this.ws.readyState === 1) this.tx({ op: 'unlist' });
  }
  reconnect() {}
  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    clearTimeout(this.errorTimer); this.errorTimer = null;
    this.open = false;
    this.stopPing();
    this.closeChannels(false);
    this.handlers.clear();
    try {
      this.ws.close();
    } catch {}
  }
}

