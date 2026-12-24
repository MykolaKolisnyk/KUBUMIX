// Ролі та стан гравців.

'use strict';

// Спільний рівень ідентичності матчу; боти не мають прогресу акаунта.
window.getMatchPlayerLevel = (p, self = false, bot = false) => {
  const n = self ? progression.info(xp).level : p?.level142;
  return Number.isInteger(n) && n >= 1 && n <= 1000 ? n : null;
};
window.makeMatchLevelBadge = (level) => {
  const b = document.createElement('span');
  b.className = 'matchLevelBadge';
  const label = level == null ? '—' : String(level);
  b.textContent = '[' + label + ']';
  b.title = (gameLanguage === 'uk' ? "РІВЕНЬ" : "LEVEL") + ': ' + label;
  return b;
};
(() => {
  const proofPattern = /^[A-Za-z0-9_-]{43}$/;
  let serverKey = '',
    seen = new Map(),
    known = new Map(),
    inFlight = false,
    nextAttempt = 0,
    // Найраніша дата, коли незмінний доказ знову потребуватиме перевірки.
    nextProofScan = 0,
    generation = 0;
  const activeMatchIdentityPlayerIds = new Set();
  function context() {
    const key = netActive && netServer?.id ? String(netServer.id) + '|' + String(myId) : '';
    if (serverKey !== key) {
      serverKey = key;
      seen.clear();
      known.clear();
      nextAttempt = 0;
      nextProofScan = 0;
      activeMatchIdentityPlayerIds.clear();
      inFlight = false;
      generation++;
    }
    return key;
  }
  function matchProfile(p) {
    if (!p || !context()) return null;
    const actor = String(p.id || ''),
      latest = seen.get(actor),
      info = known.get(latest?.proof);
    // Портрет/гравець може бути копією попереднього знімка. Авторитетним є
    // останній доказ із перевіреного roster, а не застаріле поле копії.
    return info?.actor === actor &&
      info.name === String(p.name || '') &&
      latest?.name === info.name &&
      info.expires > Date.now()
      ? info
      : null;
  }
  window.matchClanFor = (p) => matchProfile(p)?.clan || null;
  // Лише явне поле clan з перевіреного профілю (null або дійсний клан)
  // підтверджує членство/його відсутність. Старий admin-only API цього не доводить.
  window.matchClanKnownFor = p => matchProfile(p)?.clanKnown === true;
  window.matchAvatarFor = (p) => matchProfile(p)?.avatar || '';
  function repaint() {
    window.refreshMatchAvatars?.();
    if (!$('board').hidden) board();
    if (typeof paintWatch === 'function' && typeof deadPanel !== 'undefined' && !deadPanel.hidden) paintWatch();
  }
  async function verify() {
    if (!context() || inFlight) return;
    const now = Date.now();
    if (now < nextAttempt || now < nextProofScan) return;
    const proofs = [], selected = new Set();
    let nextDue = Infinity;
    for (const [actor, {proof, name}] of seen) {
      if (selected.has(proof)) continue;
      const entry = known.get(proof);
      if (entry?.retryAt > now && (!entry.actor || (entry.actor === actor && entry.name === name))) {
        nextDue = Math.min(nextDue, entry.retryAt);
        continue;
      }
      // Та сама межа пакета і черговість, що були до оптимізації.
      selected.add(proof);
      proofs.push(proof);
      if (proofs.length === 32) break;
    }
    if (!proofs.length) {
      nextProofScan = nextDue;
      return;
    }
    inFlight = true;
    nextAttempt = now + 1500;
    const g = generation,
      room = netServer.id;
    try {
      const data = await window.accountService.adminRoles(room, proofs);
      if (!context() || g !== generation) return;
      const receivedAt = Date.now();
      // Порожня відповідь тимчасова: повторюємо через короткий TTL, не видаємо
      // її за підтверджену відсутність клану. Чинний профіль не мерехтить при оновленні.
      for (const proof of proofs) {
        const prior = known.get(proof);
        known.set(proof, prior?.expires > receivedAt ?
          {...prior, retryAt: receivedAt + 4000} :
          {admin: false, expires: receivedAt + 4000, retryAt: receivedAt + 4000});
      }
      const matchesRoster = a => {
        const current = seen.get(String(a?.actor ?? ''));
        return proofs.includes(a?.proof) && current?.proof === a.proof && current.name === String(a.nickname ?? '');
      };
      for (const a of Array.isArray(data?.profiles) ? data.profiles : []) {
        if (!matchesRoster(a)) continue;
        const clanKnown = Object.hasOwn(a, 'clan') && (a.clan === null || !!window.clanCore?.valid(a.clan));
        known.set(a.proof, {
          admin: a.admin === true,
          actor: String(a.actor),
          name: String(a.nickname),
          avatar: typeof a.avatar === 'string' ? a.avatar : '',
          clan: clanKnown ? a.clan : null,
          clanKnown,
          expires: receivedAt + 60000,
          retryAt: receivedAt + (clanKnown ? 55000 : 4000)
        });
      }
      for (const a of Array.isArray(data?.admins) ? data.admins : []) {
        if (matchesRoster(a) && !known.get(a.proof)?.actor)
          known.set(a.proof, {
            admin: true,
            actor: String(a.actor),
            name: String(a.nickname),
            expires: receivedAt + 60000,
            retryAt: receivedAt + 4000
          });
      }
      repaint();
    } catch {
      nextAttempt = Date.now() + 12000;
    } finally {
      if (g === generation) inFlight = false;
    }
  }
  const previous = handleNet;
  handleNet = function (m) {
    if (m.type === 'progress158' && netActive && officialAuthority) {
      window.accountService?.refreshTrustedProgress?.();
      return;
    }
    if (m.type === 'joined') officialAuthority = m.authority158 === true && m.room?.official === true;
    const r = previous(m);
    if (m.type === 'state' && netActive && Array.isArray(m.players) && context()) {
      activeMatchIdentityPlayerIds.clear();
      for (const p of m.players) {
        if (!p.id || p.botControlled) continue;
        const id = String(p.id), proof = p.reportProof, prior = seen.get(id);
        activeMatchIdentityPlayerIds.add(id);
        // Доказ уже пройшов форматну перевірку; незмінна особа не потребує нового запису.
        if (prior?.proof === proof && prior && prior.name === p.name) continue;
        if (typeof proof === 'string' && proofPattern.test(proof)) {
          nextProofScan = 0;
          seen.set(id, { proof, name: p.name });
        } else if (seen.delete(id)) nextProofScan = 0;
      }
      for (const id of seen.keys())
        if (!activeMatchIdentityPlayerIds.has(id)) { seen.delete(id); nextProofScan = 0; }
      verify();
    }
    return r;
  };
})();
