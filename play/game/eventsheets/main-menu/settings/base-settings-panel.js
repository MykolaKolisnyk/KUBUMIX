// Базова форма налаштувань.

'use strict';

function settings(paused = false) {
  const touch = window.gameTouchInput?.enabled?.() ??
    window.matchMedia?.('(pointer: coarse) and (hover: none)').matches;
  const sensitivityKey = touch ? 'touchSensitivity' : 'sensitivity';
  const sensitivityLabel = touch ? 'TOUCH SENSITIVITY' : 'MOUSE SENSITIVITY';
  modal(
    'SETTINGS',
    `<div class="setting">${sensitivityLabel} <input id="sens" type="range" min=".25" max="${touch ? 3 : 2.5}" step=".05" value="${cfg[sensitivityKey]}"></div><div class="setting">VOLUME <input id="vol" type="range" min="0" max="1" step=".05" value="${cfg.volume}"></div><div class="setting">GRAPHICS <select class="ui-quality" id="quality"><option value="0">LOW</option><option value="1">MEDIUM</option><option value="2">HIGH</option><option value="3">ULTRA</option></select></div><div class="setting">ANTIALIASING <select id="legacyResolutionSelector"><option value="1">OFF</option><option value="1.1">LOW</option><option value="1.25">MEDIUM</option><option value="1.4">HIGH</option><option value="1.5">ULTRA</option></select></div><div class="setting">SHADOW QUALITY <select id="legacyShadowQualitySelector"><option value="0">OFF</option><option value="512">LOW</option><option value="1024">MEDIUM</option><option value="2048">HIGH</option><option value="4096">ULTRA</option></select></div>`,
    [
      [
        gameLanguage === 'uk' ? "ЗА ЗАМОВЧУВАННЯМ" : "DEFAULTS",
        () => {
          Object.assign(cfg, {
            [sensitivityKey]: 1,
            volume: 0.45,
            quality: 1,
            ssaa: defaultGameSettings.ssaa,
            shadowQuality: defaultGameSettings.shadowQuality,
            audio_world: 1,
            audio_combat: 1,
            audio_feedback: 1
          });
          setAdaptiveResolution(true);
          setGraphicsQuality(1);
          save();
          settings(paused);
        },
        true
      ],
      [
        gameLanguage === 'uk' ? "ЗАКРИТИ" : "CLOSE",
        () => {
          closeModal();
          if (paused) {
            state = 'play';
            lock();
          }
        }
      ]
    ]
  );
  $('quality').value = cfg.quality;
  for (const [id, key, apply] of [
    ['legacyResolutionSelector', 'ssaa', setAntialiasing],
    ['legacyShadowQualitySelector', 'shadowQuality', setShadowQuality]
  ]) {
    const field = $(id);
    field.value = cfg[key];
    field.onchange = () => { apply(field.value); save(); };
  }
  for (const [id, key] of [
    ['sens', sensitivityKey],
    ['vol', 'volume'],
    ['quality', 'quality']
  ])
    $(id).oninput = () => {
      if (key === 'quality') setGraphicsQuality($(id).value);
      else cfg[key] = +$(id).value;
      if (key === 'volume' && audio && master)
        master.gain.setTargetAtTime(cfg.volume * 0.78, audio.currentTime, 0.025);
      save();
    };
}
