// Єдина сесія KUBUMIX, отримана на офіційному сайті.
'use strict';
(() => {
  const key='kubumix.site.session';
  const valid=token=>/^[A-Za-z0-9_-]{43}$/.test(token||'');
  function read(){try{const t=sessionStorage.getItem(key);return valid(t)?t:''}catch{return ''}}
  function save(token){try{if(token&&valid(token))sessionStorage.setItem(key,token);else sessionStorage.removeItem(key);return read()===(token||'')}catch{return false}}
  function goToSite(){location.replace(new URL('../?signin=1',location.href).href)}
  window.siteSession=Object.freeze({read,save,goToSite});
  window.ACCOUNT_SERVICE_URL='https://vcfemeccohqyowkxrajv.supabase.co/functions/v1/account';
  if(!read())goToSite();
})();
