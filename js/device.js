'use strict';
(() => {
  const mobile=()=> {
    const n=navigator, ua=n.userAgent||'';
    if(n.userAgentData?.mobile||/Android|iPhone|iPad|iPod|Windows Phone|Mobile|Silk|Kindle/i.test(ua))return true;
    if(/Macintosh|MacIntel/i.test(ua+' '+(n.platform||''))&&n.maxTouchPoints>1)return true;
    return Number(n.maxTouchPoints)>0&&matchMedia('(pointer:coarse) and (hover:none)').matches&&!matchMedia('(any-pointer:fine) and (any-hover:hover)').matches&&Math.min(screen.width,screen.height)<=900;
  };
  window.KUBUMIXDevice=Object.freeze({mobile});
})();
