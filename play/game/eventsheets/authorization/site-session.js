// Єдина сесія KUBUMIX, отримана на офіційному сайті.
'use strict';
(() => {
  const storage=window.KUBUMIXBrowserSession;
  function read(){return storage?.read()||''}
  function save(token){return storage?.save(token)===true}
  function goToSite(){location.replace(new URL('../?signin=1',location.href).href)}
  window.siteSession=Object.freeze({read,save,goToSite});
  window.ACCOUNT_SERVICE_URL='https://vcfemeccohqyowkxrajv.supabase.co/functions/v1/account';
  if(!read())goToSite();
})();
