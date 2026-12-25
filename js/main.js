'use strict';
(() => {
  const $=id=>document.getElementById(id);
  const LANGUAGES=window.KUBUMIX_SITE_LOCALES;
  const LOCALE_KEY='kubumix.site.language';
  let locale='en';
  try{const saved=localStorage.getItem(LOCALE_KEY);if(Object.hasOwn(LANGUAGES,saved))locale=saved}catch{}
  const t=(key,params={})=>(LANGUAGES[locale][key]??LANGUAGES.en[key]??key).replace(/\{([a-zA-Z]+)\}/g,(_,name)=>String(params[name]??''));
  const text=(id,key,params)=>{$(id).textContent=t(key,params)};
  // Повідомлення називають конкретне поле, а не лише просять його заповнити.
  const requiredFieldLabels={email:'email',password:'password',repeatPassword:'repeatPassword',birthDay:'birthDay',birthMonth:'birthMonth',birthYear:'birthYearShort',supportEmail:'yourEmail',supportTopic:'topic',supportMessage:'message'};
  function validationText(key,field=''){
    if(key==='birthDateRequired'){
      const missing=birthSelects.filter(select=>!select.value);
      const label=t('birthDate')+(missing.length===2?' — '+missing.map(select=>t(requiredFieldLabels[select.id])).join(', '):'');
      return t('requiredFieldNamed',{field:label});
    }
    if((key==='fieldRequired'||key==='selectRequired')&&requiredFieldLabels[field]){
      const label=t(requiredFieldLabels[field]);
      return t('requiredFieldNamed',{field:field.startsWith('birth')?t('birthDate')+' — '+label:label});
    }
    if((key==='checkData'||key==='shortMessage')&&requiredFieldLabels[field])return t(requiredFieldLabels[field])+': '+t(key);
    return t(key);
  }
  function translateStatic(){
    document.documentElement.lang=locale;
    document.querySelectorAll('[data-i18n]').forEach(el=>{el.textContent=t(el.dataset.i18n)});
    for(const attr of ['aria-label','placeholder','alt','content','title'])document.querySelectorAll('[data-i18n-'+attr+']').forEach(el=>el.setAttribute(attr,t(el.getAttribute('data-i18n-'+attr))));
    $('siteLanguage').value=locale;updatePlayLabel();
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
    renderSupportNotice();captchaGate.translate();
    document.querySelectorAll('input,select,textarea').forEach(el=>el.setCustomValidity?.(''));
    document.dispatchEvent(new CustomEvent('kubumix:site-language-changed',{detail:{locale}}));
  }

  const API='https://vcfemeccohqyowkxrajv.supabase.co/functions/v1/account';
  const RANKING=API.replace(/account$/,'ranking');
  const browserSession=window.KUBUMIXBrowserSession;
  const MIN_AGE=16, nowYear=new Date().getUTCFullYear();
  const TOKEN=/^[A-Za-z0-9_-]{43}$/;
  const accountHeader=window.createKUBUMIXAccountHeader({translate:t,assetBase:'assets/'});
  let token='', mode='login', playAfterAuth=false, loading=false, recoveryToken='', postAuthReturn='', playSequence=0;
  token=browserSession.read();if(!token)accountHeader.hide();
  const captchaDialog=$('captchaDialog');let pendingCaptcha=null;
  const captchaGate=window.createKUBUMIXTurnstile({container:$('captchaGate'),translate:t,onChange:()=>{if(pendingCaptcha&&captchaGate.ready())finishCaptcha(true)}});
  function finishCaptcha(success){
    const resolve=pendingCaptcha;if(!resolve)return;
    pendingCaptcha=null;const proof=success?captchaGate.take():'';
    captchaGate.stop();if(captchaDialog.open)captchaDialog.close();resolve(proof);
  }
  function requestCaptcha(action){
    if(pendingCaptcha)return Promise.resolve('');
    window.KUBUMIXToast.clear();
    return new Promise(resolve=>{pendingCaptcha=resolve;try{captchaDialog.showModal();captchaGate.start(action);$('captchaCancel').focus({preventScroll:true})}catch{finishCaptcha(false)}});
  }
  $('captchaCancel').addEventListener('click',()=>finishCaptcha(false));
  captchaDialog.addEventListener('cancel',event=>{event.preventDefault();finishCaptcha(false)});
  captchaDialog.addEventListener('close',()=>{if(!captchaDialog.open&&pendingCaptcha)finishCaptcha(false)});
  function updateAuthSubmit(){ $('authSubmit').disabled=loading||(mode==='register'&&birthAgeInvalid()); }
  function updatePlayLabel() {const label=$('playButton').querySelector('span');label.dataset.i18n=token?'play':'guestPlay';label.textContent=t(label.dataset.i18n)}
  const storeSession=(value,remember=false)=>{token=TOKEN.test(value||'')?value:'';if(token)browserSession.save(token,remember);else browserSession.clear();updatePlayLabel()};
  const guestDialog=$('guestDialog'),guestAge=$('guestAge'),guestTerms=$('guestTerms'),guestConfirm=$('guestConfirm');
  function guestReady(){guestConfirm.disabled=!(guestAge.checked&&guestTerms.checked)}
  function showGuestDialog(){guestAge.checked=guestTerms.checked=false;guestReady();guestDialog.showModal()}
  guestAge.addEventListener('change',guestReady);guestTerms.addEventListener('change',guestReady);
  $('guestCancel').onclick=()=>guestDialog.close();
  guestConfirm.onclick=async()=>{
    if(guestConfirm.disabled||pendingCaptcha)return;guestConfirm.disabled=true;
    try{const captchaToken=await requestCaptcha('guest');if(!captchaToken||!guestDialog.open)return;
      guestDialog.close();syncBrowserSession();if(token){void play();return}if(gameModal.open())gameModal.mount(true,captchaToken)
    }finally{guestReady()}
  };
  const gameModal=window.createKUBUMIXGameModal({
    translate:t,
    onClosed:(reason,mounted)=>{++playSequence;if(reason==='user'&&mounted&&token)void restoreSession(true)},
    onReturn:(guest)=>{syncBrowserSession();if(!token){accountHeader.hide();if(guest)showGuestDialog();else openAuth('login',true)}else void restoreSession(true)}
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
    updateAuthSubmit();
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
      $('authFeedbackDescription').textContent=authNotice.key?validationText(authNotice.key,authNotice.focusId):'';
    }
  }
  function showAuthFeedback(kind,key,focusId=''){
    window.KUBUMIXToast.clear();authNotice={kind,key,focusId};renderAuthNotice();
    if(!authFeedbackDialog.open)authFeedbackDialog.showModal();
    (kind==='loading'?$('authFeedbackLoader'):$('authFeedbackOkay')).focus({preventScroll:true});
  }
  function message(key,error=false,focusId=''){
    if(!key)return;
    if(!error){showAuthFeedback('notice',key,focusId);return}
    // Dismiss only the loading dialog before revealing the non-modal error.
    if(authFeedbackDialog.open)closeAuthFeedback(false);
    window.KUBUMIXToast.show({title:()=>t('authErrorTitle'),message:()=>validationText(key,focusId),closeLabel:()=>t('close'),
      owner:$('authDialog').open?$('authDialog'):null,field:focusId?$(focusId):null});
  }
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
  const errorKey=(code)=>({invalid_nickname:'registrationNicknameInvalid',nickname_taken:'registrationNicknameTaken',invalid_birth_date:'invalidBirthDate',invalid_credentials:'invalidCredentials',invalid_email:'invalidEmail',email_not_confirmed:'emailNotConfirmed',account_exists:'accountExists',underage:'underage',weak_password:'weakPassword',terms_required:'termsRequired',rate_limited:'rateLimited',blocked:'blocked',captcha_required:'captchaRequired',captcha_failed:'captchaFailed',unavailable:'authUnavailable'}[code]||'actionFailed');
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
    window.KUBUMIXToast.clear();
    const form=$('authForm');form.reset();
    $('email').value='';$('password').value='';$('repeatPassword').value='';$('termsAccepted').checked=false;$('rememberMe').checked=false;
    clearTimeout(nicknameTimer);++nicknameSequence;nicknameInput.value='';setNicknameState('default');
    birthSelects.forEach(select=>select.value='');updateBirthDays();daySelect.value='';lastUnderage=false;
    for(const select of birthSelects)select.dispatchEvent(new Event('change',{bubbles:true}));
    document.querySelectorAll('[data-password]').forEach(b=>{const input=$(b.dataset.password);input.type='password';b.classList.remove('revealed');b.setAttribute('aria-pressed','false');b.setAttribute('aria-label',t('showPassword'))});
    form.querySelectorAll('input,select').forEach(el=>el.setCustomValidity(''));
    $('authPanelContent').scrollTop=0;updateAuthSubmit();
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
    $('password').minLength=(reg||reset)?15:1;
    $('passwordRequirements').hidden=!(reg||reset);
    $('repeatPassword').required=reg||reset;birthSelects.forEach(select=>select.required=reg);$('termsAccepted').required=reg;
    updateAuthSubmit();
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
  $('authDialog').addEventListener('close',()=>{resetAuthFields();recoveryToken='';postAuthReturn=''});
  document.querySelectorAll('[data-password]').forEach(b=>b.addEventListener('click',()=>{const input=$(b.dataset.password),show=input.type==='password';input.type=show?'text':'password';b.classList.toggle('revealed',show);b.setAttribute('aria-pressed',String(show));b.setAttribute('aria-label',t(show?'hidePassword':'showPassword'))}));
  function paintSession(value){
    return accountHeader.show(value,token,session=>request('/api/clans',{action:'mine'},session,RANKING));
  }
  function signedOut(){storeSession('');accountHeader.hide()}
  let sessionRefreshTimer=0;
  function syncBrowserSession(){
    const next=browserSession.read();if(next===token)return false;
    clearTimeout(sessionRefreshTimer);++playSequence;token=next;accountHeader.hide();updatePlayLabel();if(guestDialog.open)guestDialog.close();
    if(gameModal.active()&&(!next||!$('gameFrame')||gameModal.guest()))gameModal.dismiss('session');
    if(next&&!accountHeader.restore(next))sessionRefreshTimer=setTimeout(()=>{if(token===next)void restoreSession()},150);
    return true;
  }
  window.addEventListener('storage',event=>{if(event.key===browserSession.key||event.key===null)syncBrowserSession()});
  let profileRequest=null;
  async function restoreSession(force=false){
    if(!token){accountHeader.hide();return false}
    const session=token;
    if(!force&&accountHeader.restore(session))return true;
    if(profileRequest?.session===session)return profileRequest.promise;
    const entry={session,promise:null};profileRequest=entry;
    entry.promise=(async()=>{
      try{const value=await request('/api/session',{},session);if(session!==token||browserSession.read()!==session){syncBrowserSession();return false}if(!paintSession(value)){signedOut();return false}return true}
      catch(e){if(session===token&&browserSession.read()===session){if(e.status===401||e.status===403)signedOut();else if($('accountProfile').hidden)accountHeader.hide()}else syncBrowserSession();return false}
      finally{if(profileRequest===entry)profileRequest=null}
    })();
    return entry.promise;
  }
  window.addEventListener('storage',event=>{if(event.key===browserSession.profileKey&&token&&browserSession.read()===token){if(event.newValue)accountHeader.restore(token);else if(!browserSession.readProfile(token))void restoreSession(true)}});
  window.addEventListener('pageshow',event=>{if(event.persisted&&!loading&&!syncBrowserSession()&&token)void restoreSession()});
  async function play(){
    accountHeader.close();
    if(window.KUBUMIXDevice?.mobile()){message('pcOnly');return;}
    syncBrowserSession();
    if(gameModal.active())return;
    if(!token){showGuestDialog();return}
    const launch=++playSequence,session=token;
    if(!gameModal.open())return;
    const valid=await restoreSession(true);
    if(launch!==playSequence||!gameModal.active())return;
    if(valid&&token===session&&browserSession.read()===session){gameModal.mount();return}
    gameModal.dismiss('validation');
    if(!token)openAuth('login',true);
    else message('authUnavailable',true);
  }
  $('playButton').addEventListener('click',play);
  $('logout').addEventListener('click',async()=>{
    if(loading)return;loading=true;
    try{if(token)await request('/api/signout',{},token)}catch{}finally{signedOut();loading=false;window.KUBUMIXNavigateSection?.('home')}
  });
  function validateAuth(email,pass,reg,reset,recover){
    if(!reset&&!email)return ['fieldRequired','email'];
    if(!reset&&(email.length>254||$('email').validity.typeMismatch))return ['invalidEmail','email'];
    if(!recover){
      if(!pass)return ['fieldRequired','password'];
      if(pass.length>128)return ['checkData','password'];
    }
    if(reg||reset){
      if(pass.length<15)return ['weakPassword','password'];
      if(!$('repeatPassword').value)return ['fieldRequired','repeatPassword'];
      if(pass!==$('repeatPassword').value)return ['passwordMismatch','repeatPassword'];
      if(reg){
        const nickValidation=nicknameValidationState(nicknameInput.value);
        if(nickValidation!=='default'&&nickValidation!=='valid')return [nicknameKeys[nickValidation],'registrationNickname'];
        if(nicknameState==='taken')return ['registrationNicknameTaken','registrationNickname'];
      }
      if(reg&&!birthDate()){
        const missing=birthSelects.filter(select=>!select.value);
        return missing.length?[missing.length>1?'birthDateRequired':'selectRequired',missing[0].id]:['invalidBirthDate','birthDay'];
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
    const startedMode=mode;loading=true;updateAuthSubmit();
    try{
      const captchaToken=await requestCaptcha(startedMode);if(!captchaToken||mode!==startedMode||!$('authDialog').open)return;
      showAuthFeedback('loading',recover?'recoverSending':reset?'resetting':reg?'creatingAccount':'checkingAccount');
      if(recover){
        await request('/api/site/recover',{email,captchaToken});resetAuthFields();message('recoverySent',false,'email');return;
      }
      if(reset){
        await request('/api/site/reset-password',{accessToken:recoveryToken,password:pass,captchaToken});
        recoveryToken='';signedOut();setMode('login');message('passwordChanged',false,'email');return;
      }
      const value=await request(reg?'/api/site/register':'/api/site/login',reg?{email,password:pass,nickname:nicknameInput.value.trim(),birthDate:birthDate(),termsAccepted:$('termsAccepted').checked,captchaToken}:{email,password:pass,captchaToken});
       
      if(reg&&value?.pendingConfirmation!==true)throw new Error('unavailable');
      if(value.pendingConfirmation===true){setMode('login');message(value.nicknameDefaulted?'nicknameDefaulted':'pendingConfirmation',false,'email');return}
      if(!TOKEN.test(value.token||'')||!value.profile)throw new Error('unavailable');
      storeSession(value.token,remember);if(!paintSession(value)){signedOut();throw new Error('unavailable')}
      const destination=postAuthReturn;
      if(destination)await accountHeader.ready();
      closeAuthFeedback(false);$('authDialog').close();
      if(destination&&token===value.token){postAuthReturn='';location.assign(destination);return}
      if(playAfterAuth)await play();
    }catch(e){
      const key=errorKey(e.code||e.message);message(key,true,authErrorFocus(key));
    }finally{
      loading=false;updateAuthSubmit();
      if(authNotice.kind==='loading')closeAuthFeedback();
    }
  });
  $('forgotPassword').addEventListener('click',()=>{if(!loading){setMode('recover');$('email').focus({preventScroll:true})}});
  $('backToLogin').addEventListener('click',()=>{if(!loading){setMode('login');$('email').focus({preventScroll:true})}});
  const supportForm=$('supportForm'),supportButton=$('supportSubmit'),supportStatus=$('supportStatus');
  let supportSending=false,supportGeneration=0,supportNotice={key:'',error:false};
  function updateSupportSubmit(){supportButton.disabled=supportSending}
  updateSupportSubmit();
  function renderSupportNotice(){supportStatus.textContent=supportNotice.key?t(supportNotice.key):'';supportStatus.classList.toggle('error',supportNotice.error)}
  function supportMessage(key,error=false){supportNotice={key,error};renderSupportNotice()}

  $('supportMessage').addEventListener('input',()=>{$('supportCounter').textContent=$('supportMessage').value.length+' / 5000'});
  supportForm.addEventListener('submit',async event=>{
    event.preventDefault();if(supportSending)return;
    const email=$('supportEmail').value.trim(),name=$('supportName').value.trim(),topic=$('supportTopic').value,messageText=$('supportMessage').value.trim(),consent=$('supportConsent').checked,website=$('supportWebsite').value;
    const invalid=!email?['fieldRequired','supportEmail']
      :email.length>254||$('supportEmail').validity.typeMismatch?['invalidEmail','supportEmail']
      :!topic?['selectRequired','supportTopic']
      :!messageText?['fieldRequired','supportMessage']
      :messageText.length<20?['shortMessage','supportMessage']
      :messageText.length>5000?['checkData','supportMessage']
      :!consent?['consentRequired','supportConsent']:null;
    if(invalid){message(invalid[0],true,invalid[1]);return}
    const generation=supportGeneration;supportSending=true;updateSupportSubmit();supportMessage('');
    try{
      const captchaToken=await requestCaptcha('support');if(!captchaToken||generation!==supportGeneration)return;
      showAuthFeedback('loading','sending');
      const res=await fetch(API.replace(/account$/,'support'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,name,topic,message:messageText,consent,website,captchaToken}),credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(30000)});
      const data=await res.json();
      if(!res.ok||data.ok!==true)throw Object.assign(Error('support'),{code:data.error});
      if(generation===supportGeneration){supportForm.reset();$('supportCounter').textContent='0 / 5000';message('supportSent',false,'supportSubmit')}
    }catch(e){if(generation===supportGeneration)message(e.code==='rate_limited'?'supportRate':e.code==='invalid'?'checkData':e.code==='consent_required'?'consentRequired':e.code==='captcha_required'||e.code==='captcha_failed'?'captchaFailed':'supportFailed',true,e.code==='consent_required'?'supportConsent':'supportSubmit')}
    finally{supportSending=false;updateSupportSubmit();if(authNotice.kind==='loading'&&authNotice.key==='sending')closeAuthFeedback(false)}
  });
  function resetSupportFields(){
    ++supportGeneration;supportForm.reset();$('supportEmail').value='';$('supportName').value='';$('supportMessage').value='';$('supportWebsite').value='';$('supportTopic').selectedIndex=0;$('supportConsent').checked=false;$('supportCounter').textContent='0 / 5000';supportMessage('');
    supportForm.querySelectorAll('input,select,textarea').forEach(el=>el.setCustomValidity(''));
  }
  function resetTransientViews(event){
    window.KUBUMIXToast.clear();
    if(pendingCaptcha)finishCaptcha(false);
    if(event?.type!=='pagehide'&&gameModal.active())void gameModal.requestClose();
    if(!loading){
      if(authFeedbackDialog.open)closeAuthFeedback(false);
      if($('authDialog').open)$('authDialog').close();else resetAuthFields();
      recoveryToken='';
    }
    resetSupportFields();
    document.dispatchEvent(new Event('kubumix:reset-transient'));
  }
  window.addEventListener('hashchange',resetTransientViews);
  window.addEventListener('pagehide',resetTransientViews);
  window.addEventListener('pageshow',event=>{if(event.persisted)resetTransientViews(event)});
  document.addEventListener('kubumix:section-navigation',resetTransientViews);
  $('siteLanguage').addEventListener('change',()=>setLocale($('siteLanguage').value,true));
  setLocale(locale);updateAuthSubmit();
   
   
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
    document.querySelectorAll('.section-heading,.support-intro,.support-form,.news-list').forEach(el=>{el.classList.add('reveal');observer.observe(el)});
  }
  const desktopOnlyRequested=new URL(location.href).searchParams.get('pcOnly')==='1';
  if(desktopOnlyRequested){const url=new URL(location.href);url.searchParams.delete('pcOnly');history.replaceState(null,'',url.href);void restoreSession();message('pcOnly');return;}
  const authUrl=new URL(location.href),authRequested=authUrl.searchParams.get('auth');
  if(authRequested==='login'||authRequested==='register'){
    const page=authUrl.searchParams.get('return');
    if(page==='news'){
      const target=new URL('news.html',location.href),article=authUrl.searchParams.get('article');
      if(article&&/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,119}$/.test(article))target.searchParams.set('article',article);
      postAuthReturn=target.href;
    }else if(page==='documents'){
      const target=new URL('documents.html',location.href),doc=authUrl.searchParams.get('doc');
      if(['terms','rules','privacy','rights','safety'].includes(doc))target.searchParams.set('doc',doc);
      postAuthReturn=target.href;
    }
    for(const param of ['auth','return','article','doc'])authUrl.searchParams.delete(param);
    history.replaceState(null,'',authUrl.href);
    restoreSession().then(async ok=>{if(!ok){openAuth(authRequested);return}if(postAuthReturn){await accountHeader.ready();const destination=postAuthReturn;postAuthReturn='';if(token)location.assign(destination)}});
    return;
  }
  const signInRequested=new URL(location.href).searchParams.get('signin')==='1';
  if(signInRequested){
    const url=new URL(location.href);url.searchParams.delete('signin');history.replaceState(null,'',url.href);
    void play();
  } else restoreSession();
})();

