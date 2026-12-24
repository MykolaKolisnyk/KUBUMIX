'use strict';
(() => {
  const $=id=>document.getElementById(id);
  const LANGUAGES=window.KUBUMIX_SITE_LOCALES;
  const LOCALE_KEY='kubumix.site.language';
  let locale='en';
  try{const saved=localStorage.getItem(LOCALE_KEY);if(Object.hasOwn(LANGUAGES,saved))locale=saved}catch{}
  const t=(key,params={})=>(LANGUAGES[locale][key]??LANGUAGES.en[key]??key).replace(/\{([a-zA-Z]+)\}/g,(_,name)=>String(params[name]??''));
  const text=(id,key,params)=>{$(id).textContent=t(key,params)};
  function translateStatic(){
    document.documentElement.lang=locale;
    document.querySelectorAll('[data-i18n]').forEach(el=>{el.textContent=t(el.dataset.i18n)});
    for(const attr of ['aria-label','placeholder','alt','content','title'])document.querySelectorAll('[data-i18n-'+attr+']').forEach(el=>el.setAttribute(attr,t(el.getAttribute('data-i18n-'+attr))));
    $('siteLanguage').value=locale;
    const structured=$('siteStructuredData');if(structured){try{const data=JSON.parse(structured.textContent);data.description=t('description');data.alternativeHeadline=t('slogan');structured.textContent=JSON.stringify(data)}catch{}}
  }
  function setLocale(value,explicit=false){
    if(!Object.hasOwn(LANGUAGES,value))return;
    locale=value;if(explicit)try{localStorage.setItem(LOCALE_KEY,locale)}catch{}
    translateStatic();
    updateBirthMonthLabels();
    renderModeLabels();
    renderNicknameStatus();
    renderAuthNotice();
    accountHeader.repaint();
    gameModal.translate();
    renderSupportNotice();
    renderNews();
    if($('newsDialog').open&&currentNews)openNews(currentNews);
    document.querySelectorAll('input,select,textarea').forEach(el=>el.setCustomValidity?.(''));
    document.dispatchEvent(new CustomEvent('kubumix:site-language-changed',{detail:{locale}}));
  }

  const API='https://vcfemeccohqyowkxrajv.supabase.co/functions/v1/account';
  const RANKING=API.replace(/account$/,'ranking');
  const browserSession=window.KUBUMIXBrowserSession;
  const MIN_AGE=16, nowYear=new Date().getUTCFullYear();
  const TOKEN=/^[A-Za-z0-9_-]{43}$/;
  const accountHeader=window.createKUBUMIXAccountHeader({translate:t,assetBase:'assets/'});
  let token='', mode='login', playAfterAuth=false, loading=false, recoveryToken='';
  token=browserSession.read();if(!token)accountHeader.hide();
  const storeSession=(value,remember=false)=>{token=TOKEN.test(value||'')?value:'';if(token)browserSession.save(token,remember);else browserSession.clear()};
  const gameModal=window.createKUBUMIXGameModal({
    translate:t,
    onClosed:(reason,mounted)=>{if(reason==='user'&&mounted&&token)void restoreSession(true)},
    onReturn:()=>{token=browserSession.read();if(!token)accountHeader.hide();openAuth('login',true)}
  });

  const yearSelect=$('birthYear'),monthSelect=$('birthMonth'),daySelect=$('birthDay');
  const birthSelects=[daySelect,monthSelect,yearSelect];
  function addBirthOption(select,value,caption){const opt=document.createElement('option');opt.className='select-option option-birth-date';opt.value=String(value);opt.textContent=caption;select.append(opt)}
  for(let y=nowYear;y>=1900;y--)addBirthOption(yearSelect,y,String(y));
  function birthMonthNames(code){
    const formatter=new Intl.DateTimeFormat(code,{month:'long',calendar:'gregory',timeZone:'UTC'});
    return Array.from({length:12},(_,index)=>formatter.format(new Date(Date.UTC(2000,index,1))).replace(/^\p{L}/u,letter=>letter.toLocaleUpperCase(code)));
  }
  const initialBirthMonthNames=birthMonthNames(locale);
  for(let m=1;m<=12;m++)addBirthOption(monthSelect,m,initialBirthMonthNames[m-1]);
  function updateBirthMonthLabels(){
    const monthNames=birthMonthNames(locale);
    for(const option of monthSelect.options){const m=Number(option.value);if(m>=1&&m<=12)option.textContent=monthNames[m-1]}
  }
  function updateBirthDays(){const year=Number(yearSelect.value),month=Number(monthSelect.value),prev=daySelect.value;const count=month?new Date(Date.UTC(year||2000,month,0)).getUTCDate():31;
    while(daySelect.options.length>1)daySelect.remove(1);for(let d=1;d<=count;d++)addBirthOption(daySelect,d,String(d).padStart(2,'0'));daySelect.value=Number(prev)<=count?prev:''}
  updateBirthDays();
  function birthDate(){const y=Number(yearSelect.value),m=Number(monthSelect.value),d=Number(daySelect.value);if(!y||!m||!d)return '';const date=new Date(Date.UTC(y,m-1,d));return date.getUTCFullYear()===y&&date.getUTCMonth()===m-1&&date.getUTCDate()===d?date.toISOString().slice(0,10):''}
  function checkedAge(){const date=birthDate();if(!date)return false;const now=new Date(),limit=new Date(Date.UTC(now.getUTCFullYear()-MIN_AGE,now.getUTCMonth(),now.getUTCDate()));return date<=limit.toISOString().slice(0,10)}
  function birthAgeInvalid(){return !!birthDate()&&!checkedAge()}
  let lastUnderage=false;
  for(const select of birthSelects)select.addEventListener('change',()=>{
    if(select!==daySelect)updateBirthDays();
    const underage=birthAgeInvalid();
    $('authSubmit').disabled=underage||loading;
    if(underage&&!lastUnderage&&mode==='register')message('underage',true,'birthYear');
    lastUnderage=underage;
  });
  const authFeedbackDialog=$('authFeedbackDialog');
  let authNotice={kind:'idle',key:'',focusId:''};
  const authInfoTitle={nicknameDefaulted:'authCheckEmailTitle',pendingConfirmation:'authCheckEmailTitle',recoverySent:'authCheckEmailTitle',emailConfirmed:'authEmailConfirmedTitle',passwordChanged:'authPasswordChangedTitle',supportSent:'supportSentTitle',pcOnly:'pcOnlyTitle'};
  function renderAuthNotice(){
    const waiting=authNotice.kind==='loading';
    authFeedbackDialog.dataset.kind=authNotice.kind;
    $('authFeedbackLoader').hidden=!waiting;
    $('authFeedbackNotice').hidden=waiting||authNotice.kind==='idle';
    if(waiting){
      authFeedbackDialog.removeAttribute('aria-labelledby');authFeedbackDialog.removeAttribute('aria-describedby');
      authFeedbackDialog.setAttribute('aria-label',t(authNotice.key));$('authFeedbackLoader').setAttribute('aria-label',t(authNotice.key));
    }else{
      authFeedbackDialog.removeAttribute('aria-label');authFeedbackDialog.setAttribute('aria-labelledby','authFeedbackTitle');authFeedbackDialog.setAttribute('aria-describedby','authFeedbackDescription');
      $('authFeedbackTitle').textContent=authNotice.kind==='error'?t('authErrorTitle'):t(authInfoTitle[authNotice.key]||'authCheckEmailTitle');
      $('authFeedbackDescription').textContent=authNotice.key?t(authNotice.key):'';
    }
  }
  function showAuthFeedback(kind,key,focusId=''){
    authNotice={kind,key,focusId};renderAuthNotice();
    if(!authFeedbackDialog.open)authFeedbackDialog.showModal();
    (kind==='loading'?$('authFeedbackLoader'):$('authFeedbackOkay')).focus({preventScroll:true});
  }
  const message=(key,error=false,focusId='')=>{if(key)showAuthFeedback(error?'error':'notice',key,focusId)};
  function closeAuthFeedback(restoreFocus=true){
    if(!authFeedbackDialog.open)return;
    const focusId=authNotice.focusId;
     
    authNotice={kind:'idle',key:'',focusId:''};
    authFeedbackDialog.close();
    if(restoreFocus&&$('authDialog').open)requestAnimationFrame(()=>{
      if(authFeedbackDialog.open||!$('authDialog').open)return;
      const field=focusId?$(focusId):$('authSubmit');
      const control=field?.tagName==='SELECT'?field.closest('.select-control')?.querySelector('.button-select-trigger')||field:field;
      if(control&&!control.disabled)control.focus();
      else $('authTitle').focus?.({preventScroll:true});
    });
  }
  function dismissAuthFeedback(){if(authNotice.kind!=='loading'&&!loading)closeAuthFeedback()}
  $('authFeedbackOkay').addEventListener('click',dismissAuthFeedback);
  $('closeAuthFeedback').addEventListener('click',dismissAuthFeedback);
  authFeedbackDialog.addEventListener('cancel',event=>{event.preventDefault();dismissAuthFeedback()});
  const errorKey=(code)=>({invalid_nickname:'registrationNicknameInvalid',nickname_taken:'registrationNicknameTaken',invalid_birth_date:'invalidBirthDate',invalid_credentials:'invalidCredentials',invalid_email:'invalidEmail',email_not_confirmed:'emailNotConfirmed',account_exists:'accountExists',underage:'underage',weak_password:'weakPassword',terms_required:'termsRequired',rate_limited:'rateLimited',blocked:'blocked',unavailable:'authUnavailable'}[code]||'actionFailed');
  async function request(path,body={},auth='',root=API){
    const headers={'Content-Type':'application/json'};if(auth)headers.Authorization='Bearer '+auth;
    let res,data;
    try{res=await fetch(root+path,{method:'POST',headers,body:JSON.stringify(body),cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(18000)});data=await res.json()}catch{throw Object.assign(new Error('unavailable'),{code:'unavailable'})}
    if(!res.ok||data?.error)throw Object.assign(new Error(data?.error||'unavailable'),{code:data?.error||'unavailable',status:res.status});
    return data;
  }
  const nicknameInput=$('registrationNickname'),nicknameStatus=$('registrationNicknameStatus');
  let nicknameTimer=0,nicknameSequence=0,nicknameState='default';
  const nicknameKeys={default:'registrationNicknameDefault',invalid:'registrationNicknameInvalid',tooShort:'registrationNicknameTooShort',reserved:'registrationNicknameReserved',checking:'registrationNicknameChecking',available:'registrationNicknameAvailable',taken:'registrationNicknameTaken',unavailable:'registrationNicknameUnavailable'};
  function nicknameValidationState(value){
    const n=value.trim(),length=Array.from(n).length;
    if(!n)return 'default';
    if(/^player_?[0-9]+$/i.test(n))return 'reserved';
    if(length<3)return 'tooShort';
    if(length>12||/[\u0000-\u001f\u007f]/.test(value))return 'invalid';
    return 'valid';
  }
  function renderNicknameStatus(){nicknameStatus.textContent=t(nicknameKeys[nicknameState]);nicknameStatus.dataset.state=nicknameState;nicknameInput.setAttribute('aria-invalid',String(['invalid','tooShort','reserved','taken'].includes(nicknameState)))}
  function setNicknameState(state){nicknameState=state;renderNicknameStatus()}
  function scheduleNicknameCheck(){
    clearTimeout(nicknameTimer);const sequence=++nicknameSequence,value=nicknameInput.value.trim();
    const validation=nicknameValidationState(nicknameInput.value);
    if(validation!=='valid'){setNicknameState(validation);return}
    setNicknameState('checking');
    nicknameTimer=setTimeout(async()=>{
      try{const result=await request('/api/site/nickname/check',{nickname:value});if(sequence===nicknameSequence&&mode==='register')setNicknameState(result.available===true?'available':result.available===false?'taken':'unavailable')}
      catch(e){if(sequence===nicknameSequence&&mode==='register')setNicknameState(e.code==='invalid_nickname'?'invalid':'unavailable')}
    },380);
  }
  nicknameInput.addEventListener('input',scheduleNicknameCheck);
  function renderModeLabels(){
    const reg=mode==='register',reset=mode==='reset',recover=mode==='recover';
    const artMode=reg?'Register':reset?'Reset':recover?'Recover':'Login';
    text('authArtTitle','authArt'+artMode+'Title');
    text('authArtDescription','authArt'+artMode+'Desc');
    text('authTitle',recover?'recoverTitle':reset?'resetTitle':reg?'registerTitle':'loginTitle');
    text('authSubtitle',recover?'recoveryEmail':reset?'resetSubtitle':reg?'registerSubtitle':'loginSubtitle');
    text('authSubmit',recover?'sendResetLink':reset?'savePassword':reg?'registerSubmit':'signIn');
    document.querySelectorAll('[data-password]').forEach(b=>b.setAttribute('aria-label',t($(b.dataset.password).type==='password'?'showPassword':'hidePassword')));
  }
  function resetAuthFields(){
    const form=$('authForm');form.reset();
    $('email').value='';$('password').value='';$('repeatPassword').value='';$('termsAccepted').checked=false;$('rememberMe').checked=false;
    clearTimeout(nicknameTimer);++nicknameSequence;nicknameInput.value='';setNicknameState('default');
    birthSelects.forEach(select=>select.value='');updateBirthDays();daySelect.value='';lastUnderage=false;
    for(const select of birthSelects)select.dispatchEvent(new Event('change',{bubbles:true}));
    document.querySelectorAll('[data-password]').forEach(b=>{const input=$(b.dataset.password);input.type='password';b.classList.remove('revealed');b.setAttribute('aria-pressed','false');b.setAttribute('aria-label',t('showPassword'))});
    form.querySelectorAll('input,select').forEach(el=>el.setCustomValidity(''));
    $('authPanelContent').scrollTop=0;$('authSubmit').disabled=loading;
  }
  function setMode(next){
    mode=next;resetAuthFields();if(next!=='reset')recoveryToken='';
    $('authDialog').dataset.mode=next;
    const panel=$('authForm');if(panel.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches)panel.animate([{opacity:.62,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0)'}],{duration:220,easing:'cubic-bezier(.2,.8,.2,1)'});
    const reg=next==='register',reset=next==='reset',recover=next==='recover';
    $('authTabs').hidden=reset||recover; $('passwordRow').hidden=recover; $('password').required=!recover; $('backToLogin').hidden=!recover;
    $('loginTab').classList.toggle('active',!reg&&!reset&&!recover);$('registerTab').classList.toggle('active',reg);
    $('loginTab').setAttribute('aria-pressed',String(!reg&&!reset));$('registerTab').setAttribute('aria-pressed',String(reg));
    $('registrationNicknameRow').hidden=!reg;
    $('rememberMeRow').hidden=reg||reset||recover;
    $('emailRow').hidden=reset;$('email').required=!reset;$('registerFields').hidden=!(reg||reset);$('birthDateRow').hidden=!reg;$('termsRow').hidden=!reg;$('forgotPassword').hidden=reg||reset||recover;
    $('password').autocomplete=(reg||reset)?'new-password':'current-password';
    $('password').minLength=(reg||reset)?12:1;
    $('repeatPassword').required=reg||reset;birthSelects.forEach(select=>select.required=reg);$('termsAccepted').required=reg;
    $('authSubmit').disabled=loading||(reg&&birthAgeInvalid());
    renderModeLabels();
  }
  function openAuth(next='login',forPlay=false){
    accountHeader.close();playAfterAuth=forPlay;setMode(next);
    if(!$('authDialog').open)$('authDialog').showModal();
    (next==='reset'?$('password'):$('email')).focus({preventScroll:true});
  }
  document.querySelectorAll('[data-auth]').forEach(b=>b.addEventListener('click',()=>openAuth(b.dataset.auth)));
  $('loginTab').addEventListener('click',()=>{if(!loading)setMode('login')});$('registerTab').addEventListener('click',()=>{if(!loading)setMode('register')});
  $('closeAuth').addEventListener('click',()=>{if(!loading)$('authDialog').close()});
  $('authDialog').addEventListener('cancel',event=>{if(loading)event.preventDefault()});
  $('authDialog').addEventListener('close',()=>{resetAuthFields();recoveryToken=''});
  document.querySelectorAll('[data-password]').forEach(b=>b.addEventListener('click',()=>{const input=$(b.dataset.password),show=input.type==='password';input.type=show?'text':'password';b.classList.toggle('revealed',show);b.setAttribute('aria-pressed',String(show));b.setAttribute('aria-label',t(show?'hidePassword':'showPassword'))}));
  for(const form of [$('supportForm')]){
    form.addEventListener('invalid',event=>{
      const el=event.target,valid=el.validity;if(!valid)return;
      const key=el.id==='termsAccepted'?'termsRequired':el.id==='supportConsent'?'consentRequired':valid.valueMissing?(el.tagName==='SELECT'?'selectRequired':'fieldRequired'):valid.typeMismatch?'invalidEmail':valid.tooShort?(el.id==='supportMessage'?'shortMessage':'weakPassword'):'checkData';
      el.setCustomValidity(t(key));
    },true);
    for(const type of ['input','change'])form.addEventListener(type,event=>event.target.setCustomValidity?.(''));
  }
  function paintSession(value){
    return accountHeader.show(value,token,session=>request('/api/clans',{action:'mine'},session,RANKING));
  }
  function signedOut(){storeSession('');accountHeader.hide()}
  window.addEventListener('storage',event=>{if(event.key===browserSession.key&&token&&event.oldValue===token&&event.newValue!==token&&browserSession.read()!==token){token='';accountHeader.hide()}});
  let profileRequest=null;
  async function restoreSession(force=false){
    if(!token){accountHeader.hide();return false}
    const session=token;
    if(!force&&accountHeader.restore(session))return true;
    if(profileRequest?.session===session)return profileRequest.promise;
    const entry={session,promise:null};profileRequest=entry;
    entry.promise=(async()=>{
      try{const value=await request('/api/session',{},session);if(session!==token)return false;if(!paintSession(value)){signedOut();return false}return true}
      catch(e){if(session===token){if(e.status===401||e.status===403)signedOut();else if($('accountProfile').hidden)accountHeader.hide()}return false}
      finally{if(profileRequest===entry)profileRequest=null}
    })();
    return entry.promise;
  }
  window.addEventListener('storage',event=>{if(event.key===browserSession.profileKey&&token&&browserSession.read()===token){if(event.newValue)accountHeader.restore(token);else if(!browserSession.readProfile(token))void restoreSession(true)}});
  window.addEventListener('pageshow',event=>{if(event.persisted&&token&&!loading)void restoreSession()});
  async function play(){
    accountHeader.close();
    if(window.KUBUMIXDevice?.mobile()){message('pcOnly');return;}
    if(gameModal.active())return;
    if(!token){openAuth('login',true);return}
    gameModal.open();
    const valid=await restoreSession(true);
    if(!gameModal.active())return;
    if(valid){gameModal.mount();return}
    gameModal.dismiss('validation');
    if(!token)openAuth('login',true);
    else {openAuth('login',true);message('sessionFailed',true)}
  }
  $('playButton').addEventListener('click',play);
  $('logout').addEventListener('click',async()=>{
    if(loading)return;loading=true;
    try{if(token)await request('/api/signout',{},token)}catch{}finally{signedOut();loading=false;location.hash='home'}
  });
  function validateAuth(email,pass,reg,reset,recover){
    if(!reset&&(!email||email.length>254||$('email').validity.typeMismatch))return ['invalidEmail','email'];
    if(!recover){
      if(!pass)return ['fieldRequired','password'];
      if(pass.length>128)return ['checkData','password'];
    }
    if(reg||reset){
      if(pass.length<12)return ['weakPassword','password'];
      if(pass!==$('repeatPassword').value)return ['passwordMismatch','repeatPassword'];
      if(reg){
        const nickValidation=nicknameValidationState(nicknameInput.value);
        if(nickValidation!=='default'&&nickValidation!=='valid')return [nicknameKeys[nickValidation],'registrationNickname'];
        if(nicknameState==='taken')return ['registrationNicknameTaken','registrationNickname'];
      }
      if(reg&&!birthDate()){
        const missing=birthSelects.find(select=>!select.value);
        return ['invalidBirthDate',missing?.id||'birthDay'];
      }
      if(reg&&!checkedAge())return ['underage','birthYear'];
      if(reg&&!$('termsAccepted').checked)return ['termsRequired','termsAccepted'];
    }
    if(reset&&!recoveryToken)return ['recoveryInvalid','password'];
    return null;
  }
  function authErrorFocus(key){
    return ({registrationNicknameInvalid:'registrationNickname',registrationNicknameTooShort:'registrationNickname',registrationNicknameReserved:'registrationNickname',registrationNicknameTaken:'registrationNickname',invalidCredentials:'password',invalidEmail:'email',emailNotConfirmed:'email',accountExists:'email',weakPassword:'password',invalidBirthDate:'birthDay',underage:'birthYear',termsRequired:'termsAccepted',passwordMismatch:'repeatPassword'})[key]||'authSubmit';
  }
  $('authForm').addEventListener('submit',async e=>{
    e.preventDefault();if(loading||authFeedbackDialog.open)return;
    const email=$('email').value.trim(),pass=$('password').value,reg=mode==='register',reset=mode==='reset',recover=mode==='recover',remember=$('rememberMe').checked;
    const invalid=validateAuth(email,pass,reg,reset,recover);
    if(invalid){message(invalid[0],true,invalid[1]);return}
    loading=true;$('authSubmit').disabled=true;
    showAuthFeedback('loading',recover?'recoverSending':reset?'resetting':reg?'creatingAccount':'checkingAccount');
    try{
      if(recover){
        await request('/api/site/recover',{email});resetAuthFields();message('recoverySent',false,'email');return;
      }
      if(reset){
        await request('/api/site/reset-password',{accessToken:recoveryToken,password:pass});
        recoveryToken='';signedOut();setMode('login');message('passwordChanged',false,'email');return;
      }
      const value=await request(reg?'/api/site/register':'/api/site/login',reg?{email,password:pass,nickname:nicknameInput.value.trim(),birthDate:birthDate(),termsAccepted:$('termsAccepted').checked}:{email,password:pass});
       
      if(reg&&value?.pendingConfirmation!==true)throw new Error('unavailable');
      if(value.pendingConfirmation===true){setMode('login');message(value.nicknameDefaulted?'nicknameDefaulted':'pendingConfirmation',false,'email');return}
      if(!TOKEN.test(value.token||'')||!value.profile)throw new Error('unavailable');
      storeSession(value.token,remember);if(!paintSession(value)){signedOut();throw new Error('unavailable')}
      closeAuthFeedback(false);$('authDialog').close();
      if(playAfterAuth)await play();
    }catch(e){
      const key=errorKey(e.code||e.message);message(key,true,authErrorFocus(key));
    }finally{
      loading=false;$('authSubmit').disabled=mode==='register'&&birthAgeInvalid();
      if(authNotice.kind==='loading')closeAuthFeedback();
    }
  });
  $('forgotPassword').addEventListener('click',()=>{if(!loading){setMode('recover');$('email').focus({preventScroll:true})}});
  $('backToLogin').addEventListener('click',()=>{if(!loading){setMode('login');$('email').focus({preventScroll:true})}});
  const NEWS_PER_PAGE=9;
  let newsEntries=[],newsPage=1,newsState='loading',currentNews=null;
  const displayDate=value=>new Intl.DateTimeFormat(locale,{dateStyle:'long',timeZone:'UTC'}).format(new Date(value)).replace(locale==='uk'?/ р\.$/:/$^/,'р.');
  const newsTranslation=item=>{
    const selected=item?.translations?.[locale]||item?.translations?.en;
    return selected&&typeof selected.title==='string'&&typeof selected.summary==='string'?selected:item;
  };
  function newsLoading(){
    const list=$('newsList');list.replaceChildren();const box=document.createElement('div');box.className='news-loading-indicator';box.setAttribute('role','status');box.setAttribute('aria-busy','true');box.setAttribute('aria-label',t('loading'));
    const spinner=document.createElement('div');spinner.className='auth-feedback-spinner';spinner.setAttribute('aria-hidden','true');const head=document.createElement('img');head.className='image-auth-feedback-head';head.src='assets/game-head.webp';head.alt='';head.draggable=false;const ring=document.createElement('span');ring.className='auth-feedback-ring';spinner.append(head,ring);box.append(spinner);list.append(box);$('newsPagination').hidden=true;
  }
  function newsNotice(key){const list=$('newsList');list.replaceChildren();const p=document.createElement('p');p.className='text-news-empty';p.textContent=t(key);list.append(p);$('newsPagination').hidden=true}

  const validNewsImage=value=>typeof value==='string'&&/^assets\/news\/[a-zA-Z0-9_./-]+\.(webp|png|jpe?g)$/i.test(value)&&!value.includes('..');
  function newsImage(path){const image=document.createElement('img');image.className='image-news';image.src=path;image.alt='';image.loading='lazy';image.addEventListener('error',()=>image.remove());return image}
  function openNews(item){
    currentNews=item;const copy=newsTranslation(item);const date=$('newsDate');date.dateTime=item.date;date.textContent=displayDate(item.date);$('newsTitle').textContent=copy.title;
    const body=$('newsBody');body.replaceChildren();
    if(validNewsImage(item.image))body.append(newsImage(item.image));
    const paragraphs=typeof copy.body==='string'&&copy.body.trim()?copy.body.trim().split(/\n\s*\n/):[copy.summary];
    for(const paragraph of paragraphs){const p=document.createElement('p');p.className='text-news-article-paragraph';p.textContent=paragraph;body.append(p)}
    const dialog=$('newsDialog');if(!dialog.open)dialog.showModal();dialog.scrollTop=0;
  }
  $('closeNews').addEventListener('click',()=>$('newsDialog').close());$('newsDialog').addEventListener('close',()=>{currentNews=null;$('newsBody').replaceChildren();$('newsTitle').textContent='';$('newsDate').textContent='';$('newsDialog').scrollTop=0});
  function renderNews(){
    const list=$('newsList'),pagination=$('newsPagination'),pageCount=Math.ceil(newsEntries.length/NEWS_PER_PAGE);
    if(newsState==='loading'){newsLoading();return}if(newsState==='error'){newsNotice('newsFailed');return}if(!pageCount){newsNotice('noNews');return}
    newsPage=Math.max(1,Math.min(pageCount,newsPage));list.replaceChildren();
    for(const item of newsEntries.slice((newsPage-1)*NEWS_PER_PAGE,newsPage*NEWS_PER_PAGE)){
      const copy=newsTranslation(item);const article=document.createElement('article');article.className='news-card';
      if(validNewsImage(item.image))article.append(newsImage(item.image));
      const content=document.createElement('div');content.className='news-card-content';
      const date=document.createElement('time');date.className='text-news-card-date';date.dateTime=item.date;date.textContent=displayDate(item.date);
      const title=document.createElement('h3');title.className='text-news-card-title';title.textContent=copy.title;
      const excerpt=document.createElement('p');excerpt.className='text-news-card-excerpt';excerpt.textContent=copy.summary;
      const button=document.createElement('button');button.type='button';button.className='button-control button-news-read';button.textContent=t('read');button.setAttribute('aria-label',t('readTitle',{title:copy.title}));
      const icon=document.createElement('span');icon.className='icon-news-read-chevron';icon.setAttribute('aria-hidden','true');button.append(icon);button.addEventListener('click',()=>openNews(item));
      content.append(date,title,excerpt,button);article.append(content);list.append(article);
    }
    pagination.hidden=false;pagination.replaceChildren();
    function go(page){if(page<1||page>pageCount||page===newsPage)return;newsPage=page;renderNews();pagination.querySelector('[aria-current="page"]')?.focus({preventScroll:true})}
    function arrow(label,direction,disabled){const button=document.createElement('button');button.type='button';button.className='button-control button-news-page-arrow '+direction;button.setAttribute('aria-label',label);button.disabled=disabled;const icon=document.createElement('span');icon.className='icon-news-page-arrow';icon.setAttribute('aria-hidden','true');button.append(icon);button.addEventListener('click',()=>go(newsPage+(direction==='prev'?-1:1)));return button}
    pagination.append(arrow(t('previousPage'),'prev',newsPage===1));
    const numbers=document.createElement('div');numbers.className='news-page-numbers';
    for(let page=1;page<=pageCount;page++){const button=document.createElement('button');button.type='button';button.className='button-control button-news-page-number';button.textContent=String(page);button.setAttribute('aria-label',t('pageNumber',{value:page}));if(page===newsPage)button.setAttribute('aria-current','page');button.addEventListener('click',()=>go(page));numbers.append(button)}
    pagination.append(numbers,arrow(t('nextPage'),'next',newsPage===pageCount));
    const selected=numbers.querySelector('[aria-current="page"]');if(selected&&numbers.scrollWidth>numbers.clientWidth)numbers.scrollLeft=selected.offsetLeft-numbers.offsetLeft-(numbers.clientWidth-selected.offsetWidth)/2;
  }
  function normalizeNews(raw){
    if(!Array.isArray(raw))throw Error('news');
    return raw.filter(x=>x&&x.published!==false&&typeof x.id==='string'&&typeof x.title==='string'&&typeof x.summary==='string'&&typeof x.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x.date)&&Number.isFinite(Date.parse(x.date))).sort((a,b)=>b.date.localeCompare(a.date));
  }
  async function loadNews(){
    try{newsEntries=normalizeNews(JSON.parse($('newsData').textContent));newsState='ready';renderNews()}catch{}
    try{
      const res=await fetch('news.json',{cache:'no-cache'});if(!res.ok)throw Error('news');const fresh=normalizeNews(await res.json());
      if(newsState==='ready'&&JSON.stringify(newsEntries)===JSON.stringify(fresh))return;
      newsEntries=fresh;newsPage=1;newsState='ready';renderNews();
    }catch{if(newsState!=='ready'){newsState='error';renderNews()}}
  }
  loadNews();
  const supportForm=$('supportForm'),supportButton=$('supportSubmit'),supportStatus=$('supportStatus');
  let supportSending=false,supportGeneration=0,supportNotice={key:'',error:false};
  function renderSupportNotice(){supportStatus.textContent=supportNotice.key?t(supportNotice.key):'';supportStatus.classList.toggle('error',supportNotice.error)}
  function supportMessage(key,error=false){supportNotice={key,error};renderSupportNotice()}

  $('supportMessage').addEventListener('input',()=>{$('supportCounter').textContent=$('supportMessage').value.length+' / 5000'});
  supportForm.addEventListener('submit',async event=>{
    event.preventDefault();if(supportSending)return;
    const email=$('supportEmail').value.trim(),name=$('supportName').value.trim(),topic=$('supportTopic').value,messageText=$('supportMessage').value.trim(),consent=$('supportConsent').checked,website=$('supportWebsite').value;
    if(messageText.length<20){supportMessage('shortMessage',true);return}
    const generation=supportGeneration;supportSending=true;supportButton.disabled=true;supportMessage('');showAuthFeedback('loading','sending');
    try{
      const res=await fetch(API.replace(/account$/,'support'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,name,topic,message:messageText,consent,website}),credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(30000)});
      const data=await res.json();
      if(!res.ok||data.ok!==true)throw Object.assign(Error('support'),{code:data.error});
      if(generation===supportGeneration){supportForm.reset();$('supportCounter').textContent='0 / 5000';message('supportSent',false,'supportSubmit')}
    }catch(e){if(generation===supportGeneration)message(e.code==='rate_limited'?'supportRate':e.code==='invalid'?'checkData':e.code==='consent_required'?'consentRequired':'supportFailed',true,'supportSubmit')}
    finally{supportSending=false;supportButton.disabled=false;if(authNotice.kind==='loading'&&authNotice.key==='sending')closeAuthFeedback(false)}
  });
  function resetSupportFields(){
    ++supportGeneration;supportForm.reset();$('supportEmail').value='';$('supportName').value='';$('supportMessage').value='';$('supportWebsite').value='';$('supportTopic').selectedIndex=0;$('supportConsent').checked=false;$('supportCounter').textContent='0 / 5000';supportMessage('');
    supportForm.querySelectorAll('input,select,textarea').forEach(el=>el.setCustomValidity(''));
  }
  function resetTransientViews(event){
    if(event?.type!=='pagehide'&&gameModal.active())void gameModal.requestClose();
    if(!loading){
      if(authFeedbackDialog.open)closeAuthFeedback(false);
      if($('authDialog').open)$('authDialog').close();else resetAuthFields();
      recoveryToken='';
    }
    if($('newsDialog').open)$('newsDialog').close();
    if(newsPage!==1){newsPage=1;renderNews()}
    resetSupportFields();
    document.dispatchEvent(new Event('kubumix:reset-transient'));
  }
  window.addEventListener('hashchange',resetTransientViews);
  window.addEventListener('pagehide',resetTransientViews);
  window.addEventListener('pageshow',event=>{if(event.persisted)resetTransientViews(event)});
  for(const link of document.querySelectorAll('a[href^="#"]'))link.addEventListener('click',()=>{if(link.hash===location.hash)resetTransientViews()});
  $('siteLanguage').addEventListener('change',()=>setLocale($('siteLanguage').value,true));
  setLocale(locale);
   
   
  const fragment=new URLSearchParams(location.hash.replace(/^#/,'')), authType=fragment.get('type');
  if(fragment.has('access_token')||fragment.has('error_description')){
    const u=new URL(location.href);u.hash='';history.replaceState(null,'',u.href);
    if(fragment.has('error_description')){openAuth('login');message('linkInvalid',true,'email');return;}
    if(authType==='recovery'&&fragment.get('access_token')){
      recoveryToken=fragment.get('access_token');openAuth('reset');return;
    }
    if((authType==='signup'||authType==='email')&&fragment.get('access_token')){
      openAuth('login');message('emailConfirmed',false,'email');return;
    }
  }
  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const observer=new IntersectionObserver(entries=>{for(const item of entries){if(item.isIntersecting){item.target.classList.add('in-view');observer.unobserve(item.target)}}},{threshold:.12});
    document.querySelectorAll('.section-heading,.feature-card,.support-intro,.support-form,.news-list').forEach(el=>{el.classList.add('reveal');observer.observe(el)});
  }
  const desktopOnlyRequested=new URL(location.href).searchParams.get('pcOnly')==='1';
  if(desktopOnlyRequested){const url=new URL(location.href);url.searchParams.delete('pcOnly');history.replaceState(null,'',url.href);void restoreSession();message('pcOnly');return;}
  const authRequested=new URL(location.href).searchParams.get('auth');
  if(authRequested==='login'||authRequested==='register'){const url=new URL(location.href);url.searchParams.delete('auth');history.replaceState(null,'',url.href);restoreSession().then(ok=>{if(!ok)openAuth(authRequested)});return;}
  const signInRequested=new URL(location.href).searchParams.get('signin')==='1';
  if(signInRequested){
    const url=new URL(location.href);url.searchParams.delete('signin');history.replaceState(null,'',url.href);
    void play();
  } else restoreSession();
})();

