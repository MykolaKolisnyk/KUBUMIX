// Єдина сесія KUBUMIX, отримана на офіційному сайті.
'use strict';
(() => {
  const storage=window.KUBUMIXBrowserSession;
  let guest=false;try{guest=!storage?.read()&&new URL(location.href).searchParams.get('guest')==='1'&&new URL(location.href).searchParams.get('embedded')==='1'&&window.parent!==window&&window.parent.location.origin===location.origin&&window.frameElement?.id==='gameFrame'&&window.parent.KUBUMIXClaimGuestLaunch?.(window)===true}catch{}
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
  window.siteSession=Object.freeze({read,save,goToSite,guest});
  window.ACCOUNT_SERVICE_URL='https://vcfemeccohqyowkxrajv.supabase.co/functions/v1/account';
  if(!guest&&!read())goToSite();
})();
