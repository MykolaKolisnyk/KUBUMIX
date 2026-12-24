// Ресурси спорядження надходять з GLB-каталогу model-assets.js.
'use strict';

// До завантаження каталогу немає моделі снаряда. Після його готовності
// завантажувач встановлює функцію доступу до відповідного GLB.
function projectileArt() {
  return [];
}

// Очищаємо старі кеші, щоб у меню використовувалися тільки актуальні ресурси.
if (typeof iconCache !== 'undefined') iconCache.clear();
if (typeof meshPreviewCache !== 'undefined') meshPreviewCache.clear();
if (typeof heldCache !== 'undefined') heldCache.clear();
