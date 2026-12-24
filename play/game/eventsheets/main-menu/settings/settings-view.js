// Відображення налаштувань меню та бою, захоплення клавіш і скидання категорій.
'use strict';

function createMenuSettings({ root, tr, el, btn, openDropdown, ui, q, nav, options, other, syncMusic, resetScroll, paint, createMenuChoiceButtons, getSectionState }) {
  let settingsTab = 3, lastSettings = '', controlsDeviceOverride = null;
  // Вибір профілю керування не змінює фактичний пристрій, тому ПК може
  // налаштувати сенсорний профіль наперед і навпаки.
  function selectedControlsDevice() {
    if (controlsDeviceOverride) return controlsDeviceOverride;
    return (window.gameTouchInput?.enabled?.() ??
      window.matchMedia?.('(pointer: coarse) and (hover: none)').matches) ? 'touch' : 'pc';
  }
  function pairSettingsCards(cards) {
    const children = Array.from(cards.children),
      sections = children.filter((n) => n.tagName === 'SECTION'),
      extras = children.filter((n) => n.tagName !== 'SECTION');
    // Зберігаємо змістовний порядок секцій, визначений категорією.
    cards.replaceChildren(...sections, ...extras);
  }
  let closeControlCapture = () => {};
  function openControlCapture(kind, id, label, trigger, rows) {
    closeControlCapture();
    const overlay = el('div', 'gameQuestion controlBindingCapture'),
      panel = el('section', 'gameQuestionPanel'),
      prompt = el('h2', 'bindingCapturePrompt',
        kind === 'mouse'
          ? tr("PRESS A MOUSE BUTTON...", "НАТИСНІТЬ КНОПКУ МИШІ...")
          : tr("PRESS A KEY...", "НАТИСНІТЬ КЛАВІШУ...")),
      counter = el('span', 'bindingCaptureCountdown', '5'),
      status = el('p', 'bindingCaptureStatus');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', label);
    panel.tabIndex = -1;
    counter.setAttribute('aria-hidden', 'true');
    status.setAttribute('aria-live', 'polite');
    status.hidden = true;
    panel.append(prompt, counter, status);
    overlay.append(panel);
    (document.fullscreenElement || document.body).append(overlay);
    const deadline = performance.now() + 5000;
    let timer = 0, finished = false;
    function tick() {
      const remaining = Math.max(0, Math.ceil((deadline - performance.now()) / 1000));
      if (!remaining) finish(false);
      else if (counter.textContent !== String(remaining)) counter.textContent = String(remaining);
    }
    function expired() {
      if (performance.now() < deadline) return false;
      finish(false);
      return true;
    }
    const observer = new MutationObserver(() => {
      if (!rows.isConnected || options.hidden) finish(false);
    });
    observer.observe(options, { childList: true, attributes: true, attributeFilter: ['hidden'] });
    function finish(saved) {
      if (finished) return;
      finished = true;
      clearInterval(timer);
      observer.disconnect();
      overlay.remove();
      window.isControlCaptureActive = false;
      window.captureKeyBindingInput = window.captureMouseBindingInput = null;
      closeControlCapture = () => {};
      if (saved) {
        trigger.textContent = controlLabel(kind, id, gameLanguage === 'uk');
        lastSettings = settingsSig();
      }
      if (trigger.isConnected) trigger.focus();
    }
    function invalid() {
      status.hidden = false;
      status.textContent = tr(
        "KEY UNAVAILABLE OR ALREADY ASSIGNED. CHOOSE ANOTHER",
        "КЛАВІША НЕДОСТУПНА АБО ВЖЕ ПРИЗНАЧЕНА. ВИБЕРІТЬ ІНШУ"
      );
    }
    closeControlCapture = () => finish(false);
    window.isControlCaptureActive = true;
    window.captureKeyBindingInput = (e) => {
      if (expired()) return;
      if (e.code === 'Escape') {
        finish(false);
        return;
      }
      if (kind === 'mouse' || !isValidBindingKey(e.code)) {
        invalid();
        return;
      }
      if (kind === 'key') {
        if (Object.entries(keyboardBindings).some(([k, v]) => k !== id && v === e.code)) {
          invalid();
          return;
        }
        keyboardBindings[id] = e.code;
        saveKeys();
      } else {
        const other = {
          spectatorPrev: 'spectatorNext',
          spectatorNext: 'spectatorPrev',
          deathPrev: 'deathNext',
          deathNext: 'deathPrev'
        }[id];
        if (['Space', 'Enter', keyboardBindings.F9].includes(e.code) || cfg[other] === e.code) {
          invalid();
          return;
        }
        cfg[id] = e.code;
        save();
      }
      finish(true);
    };
    if (kind === 'mouse')
      window.captureMouseBindingInput = (button) => {
        if (expired()) return;
        if (![0, 1, 2].includes(button)) {
          invalid();
          return;
        }
        const other = id === 'fire' ? 'aim' : 'fire';
        if (mouseButtonBindings[other] === button) mouseButtonBindings[other] = mouseButtonBindings[id];
        mouseButtonBindings[id] = button;
        saveKeys();
        finish(true);
        lastSettings = '';
        paintSettings();
      };
    overlay.addEventListener('contextmenu', (e) => e.preventDefault());
    panel.focus({ preventScroll: true });
    timer = setInterval(tick, 100);
  }
  function settingsSig() {
    return JSON.stringify([
      gameLanguage,
      settingsTab,
      settingsTab === 1 ? selectedControlsDevice() : null,
      cfg,
      keyboardBindings,
      mouseButtonBindings,
      perf.auto,
      typeof chatEnabled === 'undefined' ? true : chatEnabled,
      $('fpsToggle')?.checked,
      onlineIndicatorEnabled
    ]);
  }
  function paintSettings() {
    const sig = settingsSig();
    if (lastSettings === sig) return;
    lastSettings = sig;
    const priorRows = options.querySelector('.mainMenuSettingsrows'),
      priorScroll = priorRows?.dataset.tabMainMenu === String(settingsTab) ? priorRows.scrollTop : 0;
    const priorLangFocus = options.contains(document.activeElement)
      ? document.activeElement.dataset.language
      : null;
    options.replaceChildren();
    const layout = document.getElementById('settings-content-template').content.cloneNode(true);
    const top = layout.querySelector('.mainMenuTabs');
    for (const [id, k, en, uk] of [
      [3, 'interface', "INTERFACE", "ІНТЕРФЕЙС"],
      [7, 'crosshair', "CROSSHAIR", "ПРИЦІЛ"],
      [0, 'graphics', "GRAPHICS", "ГРАФІКА"],
      [2, 'audio', "AUDIO", "ЗВУК"],
      [1, 'controls', "CONTROLS", "КЕРУВАННЯ"],
      [6, 'language', "LANGUAGE", "МОВА"]
    ]) {
      const b = btn(
        '',
        () => {
          if (settingsTab === id) return;
          settingsTab = id;
          controlsDeviceOverride = null;
          lastSettings = '';
          resetScroll(options);
          paint();
          resetScroll(options);
          window.menuUiMotion?.enterMenuContent(ui, 'options');
        },
        settingsTab === id ? 'active' : ''
      );
      b.append(el('span', 'mainMenuSettingsTabLabel', tr(en, uk)));
      const descriptions = {
        crosshair: ["CROSSHAIR", "ПРИЦІЛ"],
        controls: ["KEYBOARD, MOUSE AND TOUCH CONTROLS", "КЛАВІАТУРА, МИША ТА СЕНСОРНЕ КЕРУВАННЯ"],
        interface: ["INTERFACE", "ІНТЕРФЕЙС"],
        graphics: ["IMAGE QUALITY, FPS AND VISUAL EFFECTS", "ЯКІСТЬ ЗОБРАЖЕННЯ, FPS ТА ВІЗУАЛЬНІ ЕФЕКТИ"],
        audio: ["GAME SOUNDS, MENU SOUNDS AND MUSIC", "ЗВУКИ ГРИ, МЕНЮ ТА МУЗИКА"],
        language: ["INTERFACE LANGUAGE", "МОВА ІНТЕРФЕЙСУ"]
      };
      b.title = tr(...descriptions[k]);
      b.setAttribute('aria-description', b.title);
      b.setAttribute('aria-pressed', String(settingsTab === id));
      top.append(b);
    }
    options.append(top);
    const rows = layout.querySelector('.mainMenuSettingsrows');
    rows.dataset.tabMainMenu = String(settingsTab);
    options.append(rows);
    const cards = rows.querySelector('.settingsCardGrid');
    let card = null;
    function section(en, uk) {
      card = el('section', 'gameSettingsCard');
      card.append(el('h3', 'mainMenuAudiohead', tr(en, uk)));
      cards.append(card);
      return card;
    }
    function row(title, control, description = '') {
      let e = el('div', 'mainMenuSetting'),
        label = el('span', 'menuSettinglabel');
      label.append(el('strong', 'mainMenuSettingTitle', title));
      if (description) {
        label.title = description;
        control.setAttribute('aria-description', description);
      }
      e.append(label, control);
      if (control.matches('input,select')) control.setAttribute('aria-label', title);
      if (control.matches('input[type=checkbox]')) {
        control.setAttribute('role', 'switch');
        control.classList.add('menuSwitch');
        label.addEventListener('click', () => control.click());
        label.classList.add('menuClickable');
      }
      const r = control.querySelector('input[type=range]');
      if (r) r.setAttribute('aria-label', title);
      card.append(e);
    }
    function toggleSetting(key, fn = () => {}) {
      let c = el('input', 'menuSwitch');
      c.type = 'checkbox';
      c.checked = cfg[key] !== false;
      c.onchange = () => {
        cfg[key] = c.checked;
        fn();
        save();
        lastSettings = settingsSig();
      };
      return c;
    }
    const toggle = (value, fn) => {
      let c = el('input', 'menuSwitch');
      c.type = 'checkbox';
      c.checked = value;
      c.onchange = () => {
        fn(c.checked);
        save();
        lastSettings = settingsSig();
      };
      return c;
    };
    function select(values, val, fn) {
      const field = el('select', 'gameSettingsSelect');
      for (const [v, label] of values) {
        const option = el('option', '', label);
        option.value = String(v);
        field.append(option);
      }
      field.value = String(val);
      field.onchange = () => {
        fn(field.value);
        save();
        lastSettings = '';
        paint();
      };
      return field;
    }
    function range(min, max, step, val, fn, pct = false, unit = '') {
      let wrap = el('div', 'mainMenuRange'),
        r = el('input', 'ui-mainMenu-range-r-input');
      r.type = 'range';
      r.min = min;
      r.max = max;
      r.step = step;
      r.value = val;
      let labelValue = (v) =>
        typeof unit === 'function'
          ? unit(Number(v))
          : pct
            ? Math.round(Number(v) * 100) + '%'
            : step >= 1
              ? String(Math.round(v)) + unit
              : Number(v).toFixed(2) + unit;
      let n = el('b', 'ui-mainMenu-range-n-b', labelValue(val));
      syncGameRangeFill(r);
      r.oninput = () => {
        fn(+r.value);
        n.textContent = labelValue(r.value);
        save();
        lastSettings = settingsSig();
      };
      r.onchange = () => {
        save();
        lastSettings = settingsSig();
      };
      wrap.append(gameSettingsRangeTrack(r), n);
      return wrap;
    }
    if (settingsTab === 0) {
      section("DISPLAY", "ЕКРАН");
      row(
        tr("BRIGHTNESS", "ЯСКРАВІСТЬ"),
        range(
          0.6,
          1.4,
          0.05,
          cfg.brightness,
          (v) => {
            cfg.brightness = v;
            syncBrightness();
          },
          true
        )
      );
      section("GRAPHICS QUALITY", "ЯКІСТЬ ГРАФІКИ");
      row(
        tr("IMAGE QUALITY", "ЯКІСТЬ ЗОБРАЖЕННЯ"),
        select(
          [
            [0, tr("LOW", "НИЗЬКА")],
            [1, tr("MEDIUM", "СЕРЕДНЯ")],
            [2, tr("HIGH", "ВИСОКА")],
            [3, tr("ULTRA", "УЛЬТРА")]
          ],
          cfg.quality,
          (v) => {
            setGraphicsQuality(v);
          }
        )
      );
      row(
        tr("ANTIALIASING", "ЗГЛАДЖУВАННЯ"),
        select(
          [
            [1, tr("OFF", "ВИМКНЕНО")],
            [1.1, tr("LOW", "НИЗЬКЕ")],
            [1.25, tr("MEDIUM", "СЕРЕДНЄ")],
            [1.4, tr("HIGH", "ВИСОКЕ")],
            [1.5, tr("ULTRA", "УЛЬТРА")]
          ],
          cfg.ssaa,
          setAntialiasing
        )
      );
      row(
        tr("SHADOW QUALITY", "ЯКІСТЬ ТІНЕЙ"),
        select(
          [
            [0, tr("OFF", "ВИМКНЕНО")],
            [512, tr("LOW", "НИЗЬКА")],
            [1024, tr("MEDIUM", "СЕРЕДНЯ")],
            [2048, tr("HIGH", "ВИСОКА")],
            [4096, tr("ULTRA", "УЛЬТРА")]
          ],
          cfg.shadowQuality,
          setShadowQuality
        )
      );
      section("PERFORMANCE", "ПРОДУКТИВНІСТЬ");
      row(
        tr("FPS LIMIT", "ОБМЕЖЕННЯ FPS"),
        select(
          [
            [0, tr("UNLIMITED", "БЕЗ ОБМЕЖЕНЬ")],
            [30, tr('30', '30')],
            [60, tr('60', '60')],
            [120, tr('120', '120')],
            [144, tr('144', '144')]
          ],
          cfg.fpsLimit,
          (v) => {
            cfg.fpsLimit = +v;
            resetAdaptiveResolution();
          }
        )
      );
      row(
        tr("DRAW DISTANCE", "ДАЛЬНІСТЬ ПРОМАЛЬОВУВАННЯ"),
        range(
          24,
          120,
          4,
          cfg.viewDistance || 68,
          (v) => (cfg.viewDistance = v),
          false,
          (v) => formatBlockDistance(v, 0)
        ),
        tr("MAXIMUM DISTANCE OF VISIBLE TERRAIN", "МАКСИМАЛЬНА ВІДСТАНЬ ВИДИМОГО СВІТУ")
      );
      row(
        tr("RENDER SCALE", "МАСШТАБ РЕНДЕРИНГУ"),
        range(
          0.5,
          1,
          0.05,
          cfg.renderScale || 1,
          (v) => {
            cfg.renderScale = v;
            resetAdaptiveResolution();
            resize();
          },
          true
        ),
        tr("LOWER VALUES IMPROVE PERFORMANCE", "ЗМЕНШЕННЯ МАСШТАБУ ПІДВИЩУЄ ПРОДУКТИВНІСТЬ")
      );
      row(
        tr("ADAPTIVE RESOLUTION", "АДАПТИВНА РОЗДІЛЬНІСТЬ"),
        toggle(perf.auto, setAdaptiveResolution)
      );
      section("VISUAL EFFECTS", "ВІЗУАЛЬНІ ЕФЕКТИ");
      for (const [key, en, uk, descEn, descUk] of [
        ['fog', "FOG", "ТУМАН", "ATMOSPHERE AND VISIBILITY", "АТМОСФЕРА ТА ДАЛЬНІСТЬ ВИДИМОСТІ"],
        [
          'textures',
          "DETAILED TEXTURES",
          "ДЕТАЛЬНІ ТЕКСТУРИ",
          "IMPROVED BLOCK MATERIALS",
          "ПОКРАЩЕНІ МАТЕРІАЛИ БЛОКІВ"
        ],
        [
          'effects',
          "COMBAT PARTICLES",
          "БОЙОВІ ЧАСТИНКИ",
          "DUST, SMOKE AND EXPLOSIONS",
          "ПИЛ, ДИМ ТА ВИБУХИ"
        ],
        [
          'muzzleSmoke',
          "BARREL SMOKE",
          "ДИМ ІЗ ДУЛА",
          "SMOKE AFTER SUSTAINED FIRING, REQUIRES COMBAT PARTICLES",
          "ДИМ ПІСЛЯ ТРИВАЛОЇ СТРІЛЬБИ, ПОТРЕБУЄ БОЙОВИХ ЧАСТИНОК"
        ]
      ]) {
        let c = el('input', 'ui-mainMenu-paintSettings-c-input');
        c.type = 'checkbox';
        c.checked = cfg[key] !== false;
        c.onchange = () => {
          cfg[key] = c.checked;
          if (key === 'textures') dirty = true;
          save();
          lastSettings = settingsSig();
        };
        row(tr(en, uk), c, tr(descEn, descUk));
      }
      row(tr("BLOOD PARTICLES", "КРОВ ВІД ВЛУЧАНЬ"), toggleSetting('bloodEffects'));
      section("WEATHER (WINTER MAPS)", "ПОГОДА (НА ЗИМОВИХ КАРТАХ)");
      const snowToggle = el('input', 'ui-mainMenu-paintSettings-snowToggle-input');
      snowToggle.type = 'checkbox';
      snowToggle.checked = cfg.snow !== false;
      snowToggle.onchange = () => {
        cfg.snow = snowToggle.checked;
        density.querySelector('input').disabled = !cfg.snow;
        save();
        lastSettings = settingsSig();
      };
      row(
        tr("FALLING SNOW", "СНІГОПАД"),
        snowToggle,
        tr("SNOW FALLS PERIODICALLY ON WINTER MAPS", "ПЕРІОДИЧНИЙ СНІГОПАД ЛИШЕ НА ЗИМОВИХ КАРТАХ")
      );
      const density = range(0.25, 1, 0.05, cfg.snowDensity ?? 1, (v) => (cfg.snowDensity = v), true);
      density.querySelector('input').disabled = !snowToggle.checked;
      row(
        tr("SNOW DENSITY", "ІНТЕНСИВНІСТЬ СНІГУ"),
        density,
        tr("LOWER DENSITY USES FEWER PARTICLES", "МЕНША ІНТЕНСИВНІСТЬ — МЕНШЕ НАВАНТАЖЕННЯ")
      );
      // Вкладка прицілу — лише візуальні параметри прицільної сітки.
    } else if (settingsTab === 7) {
      section("CROSSHAIR", "ПРИЦІЛ");
      row(
        tr("CROSSHAIR STYLE", "ВИГЛЯД ПРИЦІЛУ"),
        reticleStylePicker(tr, () => {
          lastSettings = settingsSig();
        })
      );
      row(tr("CROSSHAIR COLOR", "КОЛІР ПРИЦІЛУ"), reticleColorPicker(tr));
      row(tr("OUTLINE", "КОНТУР ПРИЦІЛУ"), toggleSetting('reticleOutline', syncReticleSettings));
      row(
        tr("SHOW WEAPON SPREAD", "ПРИЦІЛ ПОКАЗУЄ РОЗКИД"),
        toggleSetting('reticleDynamic', syncReticleSettings)
      );
      for (const [key, en, uk, min, max] of [
        ['reticleLength', "LINE LENGTH", "ДОВЖИНА РИСОК", 2, 14],
        ['reticleThickness', "LINE THICKNESS", "ТОВЩИНА РИСОК", 1, 5],
        ['reticleGap', "GAP", "ЗАЗОР ПРИЦІЛУ", 0, 12]
      ])
        row(
          tr(en, uk),
          range(min, max, 1, cfg[key], (v) => setReticleOption(key, v), false, ' px')
        );
    } else if (settingsTab === 2) {
      section("MASTER VOLUME", "ЗАГАЛЬНА ГУЧНІСТЬ");
      row(
        tr("SFX, OVERALL", "ГУЧНІСТЬ ІГРОВИХ ЕФЕКТІВ"),
        range(
          0,
          1,
          0.01,
          cfg.volume,
          (v) => {
            cfg.volume = v;
            if (v > 0) unlockAudio();
            if (audio && master) master.gain.setTargetAtTime(v * 0.78, audio.currentTime, 0.025);
          },
          true
        )
      );
      section("BATTLE SOUNDS", "ЗВУКИ БОЮ");
      row(
        tr("WEAPONS & EXPLOSIONS", "ЗБРОЯ ТА ВИБУХИ"),
        range(0, 1, 0.01, cfg.audio_combat ?? 1, (v) => (cfg.audio_combat = v), true)
      );
      row(
        tr("FOOTSTEPS", "КРОКИ ТА ЗВУКИ ОТОЧЕННЯ"),
        range(0, 1, 0.01, cfg.audio_world ?? 1, (v) => (cfg.audio_world = v), true)
      );
      row(
        tr("HITS & GAME FEEDBACK", "ВЛУЧАННЯ ТА ІГРОВІ СИГНАЛИ"),
        range(0, 1, 0.01, cfg.audio_feedback ?? 1, (v) => (cfg.audio_feedback = v), true)
      );
      section("MENU SOUNDS", "ЗВУКИ МЕНЮ");
      let menuSfx = el('input', 'ui-mainMenu-paintSettings-menuSfx-input');
      menuSfx.type = 'checkbox';
      menuSfx.checked = cfg.menuUiSounds !== false;
      menuSfx.onchange = () => {
        cfg.menuUiSounds = menuSfx.checked;
        save();
        lastSettings = settingsSig();
      };
      row(tr("MENU CLICK", "ЗВУК НАТИСКАННЯ"), menuSfx);
      row(
        tr("INTERFACE VOLUME", "ГУЧНІСТЬ ЗВУКІВ ІНТЕРФЕЙСУ"),
        range(0, 1, 0.05, cfg.menuUiVolume ?? 0.8, (v) => (cfg.menuUiVolume = v), true)
      );
      section("MUSIC", "МУЗИКА");
      row(tr("ENABLE MENU MUSIC", "МУЗИКА В МЕНЮ"), toggleSetting('menuMusic', syncMusic));
      row(
        tr("MUSIC VOLUME", "ГУЧНІСТЬ МУЗИКИ"),
        range(
          0,
          1,
          0.01,
          cfg.musicVolume ?? 0.35,
          (v) => {
            cfg.musicVolume = v;
            syncMusic();
          },
          true
        )
      );
    } else if (settingsTab === 3) {
      section("BATTLE HUD", "ІНТЕРФЕЙС БОЮ (HUD)");
      row(
        tr("SHOW HUD", "ПОКАЗУВАТИ HUD"),
        toggle(cfg.showHUD !== false, (v) => setReticleOption('showHUD', v))
      );
      row(
        tr("HUD SCALE", "МАСШТАБ HUD"),
        range(
          0.75,
          1.5,
          0.05,
          cfg.hudScale,
          (v) => {
            cfg.hudScale = v;
            applyAccessibility();
          },
          true,
          ''
        )
      );
      row(
        tr("DAMAGE NUMBERS", "ЦИФРИ ШКОДИ"),
        toggleSetting('damageNumbers', () => {
          if (!cfg.damageNumbers) clearDamage();
        })
      );
      section("MINIMAP", "МІНІМАПА");
      row(tr("MINIMAP", "МІНІМАПА"), toggleSetting('minimap', syncReticleSettings));
      row(tr("ROTATE MINIMAP", "ОБЕРТАТИ МІНІМАПУ З ОГЛЯДОМ"), toggleSetting('minimapRotate'));
      row(
        tr("MINIMAP ZOOM", "МАСШТАБ МІНІМАПИ"),
        range(1, 3, 0.25, cfg.minimapZoom, (v) => (cfg.minimapZoom = v), false, 'x')
      );
      row(
        tr("MINIMAP OPACITY", "ПРОЗОРІСТЬ МІНІМАПИ"),
        range(
          0.2,
          1,
          0.05,
          cfg.minimapOpacity,
          (v) => {
            cfg.minimapOpacity = v;
            applyAccessibility();
          },
          true,
          ''
        )
      );
      row(
        tr("MINIMAP SIZE", "РОЗМІР МІНІМАПИ"),
        range(
          0.65,
          1.5,
          0.05,
          cfg.minimapSize,
          (v) => {
            cfg.minimapSize = v;
            applyAccessibility();
          },
          true,
          ''
        )
      );
      section("PLAYER MARKERS", "МІТКИ ГРАВЦІВ");
      row(tr("ALLY MARKERS", "МІТКИ СОЮЗНИКІВ"), toggleSetting('allyMarkers'));
      row(tr("MARKED ENEMY INDICATORS", "МІТКИ ПОЗНАЧЕНИХ СУПРОТИВНИКІВ"), toggleSetting('enemyMarkers'));
      row(
        tr("ALLY MARKER OPACITY", "ПРОЗОРІСТЬ МІТОК СОЮЗНИКІВ"),
        range(0.2, 1, 0.05, cfg.allyMarkerOpacity, (v) => (cfg.allyMarkerOpacity = v), true)
      );
      row(
        tr("ENEMY MARKER OPACITY", "ПРОЗОРІСТЬ МІТОК СУПРОТИВНИКІВ"),
        range(0.2, 1, 0.05, cfg.enemyMarkerOpacity, (v) => (cfg.enemyMarkerOpacity = v), true)
      );
      row(
        tr("NICKNAME VISIBILITY DISTANCE", "ВІДСТАНЬ ВИДИМОСТІ НІКІВ"),
        range(
          5,
          120,
          5,
          cfg.markerNameDistance,
          (v) => (cfg.markerNameDistance = v),
          false,
          tr(" BLOCKS", " БЛОКІВ")
        )
      );
      row(tr("ALLY HEALTH BARS", "СМУЖКИ ЗДОРОВ’Я СОЮЗНИКІВ"), toggleSetting('allyHealthBars'));
      if (typeof chatEnabled !== 'undefined') {
        section("CHAT", "ЧАТ");
        const chatToggle = toggle(chatEnabled, (v) => {
          setChatEnabled(v);
          lastSettings = settingsSig();
        });
        chatToggle.dataset.chatSwitch = '1';
        row(
          tr("SHOW CHAT", "ПОКАЗУВАТИ ЧАТ"),
          chatToggle,
          tr("DISPLAY FILTERED PLAYER AND TEAM MESSAGES DURING MATCHES",
            "ПОКАЗУВАТИ ВІДФІЛЬТРОВАНІ ПОВІДОМЛЕННЯ ПІД ЧАС БОЮ")
        );
      }
      section("PERFORMANCE AND NETWORK INDICATORS", "ІНДИКАТОРИ ПРОДУКТИВНОСТІ ТА МЕРЕЖІ");
      const fps = $('fpsToggle');
      if (fps) row(tr("SHOW FPS", "ПОКАЗУВАТИ FPS"), toggle(fps.checked, setFPSIndicator));
      row(
        tr("ONLINE INDICATOR", "МЕРЕЖЕВИЙ ІНДИКАТОР"),
        toggle(onlineIndicatorEnabled, setOnlineIndicator),
        tr("SHOW PING AND JITTER DURING ONLINE MATCHES", "ПОКАЗУЄ ПІНГ І ДЖИТЕР ПІД ЧАС ОНЛАЙН-БОЮ")
      );
      section("TEAM COLORS & MARKERS", "КОЛЬОРИ КОМАНД І МІТКИ");
      row(
        tr("COLORBLIND PALETTE", "ПАЛІТРА ДЛЯ ДАЛЬТОНІКІВ"),
        select(
          [
            ['standard', tr("OFF", "ВИМКНЕНО")],
            ['general', tr("UNIVERSAL", "УНІВЕРСАЛЬНА")],
            ['protan', tr("PROTANOPIA", "ПРОТАНОПІЯ")],
            ['deutan', tr("DEUTERANOPIA", "ДЕЙТЕРАНОПІЯ")],
            ['tritan', tr("TRITANOPIA", "ТРИТАНОПІЯ")]
          ],
          cfg.colorblindPalette,
          (v) => {
            cfg.colorblindPalette = v;
            cfg.colorblindTeams = v !== 'standard';
            updateAccessibility();
          }
        )
      );
      const teamPaletteControls = el('div', 'accessibilityTeamPalette');
      for (const [i, c] of (cfg.colorblindTeams
        ? activeTeamPalette()
        : originalTeams.map((t) => t.hex)
      ).entries()) {
        const chip = el('span', 'accessibilityTeamSwatch', teamAccessibilitySymbol(i));
        chip.style.background = c;
        chip.title = tr("TEAM ", "КОМАНДА ") + (i + 1);
        teamPaletteControls.append(chip);
      }
      row(tr("TEAM COLORS", "КОЛЬОРИ КОМАНД"), teamPaletteControls);
      row(
        tr("HIGH-CONTRAST MARKERS", "КОНТРАСТНІ МІТКИ"),
        toggleSetting('highContrastMarkers', applyAccessibility)
      );
      section("HEARING", "СЛУХ");
      row(
        tr("VISUAL SOUND INDICATORS", "ВІЗУАЛЬНІ ІНДИКАТОРИ ЗВУКІВ"),
        toggleSetting('visualSounds', applyAccessibility)
      );
      section("TEXT READABILITY", "ЧИТАБЕЛЬНІСТЬ");
      row(
        tr("LARGER INTERFACE TEXT", "ЗБІЛЬШЕНИЙ ТЕКСТ ІНТЕРФЕЙСУ"),
        toggleSetting('largeText', applyAccessibility)
      );
    } else if (settingsTab === 6) {
      // Усі підтримані мови видимі; зберігаємо спільний механізм зміни мови.
      const grid = el('div', 'settingsLanguageGrid');
      grid.setAttribute('role', 'group');
      grid.setAttribute('aria-label', tr("INTERFACE LANGUAGE", "МОВА ІНТЕРФЕЙСУ"));
      for (const [code, name] of gameLanguages) {
        const tile = btn('', () => {
          const language = $('languageSelect');
          language.value = code;
          language.dispatchEvent(new Event('change', { bubbles: true }));
        }, 'languageSelectionTile');
        tile.dataset.language = code;
        tile.setAttribute('aria-pressed', String(code === gameLanguage));
        tile.classList.toggle('active', code === gameLanguage);
        const flag = window.createGameLanguageFlag(code);
        flag.classList.add('settingsLanguageFlag');
        const label = el('span', 'settingsLanguageName', name);
        label.lang = code;
        label.dataset.noTranslate = '';
        tile.append(flag, label, el('span', 'settingsLanguageCheck'));
        tile.lastElementChild.setAttribute('aria-hidden', 'true');
        grid.append(tile);
      }
      cards.append(grid);
    } else if (settingsTab === 1) {
      const device = selectedControlsDevice(), touchProfile = device === 'touch';
      rows.dataset.controlsDevice = device;
      // Доступні обидва незалежні профілі. На телефоні за замовчуванням
      // відкривається сенсорний, на ПК — клавіатура та миша.
      section("CONTROL DEVICE", "ПРИСТРІЙ КЕРУВАННЯ");
      const deviceChoices = el('div', 'mainMenuChoices settingsDeviceChoices');
      deviceChoices.setAttribute('role', 'group');
      deviceChoices.setAttribute('aria-label', tr("CONTROL DEVICE", "ПРИСТРІЙ КЕРУВАННЯ"));
      for (const [id, en, uk] of [
        ['pc', "PC", "ПК"],
        ['touch', "PHONE / TABLET", "ТЕЛЕФОН / ПЛАНШЕТ"]
      ]) {
        const button = btn(tr(en, uk), () => {
          if (selectedControlsDevice() === id) {
            controlsDeviceOverride = id;
            return;
          }
          closeControlCapture();
          controlsDeviceOverride = id;
          lastSettings = '';
          paintSettings();
          options.querySelector('[data-control-device-choice="' + id + '"]')?.focus({ preventScroll: true });
        }, id === device ? 'active' : '');
        button.dataset.controlDeviceChoice = id;
        button.setAttribute('aria-pressed', String(id === device));
        deviceChoices.append(button);
      }
      card.append(deviceChoices);

      section("COMBAT", "БІЙ");
      row(
        tr("AIM MODE", "РЕЖИМ ПРИЦІЛЮВАННЯ"),
        select(
          [
            [0, tr("HOLD", "УТРИМУВАТИ КНОПКУ")],
            [1, tr("TOGGLE", "ПЕРЕМИКАТИ")]
          ],
          Number(touchProfile ? cfg.touchAimToggle : cfg.aimToggle),
          (v) => {
            if (touchProfile) {
              cfg.touchAimToggle = v === '1';
              window.gameTouchInput?.reset?.();
            } else {
              cfg.aimToggle = v === '1';
              mouse[1] = false;
              aim = false;
            }
          }
        )
      );
      row(tr("AUTOMATIC RELOAD", "АВТОМАТИЧНА ПЕРЕЗАРЯДКА"), toggleSetting('autoReload'));
      row(tr("AUTOMATIC WEAPON PICKUP", "АВТОМАТИЧНИЙ ПІДБІР ЗБРОЇ"), toggleSetting('autoPickup'));
      section("MOVEMENT", "РУХ");
      row(
        tr("CROUCH MODE", "РЕЖИМ ПРИСІДАННЯ"),
        select(
          [
            [0, tr("HOLD", touchProfile ? "УТРИМУВАТИ КНОПКУ" : "УТРИМУВАТИ КЛАВІШУ")],
            [1, tr("TOGGLE", "ПЕРЕМИКАТИ")]
          ],
          Number(touchProfile ? cfg.touchCrouchToggle : cfg.crouchToggle),
          (v) => {
            if (touchProfile) {
              cfg.touchCrouchToggle = v === '1';
              window.gameTouchInput?.reset?.();
            } else {
              cfg.crouchToggle = v === '1';
              keys.ControlLeft = keys.ControlRight = false;
            }
          }
        )
      );
      section("CAMERA AND WEAPON", "КАМЕРА ТА ЗБРОЯ");
      row(
        tr("FIELD OF VIEW", "ПОЛЕ ЗОРУ"),
        range(55, 95, 1, cfg.fov, (v) => (cfg.fov = v), false, '°')
      );
      row(
        tr("WEAPON HAND", "РУКА ЗІ ЗБРОЄЮ"),
        select(
          [
            [0, tr("RIGHT", "ПРАВА")],
            [1, tr("LEFT", "ЛІВА")]
          ],
          Number(cfg.leftHand),
          (v) => (cfg.leftHand = v === '1')
        )
      );
      if (touchProfile) {
        section("TOUCH CONTROLS", "СЕНСОРНЕ КЕРУВАННЯ");
        row(
          tr("TOUCH SENSITIVITY", "ЧУТЛИВІСТЬ ДОТИКУ"),
          range(0.25, 3, 0.05, cfg.touchSensitivity, (v) => (cfg.touchSensitivity = v))
        );
        row(
          tr("TOUCH AIM SENSITIVITY", "ЧУТЛИВІСТЬ ДОТИКУ У ПРИЦІЛІ"),
          range(0.25, 3, 0.05, cfg.touchAimSensitivity, (v) => (cfg.touchAimSensitivity = v), false, 'x')
        );
        const invert = toggleSetting('touchInvertY');
        invert.checked = cfg.touchInvertY === true;
        row(tr("INVERT VERTICAL TOUCH", "ІНВЕРСІЯ ДОТИКУ ПО ВЕРТИКАЛІ"), invert);
        const horizontal = toggleSetting('touchInvertX');
        horizontal.checked = cfg.touchInvertX === true;
        row(tr("INVERT HORIZONTAL TOUCH", "ІНВЕРСІЯ ДОТИКУ ПО ГОРИЗОНТАЛІ"), horizontal);
        row(
          tr("TOUCH BUTTON SIZE", "РОЗМІР СЕНСОРНИХ КНОПОК"),
          range(0.75, 1.4, 0.05, cfg.touchButtonScale, (v) => (cfg.touchButtonScale = v), true)
        );
        row(
          tr("TOUCH BUTTON OPACITY", "НЕПРОЗОРІСТЬ СЕНСОРНИХ КНОПОК"),
          range(0.35, 1, 0.05, cfg.touchOpacity, (v) => (cfg.touchOpacity = v), true)
        );
      } else {
        section("MOUSE", "МИША");
        row(
          tr("MOUSE SENSITIVITY", "ЧУТЛИВІСТЬ МИШІ"),
          range(0.25, 2.5, 0.05, cfg.sensitivity, (v) => (cfg.sensitivity = v))
        );
        row(
          tr("AIM SENSITIVITY", "ЧУТЛИВІСТЬ У ПРИЦІЛІ"),
          range(0.25, 2, 0.05, cfg.aimSensitivity, (v) => (cfg.aimSensitivity = v), false, 'x')
        );
        const invert = toggleSetting('invertY');
        invert.checked = cfg.invertY === true;
        row(tr("INVERT VERTICAL MOUSE", "ІНВЕРСІЯ ПО ВЕРТИКАЛІ"), invert);
        const horizontal = toggleSetting('invertX');
        horizontal.checked = cfg.invertX === true;
        row(tr("INVERT HORIZONTAL MOUSE", "ІНВЕРСІЯ ПО ГОРИЗОНТАЛІ"), horizontal);
        row(
          tr("MOUSE SMOOTHING", "ЗГЛАДЖУВАННЯ МИШІ"),
          range(0, 0.8, 0.05, cfg.mouseSmoothing, (v) => (cfg.mouseSmoothing = v), true, '')
        );
        for (const [enTitle, ukTitle, actions] of controlGroups) {
          section(enTitle, ukTitle);
          for (const [kind, id, en, uk] of actions) {
            const label = tr(en, uk);
            if (kind === 'fixed') {
              row(label, el('kbd', '', controlLabel(kind, id, gameLanguage === 'uk')));
              continue;
            }
            const b = btn(
              controlLabel(kind, id, gameLanguage === 'uk'),
              () => openControlCapture(kind, id, label, b, rows),
              'settingsKey'
            );
            row(label, b);
          }
        }
      }
    }
    pairSettingsCards(cards);
    const footer = layout.querySelector('.menuSettingsfooter');
    const reset = btn(
      tr("DEFAULTS", "ЗА ЗАМОВЧУВАННЯМ"),
      () => {
        if (settingsTab === 0) {
          Object.assign(cfg, {
            quality: 1,
            fog: true,
            textures: true,
            effects: true,
            snow: true,
            snowDensity: 1,
            muzzleSmoke: true,
            viewDistance: 68,
            renderScale: 1,
            brightness: 1,
            bloodEffects: true,
            fpsLimit: 0,
            ssaa: defaultGameSettings.ssaa,
            shadowQuality: defaultGameSettings.shadowQuality
          });
          setAdaptiveResolution(true);
          setGraphicsQuality(1);
          syncBrightness();
        } else if (settingsTab === 2) {
          Object.assign(cfg, {
            volume: 0.45,
            audio_combat: 1,
            audio_world: 1,
            audio_feedback: 1,
            musicVolume: 0.35,
            menuMusic: true,
            menuUiSounds: true,
            menuUiVolume: 0.8
          });
          syncMusic();
          unlockAudio();
          if (audio && master) master.gain.setTargetAtTime(cfg.volume * 0.78, audio.currentTime, 0.025);
        } else if (settingsTab === 1) {
          Object.assign(cfg, {
            autoReload: true,
            autoPickup: false,
            leftHand: false,
            fov: 70
          });
          if (selectedControlsDevice() === 'touch') {
            Object.assign(cfg, touchControlDefaults);
            window.gameTouchInput?.reset?.();
          } else {
            Object.assign(cfg, {
              aimToggle: false,
              crouchToggle: false,
              sensitivity: 1,
              aimSensitivity: 1,
              invertY: false,
              invertX: false,
              mouseSmoothing: 0
            });
            mouse[1] = false;
            aim = false;
            keys.ControlLeft = keys.ControlRight = false;
            for (const k of ['spectatorPrev', 'spectatorNext', 'deathPrev', 'deathNext'])
              cfg[k] = defaultGameSettings[k];
            Object.assign(keyboardBindings, defaultKeys);
            Object.assign(mouseButtonBindings, { fire: 0, aim: 2 });
            saveKeys();
          }
        } else if (settingsTab === 7) {
          for (const k of [
            'reticleLength',
            'reticleThickness',
            'reticleGap',
            'reticleOutline',
            'reticleDynamic'
          ])
            cfg[k] = defaultGameSettings[k];
          setReticleOption('crosshairStyle', 'cross');
          setReticleColor('#ffffff');
          syncReticleSettings();
        } else if (settingsTab === 3) {
          if (typeof setChatEnabled === 'function') setChatEnabled(true);
          const fps = $('fpsToggle');
          if (fps) {
            fps.checked = false;
            fps.dispatchEvent(new Event('change', { bubbles: true }));
          }
          setOnlineIndicator(false);
          for (const k of [
            'hudScale',
            'minimapOpacity',
            'minimapSize',
            'allyHealthBars',
            'minimap',
            'minimapRotate',
            'minimapZoom',
            'damageNumbers',
            'allyMarkers',
            'enemyMarkers',
            'markerNameDistance',
            'allyMarkerOpacity',
            'enemyMarkerOpacity'
          ])
            cfg[k] = defaultGameSettings[k];
          cfg.showHUD = true;
          applyAccessibility();
          syncReticleSettings();
          for (const k of [
            'colorblindPalette',
            'colorblindTeams',
            'highContrastMarkers',
            'visualSounds',
            'largeText'
          ])
            cfg[k] = defaultGameSettings[k];
          updateAccessibility();
        } else if (settingsTab === 6) {
          const l = $('languageSelect');
          if (l) {
            l.value = 'en';
            l.dispatchEvent(new Event('change', { bubbles: true }));
          }
        }
        save();
        lastSettings = '';
        paint();
      },
      'mainMenuSecondary menuReset'
    );
    reset.title = tr("RESET THIS SETTINGS CATEGORY", "ВІДНОВИТИ НАЛАШТУВАННЯ ЦІЄЇ ВКЛАДКИ");
    footer.append(
      el(
        'span',
        'menuSettingsAutosave',
        tr("CHANGES APPLY IMMEDIATELY", "ЗМІНИ ЗАСТОСОВУЮТЬСЯ ОДРАЗУ")
      ),
      reset
    );
    footer.prepend(el('span', 'menuGameVersion', tr("GAME VERSION", "ВЕРСІЯ ГРИ") + ': ' + GAME_PUBLIC_VERSION));
    options.append(footer);
    rows.scrollTop = priorScroll;
    if (priorLangFocus && settingsTab === 6)
      [...rows.querySelectorAll('.languageSelectionTile')]
        .find((tile) => tile.dataset.language === priorLangFocus)?.focus({ preventScroll: true });
  }
  let battleSettingsView = null;
  const battleSettingsTopBar = el('header', 'battleSettingsTopBar');
  const battleSettingsHeading = el('h2', 'battleSettingsHeading');
  battleSettingsHeading.id = 'battleSettingsHeading';
  const battleSettingsCloseButton = btn(
    '',
    () => closeInBattleSettings(true),
    'mainMenuSecondary battleSettingsCloseButton'
  );
  battleSettingsTopBar.append(battleSettingsHeading, battleSettingsCloseButton);
  battleSettingsTopBar.hidden = true;
  q('.mainMenuFrame').insertBefore(battleSettingsTopBar, q('.mainMenuMain'));
  function closeInBattleSettings(resumeMatch = false) {
    closeControlCapture();
    const previous = battleSettingsView;
    if (!previous) return false;
    battleSettingsView = null;
    openDropdown?.();
    if (typeof openReticlePicker !== 'undefined') openReticlePicker?.close();
    options.replaceChildren();
    lastSettings = '';
    settingsTab = previous.tab;
    controlsDeviceOverride = previous.controlsDeviceOverride;
    battleSettingsTopBar.hidden = true;
    ui.classList.remove('battleSettingsView');
    ui.removeAttribute('role');
    ui.removeAttribute('aria-modal');
    ui.removeAttribute('aria-labelledby');
    for (const [node, hidden, inert] of previous.visibility) {
      node.hidden = hidden;
      node.inert = inert;
    }
    root.append(ui);
    // Після полігона студія ще активна: повертаємо її початкове блокування меню.
    ui.inert = previous.uiInert;
    keys = {};
    mouse = [false, false];
    pressedKeyboardBindings.clear();
    // Матч не переходить у паузу; повертаємо захоплення миші лише живому гравцю.
    if (resumeMatch && state === 'play' && player && !player.dead && !player.awaitingDeployment) {
      if (typeof resumeGuard !== 'undefined') resumeGuard = performance.now() + 350;
      unlockAudio();
      lock();
    }
    return true;
  }
  function checkBattleSettings(session = battleSettingsView) {
    if (!session || session !== battleSettingsView) return;
    // Закриваємо налаштування, якщо матч завершено або гравець загинув.
    if (state !== 'play' || !player || player.dead || player.awaitingDeployment || !$('fatal').hidden) {
      closeInBattleSettings(false);
      return;
    }
    requestAnimationFrame(() => checkBattleSettings(session));
  }
  function openInBattleSettings() {
    if (battleSettingsView) return true;
    if (state !== 'play' || !player || player.dead || player.awaitingDeployment) return false;
    const hiddenNodes = [q('.menuTop'), nav, q('.mainMenuPlay'), other, options, getSectionState()];
    battleSettingsView = {
      state, tab: settingsTab, controlsDeviceOverride, uiInert: ui.inert,
      visibility: hiddenNodes.map(n => [n, n.hidden, n.inert])
    };
    // Блокуємо введення, але продовжуємо симуляцію матчу.
    keys = {};
    mouse = [false, false];
    pressedKeyboardBindings.clear();
    if (typeof mousePressed !== 'undefined') mousePressed.clear();
    if (typeof cancelScoreboardRelock === 'function') cancelScoreboardRelock();
    if (typeof resetScoreboardPointer === 'function') resetScoreboardPointer();
    aim = false;
    release();
    if (netActive) sendIdle();
    openDropdown?.();
    for (const n of hiddenNodes) n.hidden = n !== options;
    options.inert = false;
    ui.classList.add('battleSettingsView');
    ui.setAttribute('role', 'dialog');
    ui.setAttribute('aria-modal', 'true');
    ui.setAttribute('aria-labelledby', 'battleSettingsHeading');
    document.body.append(ui);
    // Студія зброї робить #mainMenu inert навіть коли її шар сховано для полігона.
    // Очищення тільки options.inert недостатнє: інертний батьківський вузол
    // блокує всі дочірні вкладки, повзунки й кнопку закриття.
    ui.inert = false;
    battleSettingsTopBar.hidden = false;
    battleSettingsHeading.textContent = tr("SETTINGS", "НАЛАШТУВАННЯ");
    battleSettingsCloseButton.textContent = tr("CLOSE", "ЗАКРИТИ");
    // Відкриває першу вкладку — інтерфейс. Оновлює lastSettings значенням ''. Викликає paintSettings ().
    settingsTab = 3;
    controlsDeviceOverride = null;
    lastSettings = '';
    paintSettings();
    resetScroll(options);
    // CSS показує всю форму бойових налаштувань одночасно, включно із заголовком і футером.
    battleSettingsCloseButton.focus({ preventScroll: true });
    const session = battleSettingsView;
    requestAnimationFrame(() => checkBattleSettings(session));
    return true;
  }
  window.openInBattleSettings = openInBattleSettings;
  window.closeInBattleSettings = closeInBattleSettings;
  window.isBattleSettingsOpen = () => !!battleSettingsView;
  window.addEventListener('keydown', (e) => {
    if (!battleSettingsView || e.defaultPrevented) return;
    if (e.code === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) closeInBattleSettings(true);
      return;
    }
    if (e.code === 'Tab') {
      const fields = [
        ...ui.querySelectorAll(
          'button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled)'
        )
      ].filter(
        (n) =>
          !n.classList.contains('gameDropdownSource') &&
          n.getClientRects().length &&
          !n.closest('[hidden],[inert]')
      );
      if (
        fields.length &&
        (!fields.includes(document.activeElement) ||
          (e.shiftKey && document.activeElement === fields[0]) ||
          (!e.shiftKey && document.activeElement === fields.at(-1)))
      ) {
        e.preventDefault();
        (e.shiftKey ? fields.at(-1) : fields[0]).focus();
      }
    }
  });

  // Гібридний пристрій може змінити активний ввід під час відкритих
  // налаштувань. Явно вибраний профіль не перемикається примусово.
  document.addEventListener('game-input-device-changed', () => {
    if (settingsTab !== 1 || controlsDeviceOverride || options.hidden || ui.hidden) return;
    // Подія приходить під час pointerdown. Не прибираємо кнопку або
    // повзунок, поки користувач ще тримає палець.
    const refreshControlsProfile = () => {
      window.removeEventListener('pointerup', refreshControlsProfile, true);
      window.removeEventListener('pointercancel', refreshControlsProfile, true);
      setTimeout(() => {
        if (settingsTab !== 1 || controlsDeviceOverride || options.hidden || ui.hidden) return;
        closeControlCapture();
        lastSettings = '';
        paintSettings();
      }, 0);
    };
    window.addEventListener('pointerup', refreshControlsProfile, true);
    window.addEventListener('pointercancel', refreshControlsProfile, true);
  });
  return {
    paint: paintSettings,
    get active() { return !!battleSettingsView; },
    get title() { return battleSettingsHeading; },
    get closeButton() { return battleSettingsCloseButton; },
    close: closeInBattleSettings,
    reset(tab) { if (tab !== undefined) { settingsTab = tab; controlsDeviceOverride = null; } lastSettings = ''; }
  };
}
