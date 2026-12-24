// Підтримує часові механізми, пов’язані з роботою гри у фоновому режимі.

'use strict';
// Один незавершений такт; цей Worker використовується тільки прихованим ігровим циклом.
let timer = null;
self.onmessage = () => {
  clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    self.postMessage(0);
  }, 33);
};
