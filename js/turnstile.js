'use strict';
// Cloudflare Turnstile: токен одноразовий, перевірку виконує лише сервер.
(() => {
  const SITE_KEY = '0x4AAAAAAHA_UUSpRUBiypCq';
  // Мова віджета відповідає мові сайту, а не налаштуванням браузера.
  const LANGUAGES = Object.freeze({en:'en',uk:'uk',cs:'cs',de:'de',es:'es',fr:'fr',id:'id',it:'it',pl:'pl', 'pt-br':'pt-br',ro:'ro',tr:'tr'});
  const widgetLanguage=()=>LANGUAGES[String(document.documentElement.lang||'en').toLowerCase()]||'en';
  let scriptPromise = null;
  function loadScript(){
    if(window.turnstile?.render)return Promise.resolve(window.turnstile);
    if(scriptPromise)return scriptPromise;
    scriptPromise=new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      let done=false;
      const finish=ok=>{if(done)return;done=true;clearTimeout(timer);if(ok&&window.turnstile?.render)resolve(window.turnstile);else{script.remove();scriptPromise=null;reject(new Error('turnstile_unavailable'))}};
      const timer=setTimeout(()=>finish(false),15000);
      script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async=true;script.onload=()=>finish(true);script.onerror=()=>finish(false);
      document.head.append(script);
    });
    return scriptPromise;
  }
  window.createKUBUMIXTurnstile=({container,translate,onChange})=>{
    const canvas=container.querySelector('.captcha-widget'),status=container.querySelector('.captcha-status'),retry=container.querySelector('.captcha-retry');
    let widget=null,action='',token='',validUntil=0,generation=0,api=null,timer=0,statusKey='captchaPending';
    const emit=()=>onChange?.();
    const paint=()=>{status.textContent=translate(statusKey);status.hidden=!statusKey;retry.textContent=translate('captchaRetry')};
    function clearToken(){token='';validUntil=0;clearTimeout(timer);timer=0;emit()}
    function fail(key='captchaUnavailable'){clearToken();statusKey=key;retry.hidden=false;paint()}
    function stop(){generation++;action='';if(widget!==null&&api){try{api.remove(widget)}catch{}}widget=null;clearToken();canvas.replaceChildren();statusKey='captchaPending';retry.hidden=true;paint()}
    function start(next){
      stop();action=next;const current=generation;paint();
      void loadScript().then(loaded=>{
        if(generation!==current||action!==next)return;
        api=loaded;
        try{
          widget=api.render(canvas,{
            sitekey:SITE_KEY,action:next,theme:'dark',language:widgetLanguage(),size:container.clientWidth>0&&container.clientWidth<300?'compact':'flexible',
            appearance:'always','response-field':false,retry:'never','refresh-expired':'manual','refresh-timeout':'manual',
            callback(value){if(generation!==current)return;if(typeof value!=='string'||!value||value.length>2048){fail();return}token=value;validUntil=Date.now()+285000;retry.hidden=true;statusKey='';paint();clearTimeout(timer);timer=setTimeout(()=>{if(generation===current)fail('captchaExpired')},285000);emit()},
            'expired-callback':()=>{if(generation===current)fail('captchaExpired')},
            'timeout-callback':()=>{if(generation===current)fail('captchaExpired')},
            'error-callback':()=>{if(generation===current)fail();return true},
            'unsupported-callback':()=>{if(generation===current)fail()}
          });
        }catch{if(generation===current)fail()}
      }).catch(()=>{if(generation===current)fail()})
    }
    function reset(){if(action)start(action)}
    function ready(){return Boolean(token&&Date.now()<validUntil)}
    function take(){if(!ready()){if(action)reset();return ''}const result=token;clearToken();return result}
    retry.addEventListener('click',reset);
    retry.hidden=true;paint();
    return Object.freeze({start,stop,reset,ready,take,translate:paint,active:()=>Boolean(action)})
  }
})();
