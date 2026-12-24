'use strict';
 
(() => {
  window.createKUBUMIXGameModal=({translate:t,onClosed=()=>{},onReturn=()=>{}})=>{
    const $=id=>document.getElementById(id);
    const dialog=$('gameDialog'),stage=$('gameStage'),loader=$('gameInitialLoading'),button=$('closeGame'),notice=$('gameCloseNotice');
    const gameWindow=dialog.querySelector('.game-window'),fullButton=$('fullscreenGame'),fullIcon=$('gameFullscreenIcon');
    let frame=null,closing=false,forceClose=false,generation=0,noticeKey='';
    const activeFull=()=>document.fullscreenElement===gameWindow;
    const mobile=()=>matchMedia('(pointer:coarse) and (hover:none)').matches;
    function syncFullscreen(){
      const active=activeFull(),label=t(active?'gameFullscreenExit':'gameFullscreen');
      fullButton.hidden=!document.fullscreenEnabled;
      fullButton.setAttribute('aria-pressed',String(active));
      fullButton.setAttribute('aria-label',label);fullButton.title=label;
      fullIcon.setAttribute('d',active?'M4 9h5V4m11 5h-5V4M9 20v-5H4m11 5v-5h5':'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5');
    }
    async function toggleFullscreen(automatic=false){
      if(!dialog.open||closing||!document.fullscreenEnabled)return false;
      try{
        if(activeFull())await document.exitFullscreen();
        else{await gameWindow.requestFullscreen();frame?.focus({preventScroll:true})}
        if(noticeKey==='gameFullscreenFailed')setState('');
        return true;
      }catch{if(!automatic)setState('gameFullscreenFailed');return false}
      finally{syncFullscreen()}
    }
    window.KUBUMIXGameFullscreen=Object.freeze({active:activeFull,toggle:toggleFullscreen});
    fullButton.addEventListener('click',()=>toggleFullscreen());
    document.addEventListener('fullscreenchange',syncFullscreen);
    syncFullscreen();
    function translate(){notice.textContent=noticeKey?t(noticeKey):'';if(frame)frame.title=t('gameWindowTitle');syncFullscreen()}
    function setState(key){noticeKey=key;translate()}
    function open(){
      if(dialog.open)return false;
      ++generation;closing=false;forceClose=false;loader.hidden=false;button.disabled=false;setState('');
      dialog.classList.toggle('mobile-game',mobile());dialog.showModal();syncFullscreen();button.focus({preventScroll:true});if(mobile()&&document.fullscreenEnabled&&navigator.userActivation?.isActive)void toggleFullscreen(true);return true;
    }
    function mount(){
      if(!dialog.open||frame)return false;
      const ready=++generation;
      const node=document.createElement('iframe');
      node.id='gameFrame';node.className='game-frame';node.title=t('gameWindowTitle');node.allow='autoplay; fullscreen; gamepad';node.allowFullscreen=true;node.referrerPolicy='no-referrer';
      node.addEventListener('load',()=>{if(frame===node&&dialog.open&&generation===ready){loader.hidden=true;node.focus({preventScroll:true})}});
      const url=new URL('play/',location.href);url.searchParams.set('embedded','1');node.src=url.href;
      frame=node;stage.append(node);return true;
    }
    function dismiss(reason='user'){
      if(!dialog.open)return;
      if(activeFull())document.exitFullscreen().catch(()=>{});
      const mounted=!!frame;++generation;closing=false;forceClose=false;button.disabled=false;setState('');
      const node=frame;frame=null;
      if(node){try{const d=node.contentDocument;d?.exitPointerLock?.()}catch{}node.remove()}
      loader.hidden=false;dialog.close();onClosed(reason,mounted);
    }
    async function requestClose(){
      if(!dialog.open||closing)return;
      if(forceClose||!frame){dismiss('user');return}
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
      dismiss('return');onReturn();
    });
    return Object.freeze({open,mount,dismiss,requestClose,active:()=>dialog.open,translate});
  };
})();
