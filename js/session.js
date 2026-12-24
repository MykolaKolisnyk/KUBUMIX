'use strict';
// Один сеанс KUBUMIX для сайту й гри. Паролі та дані профілю тут не зберігаються.
(() => {
  const key='kubumix.site.session';
  const valid=token=>typeof token==='string'&&/^[A-Za-z0-9_-]{43}$/.test(token);
  function get(storage){try{const token=window[storage].getItem(key);return valid(token)?token:''}catch{return ''}}
  function remove(storage){try{window[storage].removeItem(key)}catch{}}
  function put(storage,token){try{if(get(storage)!==token)window[storage].setItem(key,token);return get(storage)===token}catch{return false}}
  function read(){return get('sessionStorage')||get('localStorage')}
  function remembered(token=read()){return valid(token)&&get('localStorage')===token}
  function clear(){remove('sessionStorage');remove('localStorage');return !read()}
  function save(token,remember=remembered(token)){
    if(!valid(token))return clear();
    if(remember&&put('localStorage',token)){remove('sessionStorage');return read()===token}
    if(!put('sessionStorage',token))return false;
    remove('localStorage');return read()===token;
  }
  window.KUBUMIXBrowserSession=Object.freeze({key,read,save,clear,remembered});
})();
