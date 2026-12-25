// Спільний стан екрана завантаження і підготовка меню.

'use strict';

const waitForDelay = (ms) => new Promise((r) => setTimeout(r, ms)),
  waitForPaint = () =>
    document.hidden
      ? Promise.resolve()
      : new Promise((resolve) => {
          let done = false;
          const finish = () => {
            if (done) return;
            done = true;
            clearTimeout(timer);
            resolve();
          };
          const timer = setTimeout(finish, 250);
          requestAnimationFrame(() => requestAnimationFrame(finish));
        });
let resourceLoadingInProgress = false,
  loadingRequestId = 0,
  onlineBattleLoading = null;
const baseHideLoadingScreen = hideLoadingScreen;
hideLoadingScreen = function () {
  if (!resourceLoadingInProgress) baseHideLoadingScreen();
};
const loadingProgressBar = boot.querySelector('.boottrack i'),
  deployButton = uiElement('button', 'ui-assetLoading-deployButton-button');
deployButton.id = 'bootReady';
deployButton.hidden = true;
deployButton.textContent = 'DEPLOY';
$('loadingScreenContent').append(deployButton);

function setLoadingProgress(n) {
  const match = onlineBattleLoading !== null && resourceLoadingInProgress,
    uk = gameLanguage === 'uk',
    pct = Math.round(
      clamp(
        match ? Number(n) || 0 : Math.max(window.startupLoadPercent || 0, Number(n) || 0),
        0,
        100
      )
    ),
    panel = $('loadingScreenContent');
  if (!match) window.startupLoadPercent = pct;
  // Лише остання частина початкового запуску (не завантаження карти).
  boot.toggleAttribute('data-menu-music-ready', !match && boot.hasAttribute('data-initial-load') && pct >= 88);
  bootReveal();
  boot.classList.toggle('mapLoad', match);
  boot.classList.toggle('resourcesFullyLoaded', pct === 100);
  loadingControlsGuide.hidden = !match;
  if (match) renderLoadGuide(uk);
  panel.classList.toggle('matchEquipmentPreviews', match);
  panel.querySelector('.loadingBrandMark').hidden = match;
  setLoadingHeading(match, uk);
  // Вимикаємо невизначену анімацію та встановлюємо фактичний прогрес смуги.
  loadingProgressBar.style.animation = 'none';
  loadingProgressBar.style.transform = 'none';
  setLoadingPercent(pct);
}

// Необов’язкові ресурси отримують обмежений час. Таймер прибирається навіть при
// миттєвій відповіді, а пізня відмова не створює необробленої помилки.
async function optionalStartupTask(task, limit) {
  let timer;
  try {
    await Promise.race([
      Promise.resolve().then(task).catch(() => {}),
      new Promise(resolve => { timer = setTimeout(resolve, limit); })
    ]);
  } finally {
    clearTimeout(timer);
  }
}

// Підготовка зображень для всіх вкладок. URL збігаються з фактичними джерелами img/CSS.
const menuImageCache = new Map();
async function preloadMenuImages() {
  // Гостьове меню не має магазину, кланів і нагород. Їхні зображення
  // доступні за потреби в бою, але не конкурують за канал при старті.
  const guest = window.accountService?.isGuest === true;
  const urls = new Set([
    ...mapFileNames.flatMap((name, i) => name ? [mapAsset(i, 'webp')] : []),
    ...mapsByGameMode[3].map(i => mapPreviewAsset(i, 3)),
    ...mapsByGameMode[5].map(i => mapPreviewAsset(i, 5)),
    ...(guest ? [] : [
    ...[...sprayAssetNames].map(key => sprayAsset({key})),
    ...battleCardArtCatalog.filter(i => i.cardIndex).map(i =>
      battleCardBackground(i.cardIndex).match(/^url\("(.*)"\)$/)?.[1]),
    ...window.clanCore.emblems.map(name => window.clanCore.emblemUrl(name)),
    ...['anniversary', 'autumn', 'birthday', 'christmas', 'community', 'compensation', 'defenders', 'easter', 'elite', 'event', 'halloween', 'independence', 'legendary', 'mystery', 'new_year', 'nicholas', 'player_birthday', 'playtester', 'special', 'spring', 'standard', 'summer', 'tournament', 'update', 'valentine', 'winter']
      .map(name => 'game/assets/gifts/' + name + '.webp?v=' + GAME_VERSION),
    'game/assets/gifts/standard.webp', 'game/assets/ui/kubcoin.webp'
    ]),
    'game/assets/ui/game-head.webp?v=2.0.540-v366'
  ].filter(Boolean));
  let next = 0;
  const paths = [...urls];
  await Promise.all(Array.from({length: 6}, async () => {
    while (next < paths.length) {
      if (typeof state !== 'undefined' && ['loading', 'play', 'chat', 'pause', 'teamselect'].includes(state) && window.mainMenuAssetsReady) return;
      const url = paths[next++];
      if (menuImageCache.has(url)) continue;
      const image = new Image();
      image.fetchPriority = 'low';
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => finish(Error('Menu image timed out: ' + url)), 25000);
        function finish(error) {
          clearTimeout(timer);
          image.onload = image.onerror = null;
          if (error) reject(error); else resolve();
        }
        image.onload = () => finish();
        image.onerror = () => finish(Error('Menu image unavailable: ' + url));
        image.src = url;
      }).catch(() => {});
      if (!image.naturalWidth) continue;
      // Легкі зображення карт залишаються в кеші браузера.
      menuImageCache.set(url, image);
    }
  }));
}
async function startupAssets() {
  // Шрифти, картинки, дані й атлас завантажуються паралельно, як і раніше.
  const menuImages = preloadMenuImages();
  menuImages.catch(() => {});
  const menuData = optionalStartupTask(() => Promise.allSettled([
    shopEconomy.refresh(),
    ...(window.accountService?.isGuest === true ? [] : [
      window.preloadPlayerLeaderboard?.(), window.preloadClanList?.(),
      window.preloadClanLeaderboard?.(), window.refreshGiftAlerts?.()
    ])
  ]), 6500);
  const fontReady = document.fonts
    ? optionalStartupTask(() => Promise.all([
        document.fonts.load(gameCanvasFont(400, 14), 'Українська English 0123456789'),
        document.fonts.load(gameCanvasFont(550, 14), 'Українська English 0123456789')
      ]), 8000)
    : Promise.resolve();
  await waitForPaint();
  if (window.startupError) return;
  await window.loadingStages.track([
    ['textures', async () => {
      // Критичні текстури не пропускаємо: зависання завершується штатною помилкою запуску.
      const [atlasOK, library] = await Promise.all([
        requireStartup('MATERIAL_ATLAS', materialAtlasLoad),
        requireStartup('BLOCK_MATERIAL_LIBRARY', blockMaterialLibrary)
      ]);
      if (!atlasOK && cfg.textures !== false)
        throw Object.assign(Error('Material texture atlas unavailable'), { code: 'MATERIAL_TEXTURES' });
      if (library) {
        blockModelMaterials = library.rows;
        palette = blockPalette();
      }
    }],
    ['images', () => optionalStartupTask(() => menuImages, 2500)],
    ['fonts', () => fontReady],
    ['data', () => window.accountService?.platformQA ? Promise.resolve() : optionalStartupTask(() => menuData, 1800)]
  ], 78, 94, setLoadingProgress);
  if (window.startupError) return;
  // Необов'язкові 3D-мініатюри створюємо лише для показаних карток. Модулі, стилі, спільні моделі й атласи меню вже підготовлені.
  setLoadingProgress(98);
  await waitForPaint();
}
