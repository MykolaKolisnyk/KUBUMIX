'use strict';
 
(() => {
  const key='kubumix.site.session',profileKey='kubumix.site.profile';
  const valid=token=>typeof token==='string'&&/^[A-Za-z0-9_-]{43}$/.test(token);
  function get(storage){try{const token=window[storage].getItem(key);return valid(token)?token:''}catch{return ''}}
  function remove(storage){try{window[storage].removeItem(key)}catch{}}
  function put(storage,token){try{if(get(storage)!==token)window[storage].setItem(key,token);return get(storage)===token}catch{return false}}
  function read(){return get('sessionStorage')||get('localStorage')}
  function remembered(token=read()){return valid(token)&&get('localStorage')===token}
  function invalidateProfile(){for(const storage of ['sessionStorage','localStorage'])try{window[storage].removeItem(profileKey)}catch{}}
  function readProfile(token=read()){
    if(!valid(token)||read()!==token)return null;
    try{const value=JSON.parse(window[remembered(token)?'localStorage':'sessionStorage'].getItem(profileKey)||'null');return value&&value.marker===token.slice(0,12)&&Number.isFinite(value.at)&&value.data?value:null}catch{return null}
  }
  function saveProfile(token,data){
    if(!valid(token)||read()!==token||!data)return false;
    const storage=remembered(token)?'localStorage':'sessionStorage',other=storage==='localStorage'?'sessionStorage':'localStorage';
    try{window[storage].setItem(profileKey,JSON.stringify({marker:token.slice(0,12),at:Date.now(),data}));try{window[other].removeItem(profileKey)}catch{}return true}catch{return false}
  }
  function clear(){remove('sessionStorage');remove('localStorage');invalidateProfile();return !read()}
  function save(token,remember=remembered(token)){
    if(!valid(token))return clear();
    if(read()!==token)invalidateProfile();
    if(remember&&put('localStorage',token)){remove('sessionStorage');return read()===token}
    if(!put('sessionStorage',token))return false;
    remove('localStorage');return read()===token;
  }
  window.KUBUMIXBrowserSession=Object.freeze({key,profileKey,read,save,clear,remembered,readProfile,saveProfile,invalidateProfile});
})();
