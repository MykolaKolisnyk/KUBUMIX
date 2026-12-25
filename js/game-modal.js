'use strict';
 
(() => {
  window.createKUBUMIXGameModal=({translate:t,onClosed=()=>{},onReturn=()=>{}})=>{
    const $=id=>document.getElementById(id);
    const dialog=$('gameDialog'),stage=$('gameStage'),loader=$('gameInitialLoading'),button=$('closeGame'),notice=$('gameCloseNotice');
    const gameWindow=dialog.querySelector('.game-window'),fullButton=$('fullscreenGame'),fullIcon=$('gameFullscreenIcon');
    let frame=null,isGuest=false,guestPermit='',closing=false,forceClose=false,generation=0,noticeKey='';
    const activeFull=()=>document.fullscreenElement===gameWindow;
    const toolbar=gameWindow.querySelector('.game-toolbar'),reveal=$('gameToolbarReveal');
    let hideTimer=0;
    function setToolbar(visible){gameWindow.classList.toggle('toolbar-visible',visible);toolbar.inert=activeFull()&&!visible;reveal.setAttribute('aria-expanded',String(activeFull()&&visible))}
    function showToolbar(){clearTimeout(hideTimer);setToolbar(true)}
    function hideToolbar(delay=180){clearTimeout(hideTimer);hideTimer=setTimeout(()=>{if(activeFull()&&!noticeKey&&!toolbar.matches(':hover')&&!reveal.matches(':hover'))setToolbar(false)},delay)}
    reveal.addEventListener('pointerenter',showToolbar);reveal.addEventListener('pointerleave',()=>hideToolbar());
    reveal.addEventListener('focus',showToolbar);reveal.addEventListener('click',()=>{showToolbar();fullButton.focus({preventScroll:true})});
    toolbar.addEventListener('pointerenter',showToolbar);toolbar.addEventListener('pointerleave',()=>hideToolbar());
    toolbar.addEventListener('focusin',showToolbar);toolbar.addEventListener('focusout',()=>hideToolbar());
    function syncFullscreen(){
      const active=activeFull(),label=t(active?'gameFullscreenExit':'gameFullscreen');
      fullButton.hidden=!document.fullscreenEnabled;reveal.hidden=!active;toolbar.inert=active&&!gameWindow.classList.contains('toolbar-visible');
      fullButton.setAttribute('aria-pressed',String(active));
      fullButton.setAttribute('aria-label',label);fullButton.title=label;
      fullIcon.setAttribute('d',active?'M4 9h5V4m11 5h-5V4M9 20v-5H4m11 5v-5h5':'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5');
    }
    async function toggleFullscreen(){
      if(!dialog.open||closing||!document.fullscreenEnabled)return false;
      try{
        if(activeFull())await document.exitFullscreen();
        else{await gameWindow.requestFullscreen();frame?.focus({preventScroll:true})}
        if(noticeKey==='gameFullscreenFailed')setState('');
        return true;
      }catch{setState('gameFullscreenFailed');return false}
      finally{syncFullscreen()}
    }
    window.KUBUMIXGameFullscreen=Object.freeze({active:activeFull,toggle:toggleFullscreen});
    fullButton.addEventListener('click',()=>toggleFullscreen());
    document.addEventListener('fullscreenchange',()=>{syncFullscreen();if(activeFull()){showToolbar();hideToolbar(1400)}else{clearTimeout(hideTimer);setToolbar(false)}});
    syncFullscreen();
    function translate(){notice.textContent=noticeKey?t(noticeKey):'';if(frame)frame.title=t('gameWindowTitle');syncFullscreen()}
    function setState(key){noticeKey=key;translate();if(key)showToolbar();else hideToolbar()}
    function open(){
      if(dialog.open)return false;
      ++generation;closing=false;forceClose=false;loader.hidden=false;button.disabled=false;setState('');
      if(window.KUBUMIXDevice?.mobile())return false;
      dialog.showModal();syncFullscreen();button.focus({preventScroll:true});return true;
    }
    function mount(guest=false,captchaToken=''){
      if(!dialog.open||frame)return false;
      if(guest===true&&(!captchaToken||typeof captchaToken!=='string'||captchaToken.length>2048||/\s/.test(captchaToken)))return false;
      const ready=++generation;isGuest=guest===true;guestPermit=isGuest?captchaToken:'';
      const node=document.createElement('iframe');
      node.id='gameFrame';node.className='game-frame';node.title=t('gameWindowTitle');node.allow='autoplay; fullscreen; gamepad';node.referrerPolicy='no-referrer';
      node.addEventListener('load',()=>{if(frame===node&&dialog.open&&generation===ready){loader.hidden=true;node.focus({preventScroll:true})}});
      const url=new URL('play/',location.href);url.searchParams.set('embedded','1');if(isGuest)url.searchParams.set('guest','1');url.searchParams.set('launch',Date.now().toString(36)+'-'+ready);node.src=url.href;
      frame=node;stage.append(node);return true;
    }
    function dismiss(reason='user'){
      if(!dialog.open)return;
      clearTimeout(hideTimer);setToolbar(false);
      if(activeFull())document.exitFullscreen().catch(()=>{});
      const mounted=!!frame;++generation;closing=false;forceClose=false;button.disabled=false;setState('');
      const node=frame;frame=null;isGuest=false;guestPermit='';
      if(node){try{const d=node.contentDocument;d?.exitPointerLock?.()}catch{}node.remove()}
      loader.hidden=false;dialog.close();onClosed(reason,mounted);
    }
    async function requestClose(){
      if(!dialog.open||closing)return;
      if(forceClose||!frame||isGuest){dismiss('user');return}
      const node=frame,request=generation;
      let service=null;try{service=node.contentWindow?.accountService}catch{}
      if(!service?.signedIn||typeof service.flush!=='function'){dismiss('user');return}
      closing=true;button.disabled=true;setState('gameSaving');
      let saved=false,timeout;
      try{
        saved=await Promise.race([Promise.resolve(service.flush()).then(value=>value===true),new Promise(resolve=>{timeout=setTimeout(()=>resolve(false),5000)})]);
      }catch{}finally{clearTimeout(timeout)}
      if(request!==generation||frame!==node||!dialog.open)return;
      if(saved){dismiss('user');return}
      closing=false;button.disabled=false;forceClose=true;setState('gameCloseUnsaved');button.focus({preventScroll:true});
    }
    button.addEventListener('click',requestClose);
     
    dialog.addEventListener('cancel',event=>event.preventDefault());
    window.addEventListener('message',event=>{
      if(!frame||event.origin!==location.origin||event.source!==frame.contentWindow||event.data?.type!=='kubumix:game-return')return;
      const returningGuest=isGuest;dismiss('return');onReturn(returningGuest);
    });
    window.KUBUMIXClaimGuestLaunch=source=>{if(!isGuest||!guestPermit||source!==frame?.contentWindow)return false;const proof=guestPermit;guestPermit='';return proof};
    return Object.freeze({open,mount,dismiss,requestClose,active:()=>dialog.open,guest:()=>isGuest,translate});
  };
})();
