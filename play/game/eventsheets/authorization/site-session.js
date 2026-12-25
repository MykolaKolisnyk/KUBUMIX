// Єдина сесія KUBUMIX, отримана на офіційному сайті.
'use strict';
(() => {
  const storage=window.KUBUMIXBrowserSession;
  let guest=false,guestCaptcha='';
  const languageKey='kubumix.site.language',languages=new Set(['en','uk','pl','de','es','pt-BR','fr','tr','it','id','cs','ro']);
  function hasSiteFrame(){
    try{return new URL(location.href).searchParams.get('embedded')==='1'&&window.parent!==window&&window.parent.location.origin===location.origin&&window.frameElement?.id==='gameFrame'}catch{return false}
  }
  function language(){
    try{if(hasSiteFrame()){const code=window.parent.document.documentElement.lang;if(languages.has(code))return code}}catch{}
    try{const code=localStorage.getItem(languageKey);if(languages.has(code))return code}catch{}
    return 'en';
  }
  function watchLanguage(callback){
    if(typeof callback!=='function')return;
    const notify=()=>callback(language());
    if(hasSiteFrame()){
      const doc=window.parent.document;
      doc.addEventListener('kubumix:site-language-changed',notify);
      window.addEventListener('pagehide',()=>doc.removeEventListener('kubumix:site-language-changed',notify),{once:true});
    }else window.addEventListener('storage',event=>{if(event.key===languageKey||event.key===null)notify()});
  }
  document.documentElement.lang=language();
  try{
    const query=new URL(location.href).searchParams;
    if(!storage?.read()&&query.get('guest')==='1'&&query.get('embedded')==='1'&&window.parent!==window&&window.parent.location.origin===location.origin&&window.frameElement?.id==='gameFrame'){
      const proof=window.parent.KUBUMIXClaimGuestLaunch?.(window);
      if(typeof proof==='string'&&proof.length>0&&proof.length<=2048&&!/\s/.test(proof)){
        guestCaptcha=proof;guest=true;
      }
    }
  }catch{}
  function takeGuestCaptcha(){const proof=guestCaptcha;guestCaptcha='';return proof}
  function read(){return guest?'':storage?.read()||''}
  function save(token){return guest?true:storage?.save(token)===true}
  function goToSite(forSignIn=true){
    try{
      if(new URL(location.href).searchParams.get('embedded')==='1'&&window.parent!==window&&window.parent.location.origin===location.origin&&window.frameElement?.id==='gameFrame'){
        window.parent.postMessage({type:'kubumix:game-return'},location.origin);return;
      }
    }catch{}
    location.replace(new URL(forSignIn?'../?signin=1':'../',location.href).href);
  }
  window.siteSession=Object.freeze({read,save,goToSite,guest,takeGuestCaptcha,language,watchLanguage});
  window.ACCOUNT_SERVICE_URL='https://vcfemeccohqyowkxrajv.supabase.co/functions/v1/account';
  if(!guest&&!read())goToSite();
})();
