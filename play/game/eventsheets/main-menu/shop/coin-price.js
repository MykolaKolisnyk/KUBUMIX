// Єдиний компонент відображення ціни в кубкоїнах з іконкою та числом.
'use strict';
// Створює DOM-вузол ціни; клас дозволяє застосовувати стилі відповідного розділу.
function shopCoinPrice(value, cls = 'shopCoinPrice') {
  const n = document.createElement('span'), img = document.createElement('img'), text = document.createElement('span');
  n.className = cls;
  img.className = 'ui-shopSystem-coin-img';
  img.src = 'game/assets/ui/kubcoin.webp';
  img.alt = '';
  text.className = 'ui-shopSystem-coin-n-span';
  text.textContent = String(value);
  n.append(img, text);
  return n;
}
