'use strict';
// Вбудований запуск оригінальної гри: один iframe, одна сесія, без токена в URL.
(() => {
  window.createKUBUMIXGameModal=({translate:t,onClosed=()=>{},onReturn=()=>{}})=>{
    const $=id=>document.getElementById(id);
    const dialog=$('gameDialog'),stage=$('gameStage'),loader=$('gameInitialLoading'),button=$('closeGame'),notice=$('gameCloseNotice');
    let frame=null,closing=false,forceClose=false,generation=0,noticeKey='';
    function translate(){notice.textContent=noticeKey?t(noticeKey):'';if(frame)frame.title=t('gameWindowTitle')}
    function setState(key){noticeKey=key;translate()}
    function open(){
      if(dialog.open)return false;
      ++generation;closing=false;forceClose=false;loader.hidden=false;button.disabled=false;setState('');
      dialog.showModal();button.focus({preventScroll:true});return true;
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
    // Escape belongs to the game (pointer lock / pause); closing the frame is explicit.
    dialog.addEventListener('cancel',event=>event.preventDefault());
    window.addEventListener('message',event=>{
      if(!frame||event.origin!==location.origin||event.source!==frame.contentWindow||event.data?.type!=='kubumix:game-return')return;
      dismiss('return');onReturn();
    });
    return Object.freeze({open,mount,dismiss,requestClose,active:()=>dialog.open,translate});
  };
})();
