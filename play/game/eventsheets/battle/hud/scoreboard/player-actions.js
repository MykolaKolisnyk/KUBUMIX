// Дії щодо гравця у таблиці: локальний чат, скарга, голосування.
'use strict';
(() => {
  const tr = (en, uk) => gameText(en, uk);
  const validProof = (v) => typeof v === 'string' && /^[A-Za-z0-9_-]{43}$/.test(v);
  const reasons = {
    cheating: ["CHEATING", "ЧІТИ"],
    abuse: ["ABUSIVE BEHAVIOR", "ОБРАЗИ АБО ПЕРЕСЛІДУВАННЯ"],
    griefing: ["SABOTAGING THE MATCH", "НАВМИСНЕ ПЕРЕШКОДЖАННЯ ГРІ"],
    spam: ["SPAM", "СПАМ"],
    inappropriate_name: ["INAPPROPRIATE NICKNAME", "НЕПРИЙНЯТНИЙ НІКНЕЙМ"],
    other: ["OTHER", "ІНШЕ"]
  };
  window.reportReason = (code) => (reasons[code] ? tr(...reasons[code]) : code);
  let ticket = null,
    pending = null,
    nextRetry = 0,
    retryKey = '',
    retryFailures = 0,
    publishKey = '',
    nextPublish = 0;
  // Серверний знімок підтверджує, що доказ справді отримано.
  // Повторюємо той самий чинний доказ, без нового квитка та без спаму пакетами.
  function publishTicket(t) {
    const k = t.key + '|' + t.proof, now = Date.now();
    if (publishKey !== k) { publishKey = k; nextPublish = 0; }
    if (now < nextPublish) return;
    nextPublish = now + 2000;
    send({ type: 'reportIdentity145', proof: t.proof });
  }
  function key() {
    return netActive && netServer?.id && myId ? netServer.id + '|' + myId : '';
  }
  async function ensure(publish = false) {
    const k = key();
    if (!k) {
      ticket = null;
      return null;
    }
    if (ticket?.key === k && Date.now() - ticket.when < 3.5 * 3600000) {
      if (publish) publishTicket(ticket);
      return ticket;
    }
    if (pending?.key === k) return pending.promise;
    if (retryKey !== k) {
      retryKey = k;
      nextRetry = 0;
      retryFailures = 0;
    }
    if (Date.now() < nextRetry || navigator.onLine === false) return null;
    const p = window.accountService
      .reportTicket({ room: netServer.id, actor: myId, nickname: $('nickname').value || '—' })
      .then((r) => {
        if (key() !== k) return null;
        if (!validProof(r?.proof) || !validProof(r?.secret)) throw Error('invalid_ticket');
        retryFailures = 0;
        nextRetry = 0;
        ticket = { ...r, key: k, when: Date.now() };
        publishTicket(ticket);
        return ticket;
      })
      .catch((e) => {
        if (key() === k) {
          retryFailures++;
          const base = e?.code === 401 || e?.code === 403 ? 60000 : 10000;
          nextRetry = Date.now() + Math.min(120000, base * 2 ** Math.min(4, retryFailures - 1));
        }
        return null;
      })
      .finally(() => {
        if (pending?.key === k) pending = null;
      });
    pending = { key: k, promise: p };
    return p;
  }

  const muted = new Set();
  let matchKey = '', busy = false, vote = null, voteTimer = 0;
  function syncMatch() {
    const k = key();
    if (k !== matchKey) {
      muted.clear(); matchKey = k; closeActions(); clearVote();
    }
  }
  window.isBattleChatMuted = id => { syncMatch(); return muted.has(id); };
  const roster = id => netActive && id !== myId &&
    serverRoster.find(p => p.id === id && !p.botControlled && !p.awaitingDeployment);
  let popup = null, selected = null;
  function closeActions() { popup?.remove(); popup = null; selected = null; }
  window.closeScoreboardActions = closeActions;
  function openActions(id, x, y, report = false) {
    syncMatch();
    const target = roster(id);
    if (!target || $('board').hidden) return;
    closeActions(); selected = id;
    popup = document.createElement('aside');
    popup.className = 'scorePlayerActions';
    popup.setAttribute('aria-label', tr('Player actions','Дії з гравцем'));
    popup.dataset.noTranslate = '';
    const title = document.createElement('strong'); title.textContent = target.name || '—';
    popup.append(title);
    function button(label, action, disabled = false, danger = false) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = label; b.disabled = disabled;
      if (danger) b.classList.add('danger');
      b.onclick = action; popup.append(b);
    }
    if (report) {
      for (const [reason, labels] of Object.entries(reasons))
        button(tr(...labels), () => submit(id, reason), busy);
      button(tr('Back','Назад'), () => openActions(id,x,y));
    } else {
      button(muted.has(id) ? tr('Unmute chat','Увімкнути чат') : tr('Mute chat','Заглушити чат'), () => {
        if (muted.delete(id)) notice(tr('Chat unmuted','Чат увімкнено'));
        else {
          muted.add(id);
          for (const row of [...$('chatLog').children]) if (row.dataset.actor === id) {
            clearTimeout(row._fade); row.remove();
          }
          scrollChat(); notice(tr('Player chat muted','Чат гравця заглушено'));
        }
        closeActions();
      });
      if (netServer?.voteKick591 === 1)
        button(tr('Vote to kick','Голосувати за кік'), () => {
          send({type:'voteKickStart591',target:id,round:serverRound}); closeActions();
        }, !!vote, true);
      button(tr('Report','Поскаржитися'), () => openActions(id,x,y,true), false, true);
    }
    document.body.append(popup);
    const w=popup.offsetWidth,h=popup.offsetHeight;
    popup.style.left=Math.max(8,Math.min(x,window.innerWidth-w-8))+'px';
    popup.style.top=Math.max(8,Math.min(y,window.innerHeight-h-8))+'px';
  }
  async function submit(id, reason) {
    if (busy) return;
    busy = true;
    const k=key();
    closeActions();
    try {
      const own=await ensure(), target=roster(id);
      if (!own || key()!==k || !validProof(target?.reportProof)) {
        notice(tr('Player identity not ready. Try again.','Особу гравця ще не підтверджено. Спробуйте знову.'),4);
        return;
      }
      await window.accountService.submitReport({secret:own.secret,proof:target.reportProof,actor:id,reason,detail:''});
      if (key()===k) notice(tr('Report received. The administrator will review it.','Скаргу прийнято. Адміністратор її перевірить.'),5);
    } catch(e) {
      if (key()===k) notice(e.message==='duplicate' ? tr('You already reported this player.','Ви вже скаржилися на цього гравця.') :
        e.message==='rate_limit' ? tr('Too many reports. Try later.','Забагато скарг. Спробуйте пізніше.') :
        tr('Could not send report.','Не вдалося надіслати скаргу.'),4);
    } finally { busy=false; }
  }
  const root=$('board');
  root.addEventListener('click', e => {
    const row=e.target.closest('tr[data-player-action]');
    if (row) { e.stopPropagation(); openActions(row.dataset.playerAction,e.clientX,e.clientY); }
  });
  document.addEventListener('pointerdown',e=>{
    if (popup && !popup.contains(e.target) && !root.contains(e.target)) closeActions();
  },true);
  new MutationObserver(()=>{if(root.hidden)closeActions();}).observe(root,{attributes:true,attributeFilter:['hidden']});
  window.addEventListener('resize',closeActions);
  const panel=document.createElement('aside');
  panel.className='scoreVotePanel'; panel.hidden=true; panel.dataset.noTranslate='';
  $('hud').append(panel);
  function clearVote() { vote=null; clearInterval(voteTimer); voteTimer=0; panel.hidden=true; }
  function renderVote() {
    if (!vote || !netActive || vote.round!==serverRound || netEnded) { clearVote(); return; }
    const seconds=Math.max(0,Math.ceil((vote.until-performance.now())/1000));
    if (!seconds) { clearVote(); return; }
    panel.textContent=tr('Kick ','Вигнати ')+vote.name+'? · '+tr('Yes ','За ')+vote.yes+'/'+vote.need+' · '+tr('No ','Проти ')+vote.no+' · '+seconds+'s'
      +(vote.canVote && !vote.voted ? '\n'+tr('F1 — Yes · F2 — No','F1 — За · F2 — Проти') : '');
    panel.hidden=false;
  }
  window.addEventListener('keydown', e=>{
    if (!vote || !vote.canVote || vote.voted || !netActive || !['F1','F2'].includes(e.code)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if(e.repeat)return;
    vote.voted=true;
    send({type:'voteKickCast591',vote:vote.id,yes:e.code==='F1',round:serverRound}); renderVote();
  },true);
  const previous=handleNet;
  handleNet=function(m) {
    if(m.type==='voteKick591' && netActive) {
      syncMatch();
      if(m.round!==serverRound)return;
      if(m.status==='active') {
        const voted=vote?.id===m.id && vote.voted;
        vote={...m,voted:voted||m.voted,until:performance.now()+Math.max(0,m.remaining)*1000};
        if(!voteTimer)voteTimer=setInterval(renderVote,250);
        renderVote();
      } else if(m.status==='rejected') {
        notice(tr('Vote unavailable. At least three players are required, or wait for cooldown.','Голосування недоступне. Потрібно щонайменше троє гравців або зачекати.'),4);
      } else {
        clearVote(); notice(m.status==='passed'?tr('Vote passed','Голосування успішне'):tr('Vote ended without a kick','Голосування завершено без кіку'),4);
      }
      return;
    }
    const result=previous(m);
    if(m.type==='joined') {
      clearVote();
      Promise.resolve(result).then(()=>{if(netActive){syncMatch();ensure(true);}}).catch(()=>{});
    }
    if (m.type === 'state' && netActive && Array.isArray(m.players)) {
      const self = m.players.find(p => p.id === myId);
      if (self && ticket?.key === key() && self.reportProof !== ticket.proof &&
          Date.now() - ticket.when < 3.5 * 3600000) publishTicket(ticket);
      if (selected && !roster(selected)) closeActions();
    }
    return result;
  };
  setInterval(()=>{
    syncMatch();
    if(netActive)ensure();
    else {ticket=null;nextRetry=0;retryKey='';retryFailures=0;publishKey='';nextPublish=0;}
  },5000);
})();
