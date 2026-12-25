// Єдина сесія KUBUMIX, отримана на офіційному сайті.
'use strict';
(() => {
  const storage=window.KUBUMIXBrowserSession;
  let guest=false,guestCaptcha='';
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
  window.siteSession=Object.freeze({read,save,goToSite,guest,takeGuestCaptcha});
  window.ACCOUNT_SERVICE_URL='https://vcfemeccohqyowkxrajv.supabase.co/functions/v1/account';
  if(!guest&&!read())goToSite();
})();
