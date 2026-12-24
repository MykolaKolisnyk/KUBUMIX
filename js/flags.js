'use strict';
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  // Повноколірні прапори мов уже в бібліотеці іконок: без запиту зображення при відкритті вкладки.
  const languageFlagMarkup = Object.freeze({
    "cs": "<rect x=\"0\" y=\"0\" width=\"36\" height=\"12\" fill=\"#fff\" /><rect x=\"0\" y=\"12\" width=\"36\" height=\"12\" fill=\"#d7141a\" /><path fill=\"#11457e\" d=\"M0 0 18 12 0 24Z\" />",
    "de": "<rect x=\"0\" y=\"0\" width=\"36\" height=\"8\" fill=\"#000\" /><rect x=\"0\" y=\"8\" width=\"36\" height=\"8\" fill=\"#dd0000\" /><rect x=\"0\" y=\"16\" width=\"36\" height=\"8\" fill=\"#ffce00\" />",
    "en": "<rect x=\"0\" y=\"0\" width=\"36\" height=\"24\" fill=\"#163b78\" /><path d=\"M0 0L36 24M36 0L0 24\" stroke=\"#fff\" stroke-width=\"5.4\" /><path d=\"M0 0L36 24M36 0L0 24\" stroke=\"#cf142b\" stroke-width=\"2.1\" /><path d=\"M18 0V24M0 12H36\" stroke=\"#fff\" stroke-width=\"7.8\" /><path d=\"M18 0V24M0 12H36\" stroke=\"#cf142b\" stroke-width=\"4.5\" />",
    "es": "<rect x=\"0\" y=\"0\" width=\"36\" height=\"24\" fill=\"#aa151b\" /><rect x=\"0\" y=\"6\" width=\"36\" height=\"12\" fill=\"#f1bf00\" /><g transform=\"translate(9 8)\"><path fill=\"#aa151b\" d=\"M0 1h5v5q-2.5 3-5 0z\" /><path fill=\"#fff\" d=\"M.6 2h1.7v2H.6zM2.7 4h1.7v2H2.7z\" /><path stroke=\"#9b7327\" stroke-width=\".6\" d=\"M0 0h5M-1 2v5M6 2v5\" /><path fill=\"#f2cb55\" d=\"M0 0 1-1 2 0 3-1 4 0 5-1v2H0z\" /></g>",
    "fr": "<rect x=\"0\" y=\"0\" width=\"12\" height=\"24\" fill=\"#0055a4\" /><rect x=\"12\" y=\"0\" width=\"12\" height=\"24\" fill=\"#fff\" /><rect x=\"24\" y=\"0\" width=\"12\" height=\"24\" fill=\"#ef4135\" />",
    "id": "<rect x=\"0\" y=\"0\" width=\"36\" height=\"12\" fill=\"#ce1126\" /><rect x=\"0\" y=\"12\" width=\"36\" height=\"12\" fill=\"#fff\" />",
    "it": "<rect x=\"0\" y=\"0\" width=\"12\" height=\"24\" fill=\"#009246\" /><rect x=\"12\" y=\"0\" width=\"12\" height=\"24\" fill=\"#fff\" /><rect x=\"24\" y=\"0\" width=\"12\" height=\"24\" fill=\"#ce2b37\" />",
    "pl": "<rect x=\"0\" y=\"0\" width=\"36\" height=\"12\" fill=\"#fff\" /><rect x=\"0\" y=\"12\" width=\"36\" height=\"12\" fill=\"#dc143c\" />",
    "pt-BR": "<rect x=\"0\" y=\"0\" width=\"36\" height=\"24\" fill=\"#009b3a\" /><path fill=\"#ffdf00\" d=\"M18 3 33 12 18 21 3 12Z\" /><circle cx=\"18\" cy=\"12\" r=\"6.5\" fill=\"#002776\" /><path d=\"M12 10Q19 8 24 14\" fill=\"none\" stroke=\"#fff\" stroke-width=\"1.5\" /><polygon fill=\"#fff\" points=\"15.000,12.600 15.090,12.876 15.380,12.876 15.145,13.047 15.235,13.324 15.000,13.153 14.765,13.324 14.855,13.047 14.620,12.876 14.910,12.876\" /><polygon fill=\"#fff\" points=\"17.000,14.300 17.090,14.576 17.380,14.576 17.145,14.747 17.235,15.024 17.000,14.853 16.765,15.024 16.855,14.747 16.620,14.576 16.910,14.576\" /><polygon fill=\"#fff\" points=\"21.000,14.600 21.090,14.876 21.380,14.876 21.145,15.047 21.235,15.324 21.000,15.153 20.765,15.324 20.855,15.047 20.620,14.876 20.910,14.876\" /><polygon fill=\"#fff\" points=\"19.000,13.400 19.090,13.676 19.380,13.676 19.145,13.847 19.235,14.124 19.000,13.953 18.765,14.124 18.855,13.847 18.620,13.676 18.910,13.676\" /><polygon fill=\"#fff\" points=\"22.000,12.500 22.090,12.776 22.380,12.776 22.145,12.947 22.235,13.224 22.000,13.053 21.765,13.224 21.855,12.947 21.620,12.776 21.910,12.776\" /><polygon fill=\"#fff\" points=\"14.000,11.400 14.090,11.676 14.380,11.676 14.145,11.847 14.235,12.124 14.000,11.953 13.765,12.124 13.855,11.847 13.620,11.676 13.910,11.676\" /><polygon fill=\"#fff\" points=\"19.600,8.900 19.690,9.176 19.980,9.176 19.745,9.347 19.835,9.624 19.600,9.453 19.365,9.624 19.455,9.347 19.220,9.176 19.510,9.176\" />",
    "ro": "<rect x=\"0\" y=\"0\" width=\"12\" height=\"24\" fill=\"#002b7f\" /><rect x=\"12\" y=\"0\" width=\"12\" height=\"24\" fill=\"#fcd116\" /><rect x=\"24\" y=\"0\" width=\"12\" height=\"24\" fill=\"#ce1126\" />",
    "tr": "<rect x=\"0\" y=\"0\" width=\"36\" height=\"24\" fill=\"#e30a17\" /><circle cx=\"13\" cy=\"12\" r=\"6.4\" fill=\"#fff\" /><circle cx=\"14.8\" cy=\"12\" r=\"5.15\" fill=\"#e30a17\" /><polygon fill=\"#fff\" points=\"22.000,8.800 22.719,11.011 25.043,11.011 23.163,12.378 23.881,14.589 22.000,13.222 20.119,14.589 20.837,12.378 18.957,11.011 21.281,11.011\" />",
    "uk": "<rect x=\"0\" y=\"0\" width=\"36\" height=\"12\" fill=\"#0057b7\" /><rect x=\"0\" y=\"12\" width=\"36\" height=\"12\" fill=\"#ffd700\" />",
  });
  window.createLanguageFlag = function (code) {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 36 24');
    svg.setAttribute('width', '36');
    svg.setAttribute('height', '24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    if (Object.hasOwn(languageFlagMarkup, code)) svg.innerHTML = languageFlagMarkup[code];
    return svg;
  };
})();
