import gsap from 'gsap';
import {
  generateUseCaseImages,
  getScenarioModalData,
} from '../webgl/textures.js';
import {
  getPresets,
  getScenarios,
  presetImageUrl,
  predict,
  exportGeoJson,
  exportReport,
  ApiError,
} from '../api.js';

export class Carousel {
  constructor(lenis = null) {
    this.lenis = lenis;

    this.wrapper = document.querySelector('.carousel-wrapper');
    this.track = document.querySelector('.carousel-track');
    this.cards = Array.from(document.querySelectorAll('.carousel-card'));
    this.prevBtn = document.querySelector('.carousel-nav__btn--prev');
    this.nextBtn = document.querySelector('.carousel-nav__btn--next');

    // Modal elements
    this.modal = document.getElementById('use-case-modal');
    this.modalCard = document.querySelector('.modal-card');
    this.modalTitle = document.querySelector('.modal-card__title');
    this.modalTag = document.querySelector('.modal-card__tag');
    this.modalDesc = document.querySelector('.modal-card__desc');
    this.modalCloseBtn = document.querySelector('.modal-card__close');
    this.modalHelpsList = document.querySelector('.modal-col__list--helps');
    this.modalLimitsList = document.querySelector('.modal-col__list--limits');
    this.modalBadge = document.querySelector('.modal-card__pill');
    this.modalDisclaimer = document.querySelector('.modal-disclaimer-text');

    // Interactive Viewer & Playground Elements
    this.modalViewerTabs = document.querySelector('.modal-viewer-tabs');
    this.tabButtons = Array.from(document.querySelectorAll('.modal-mode-tab'));
    this.heatmapTab = document.querySelector('.modal-mode-tab--heatmap');
    this.wiperContainer = document.querySelector('.modal-wiper-container');
    this.wiperImgAfter = document.querySelector('.modal-wiper__img-after');
    this.wiperClip = document.querySelector('.modal-wiper__clip');
    this.wiperImgBefore = document.querySelector('.modal-wiper__img-before');
    this.wiperDivider = document.querySelector('.modal-wiper__divider');
    this.scanHud = document.querySelector('.modal-scan-hud');
    this.scanText = document.querySelector('.scan-text');
    this.hudMode = document.querySelector('.modal-hud-mode');
    this.hudCoords = document.querySelector('.modal-hud-coords');

    // Upload & Presets Dock
    this.uploadDock = document.querySelector('.modal-upload-dock');
    this.presetsContainer = document.querySelector('.modal-presets-buttons');
    this.inputUploadT1 = document.getElementById('modal-upload-t1');
    this.inputUploadT2 = document.getElementById('modal-upload-t2');
    this.labelUploadT1 = document.getElementById('label-upload-t1');
    this.labelUploadT2 = document.getElementById('label-upload-t2');
    this.btnRunAnalysis = document.querySelector('.modal-run-analysis-btn');

    // Error Banner
    this.errorBanner = document.querySelector('.modal-error-banner');
    this.errorText = document.querySelector('.modal-error-text');
    this.errorRetryBtn = document.querySelector('.modal-error-retry-btn');

    // Dashboard & Exports
    this.metricsEmpty = document.querySelector('.modal-metrics-empty');
    this.metricsGrid = document.querySelector('.modal-metrics-grid');
    this.btnExportGeoJSON = document.querySelector('.modal-export-geojson');
    this.btnExportReport = document.querySelector('.modal-export-report');

    // State
    this.scenarioData = [];
    this.cachedPresets = null;
    this.cachedScenarios = null;
    this.activeScenario = null;
    this.selectedPresetId = null;
    this.customT1File = null;
    this.customT2File = null;
    this.lastJobId = null;
    this.isLoading = false;
    this.lastFocusedCard = null;

    this.activeView = 'split'; // 'split' | 't1' | 't2' | 'mask' | 'heatmap'
    this.loadedImages = { t1: '', t2: '', mask: '', heatmap: '', overlay: '' };
    this.currentHeatmapType = 'difference_magnitude';
    this.isWiping = false;
    this.wiperPosition = 0.5;

    // Carousel dragging
    this.isDragging = false;
    this.startX = 0;
    this.currentTranslate = 0;
    this.prevTranslate = 0;
    this.currentIndex = 0;

    if (!this.track || !this.cards.length) return;

    this.init();
  }

  init() {
    // Populate procedural images and scenario base data
    const images = generateUseCaseImages();
    this.scenarioData = getScenarioModalData();

    this.cards.forEach((card, idx) => {
      const imgEl = card.querySelector('.carousel-card__img');
      if (imgEl && images[idx]) {
        imgEl.src = images[idx];
        imgEl.alt = card.querySelector('.carousel-card__title')?.textContent || `Use case 0${idx + 1}`;
      }

      card.setAttribute('tabindex', '0');
      card.setAttribute('role', 'button');
      card.setAttribute('aria-label', `View details for ${card.querySelector('.carousel-card__title')?.textContent || 'scenario'}`);

      card.addEventListener('click', () => this.openModal(card));
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          this.openModal(card);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          this.slideNext();
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          this.slidePrev();
        }
      });
    });

    // Touch & Mouse Drag on Carousel Track
    this.track.addEventListener('touchstart', (e) => this.touchStart(e), { passive: true });
    this.track.addEventListener('touchmove', (e) => this.touchMove(e), { passive: true });
    this.track.addEventListener('touchend', () => this.touchEnd());

    this.track.addEventListener('mousedown', (e) => this.dragStart(e));
    window.addEventListener('mousemove', (e) => this.dragMove(e));
    window.addEventListener('mouseup', () => this.dragEnd());

    // Wheel navigation on carousel wrapper
    if (this.wrapper) {
      this.wrapper.addEventListener('wheel', (e) => {
        if (Math.abs(e.deltaX) > 15 || Math.abs(e.deltaY) > 25) {
          const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
          if (delta > 20) {
            this.slideNext();
          } else if (delta < -20) {
            this.slidePrev();
          }
        }
      }, { passive: true });
    }

    // Carousel Navigation Buttons
    if (this.prevBtn) this.prevBtn.addEventListener('click', () => this.slidePrev());
    if (this.nextBtn) this.nextBtn.addEventListener('click', () => this.slideNext());

    // Modal Close
    if (this.modalCloseBtn) {
      this.modalCloseBtn.addEventListener('click', () => this.closeModal());
    }
    if (this.modal) {
      this.modal.addEventListener('click', (e) => {
        if (e.target === this.modal) this.closeModal();
      });
    }

    // Modal wheel scroll
    if (this.modalCard) {
      this.modalCard.addEventListener('wheel', (e) => {
        e.stopPropagation();
      }, { passive: true });
    }

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.modal && this.modal.classList.contains('modal--open')) {
        this.closeModal();
      }
    });

    // Setup interactive handlers
    this.setupWiperSlider();
    this.setupViewModeTabs();
    this.setupImageUploads();
    this.setupRunPipeline();
    this.setupExports();
    this.setupErrorBanner();

    this.updateNavButtons();
  }

  /* =========================================================================
     MODAL CONTROLS & API-DRIVEN PLAYGROUND
     ========================================================================= */

  async openModal(card) {
    if (!this.modal) return;
    this.lastFocusedCard = card;

    // 1. Lock outer page scroll via Lenis and Body class
    if (this.lenis) {
      this.lenis.stop();
    }
    document.body.classList.add('modal-is-open');

    // 2. Identify active scenario
    const cardIdx = this.cards.indexOf(card);
    const scenario = this.scenarioData[cardIdx] || this.scenarioData[0];
    this.activeScenario = scenario;

    // Reset interaction state
    this.selectedPresetId = null;
    this.customT1File = null;
    this.customT2File = null;
    this.lastJobId = null;
    this.hideError();

    // Reset UI elements
    if (this.labelUploadT1) this.labelUploadT1.textContent = 'UPLOAD T1 (BEFORE)';
    if (this.labelUploadT2) this.labelUploadT2.textContent = 'UPLOAD T2 (AFTER)';
    if (this.inputUploadT1) this.inputUploadT1.value = '';
    if (this.inputUploadT2) this.inputUploadT2.value = '';

    // Disable exports and run button initially
    if (this.btnExportGeoJSON) this.btnExportGeoJSON.disabled = true;
    if (this.btnExportReport) this.btnExportReport.disabled = true;
    this.updateRunButtonState();

    // Show empty results message
    if (this.metricsEmpty) this.metricsEmpty.style.display = 'block';
    if (this.metricsGrid) {
      this.metricsGrid.style.display = 'none';
      this.metricsGrid.innerHTML = '';
    }

    // Reset heatmap tab label
    if (this.heatmapTab) this.heatmapTab.textContent = 'HEATMAP';

    // 3. Populate scenario text
    if (this.modalTitle) this.modalTitle.textContent = scenario.title;
    if (this.modalTag) this.modalTag.textContent = scenario.tag;
    if (this.modalDesc) this.modalDesc.textContent = scenario.desc;
    if (this.modalBadge) this.modalBadge.textContent = '[SYNTHETIC DEMO // INTERACTIVE PLAYGROUND]';

    if (this.hudCoords) {
      if (scenario.id === 'building-damage') {
        this.hudCoords.textContent = 'LAT: 34.0522° N | LON: 118.2437° W';
      } else if (scenario.id === 'flood-mapping') {
        this.hudCoords.textContent = 'LAT: 29.9511° N | LON: 90.0715° W';
      } else if (scenario.id === 'infrastructure-collapse') {
        this.hudCoords.textContent = 'LAT: 37.7749° N | LON: 122.4194° W';
      } else {
        this.hudCoords.textContent = 'LAT: 46.8523° N | LON: 121.7603° W';
      }
    }

    // 4. Populate "How the model helps" list
    if (this.modalHelpsList && scenario.helps) {
      this.modalHelpsList.innerHTML = scenario.helps
        .map(h => `<li class="modal-list-item"><span>${h}</span></li>`)
        .join('');
    }

    // 5. Populate "Operational limitations" list
    if (this.modalLimitsList && scenario.limits) {
      this.modalLimitsList.innerHTML = scenario.limits
        .map(l => `<li class="modal-list-item modal-list-item--limit"><span>${l}</span></li>`)
        .join('');
    }

    // 6. Check if scenario has interactive playground
    const isPlayground = scenario.hasInteractivePlayground;
    if (this.modalViewerTabs) this.modalViewerTabs.style.display = isPlayground ? 'block' : 'none';
    if (this.uploadDock) this.uploadDock.style.display = isPlayground ? 'block' : 'none';

    // 7. Open modal overlay
    this.modal.classList.add('modal--open');
    this.modal.setAttribute('aria-hidden', 'false');

    if (this.modalCard) {
      this.modalCard.scrollTop = 0;
    }

    if (this.modalCloseBtn) {
      setTimeout(() => this.modalCloseBtn.focus(), 60);
    }

    // 8. Fetch remote presets & scenario metadata from backend
    await this.loadRemotePresetsAndScenarios(scenario);
  }

  closeModal() {
    if (!this.modal) return;
    this.modal.classList.remove('modal--open');
    this.modal.setAttribute('aria-hidden', 'true');

    if (this.lenis) {
      this.lenis.start();
    }
    document.body.classList.remove('modal-is-open');

    if (this.lastFocusedCard) {
      this.lastFocusedCard.focus();
    }
  }

  /* =========================================================================
     BACKEND PRESETS & SCENARIO METADATA LOADING
     ========================================================================= */

  async loadRemotePresetsAndScenarios(scenario) {
    if (!this.presetsContainer) return;

    this.presetsContainer.innerHTML = '<span class="micro-label" style="opacity: 0.6;">Loading presets...</span>';

    try {
      if (!this.cachedPresets) {
        this.cachedPresets = await getPresets();
      }
      if (!this.cachedScenarios) {
        this.cachedScenarios = await getScenarios();
      }

      // Update scenario description, helps, and limits from API if available
      const remoteScenario = this.cachedScenarios.find(s => s.id === scenario.id);
      if (remoteScenario) {
        if (remoteScenario.description && this.modalDesc) {
          this.modalDesc.textContent = remoteScenario.description;
        }
        if (remoteScenario.how_the_model_helps && this.modalHelpsList) {
          this.modalHelpsList.innerHTML = remoteScenario.how_the_model_helps
            .map(h => `<li class="modal-list-item"><span>${h}</span></li>`)
            .join('');
        }
        if (remoteScenario.limitations && this.modalLimitsList) {
          this.modalLimitsList.innerHTML = remoteScenario.limitations
            .map(l => `<li class="modal-list-item modal-list-item--limit"><span>${l}</span></li>`)
            .join('');
        }
      }

      // Filter presets for this scenario
      const matchedPresets = this.cachedPresets.filter(
        p => p.scenario_id === scenario.id ||
             p.scenario_id.includes(scenario.id) ||
             scenario.id.includes(p.scenario_id) ||
             (scenario.id.includes('landslide') && p.scenario_id.includes('landslide'))
      );

      const presetsToUse = matchedPresets.length > 0 ? matchedPresets : this.cachedPresets;

      this.presetsContainer.innerHTML = '';

      presetsToUse.forEach((preset, idx) => {
        const btn = document.createElement('button');
        btn.className = `modal-preset-btn ${idx === 0 ? 'modal-preset-btn--active' : ''}`;
        btn.textContent = preset.name;
        btn.addEventListener('click', () => {
          this.presetsContainer
            .querySelectorAll('.modal-preset-btn')
            .forEach(b => b.classList.remove('modal-preset-btn--active'));
          btn.classList.add('modal-preset-btn--active');
          this.selectPreset(preset);
        });
        this.presetsContainer.appendChild(btn);
      });

      // Default to first preset
      if (presetsToUse.length > 0) {
        this.selectPreset(presetsToUse[0]);
      }
    } catch (err) {
      console.warn('Could not load backend presets, using procedural scenario tiles:', err);
      if (this.presetsContainer) {
        this.presetsContainer.innerHTML = '';
        const btn = document.createElement('button');
        btn.className = 'modal-preset-btn modal-preset-btn--active';
        btn.textContent = `${scenario.title} (Procedural Demo Pair)`;
        this.presetsContainer.appendChild(btn);
      }
    }
  }

  selectPreset(preset) {
    this.selectedPresetId = preset.id;
    this.customT1File = null;
    this.customT2File = null;

    if (this.labelUploadT1) this.labelUploadT1.textContent = 'UPLOAD T1 (BEFORE)';
    if (this.labelUploadT2) this.labelUploadT2.textContent = 'UPLOAD T2 (AFTER)';

    const fileBtnT1 = document.getElementById('file-btn-t1');
    const fileBtnT2 = document.getElementById('file-btn-t2');
    if (fileBtnT1) fileBtnT1.classList.remove('modal-file-btn--selected');
    if (fileBtnT2) fileBtnT2.classList.remove('modal-file-btn--selected');

    // Load preset image URLs from API
    const t1Url = preset.t1_url || presetImageUrl(preset.id, 't1');
    const t2Url = preset.t2_url || presetImageUrl(preset.id, 't2');

    this.loadedImages.t1 = t1Url;
    this.loadedImages.t2 = t2Url;
    this.loadedImages.mask = '';
    this.loadedImages.heatmap = '';
    this.loadedImages.overlay = '';

    this.setViewMode('split');
    this.updateRunButtonState();
  }

  /* =========================================================================
     VIEW MODE TABS & WIPER SLIDER
     ========================================================================= */

  setupViewModeTabs() {
    this.tabButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        const view = btn.getAttribute('data-view');
        this.tabButtons.forEach(b => b.classList.remove('modal-mode-tab--active'));
        btn.classList.add('modal-mode-tab--active');
        this.setViewMode(view);
      });
    });
  }

  setViewMode(view) {
    this.activeView = view;

    if (!this.wiperImgAfter || !this.wiperImgBefore || !this.wiperClip || !this.wiperDivider) return;

    if (view === 'split') {
      this.wiperDivider.style.display = 'block';
      this.wiperClip.style.display = 'block';
      this.wiperClip.style.clipPath = '';
      this.wiperClip.style.webkitClipPath = '';
      this.wiperImgBefore.src = this.loadedImages.t1;
      this.wiperImgAfter.src = this.loadedImages.t2;
      this.setWiperPosition(this.wiperPosition);
      if (this.hudMode) this.hudMode.textContent = 'MODE: SPLIT COMPARISON (T1 ↔ T2)';
    } else if (view === 't1') {
      this.wiperDivider.style.display = 'none';
      this.wiperClip.style.display = 'block';
      this.wiperClip.style.clipPath = 'none';
      this.wiperClip.style.webkitClipPath = 'none';
      this.wiperImgBefore.src = this.loadedImages.t1;
      if (this.hudMode) this.hudMode.textContent = 'MODE: T1 PRE-DISASTER BASELINE';
    } else if (view === 't2') {
      this.wiperDivider.style.display = 'none';
      this.wiperClip.style.display = 'none';
      this.wiperImgAfter.src = this.loadedImages.t2;
      if (this.hudMode) this.hudMode.textContent = 'MODE: T2 POST-DISASTER PASS';
    } else if (view === 'mask') {
      this.wiperDivider.style.display = 'none';
      this.wiperClip.style.display = 'none';
      this.wiperImgAfter.src = this.loadedImages.mask || this.loadedImages.t2;
      if (this.hudMode) this.hudMode.textContent = 'MODE: AI CHANGE MASK';
    } else if (view === 'heatmap') {
      this.wiperDivider.style.display = 'none';
      this.wiperClip.style.display = 'none';
      this.wiperImgAfter.src = this.loadedImages.heatmap || this.loadedImages.t2;
      const label = this.currentHeatmapType === 'difference_magnitude'
        ? 'DIFFERENCE MAGNITUDE (BASELINE)'
        : 'GRAD-CAM NEURAL ATTENTION';
      if (this.hudMode) this.hudMode.textContent = `MODE: ${label}`;
    }
  }

  setupWiperSlider() {
    if (!this.wiperContainer || !this.wiperDivider) return;

    const onPointerMove = (e) => {
      if (!this.isWiping) return;
      const rect = this.wiperContainer.getBoundingClientRect();
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const x = clientX - rect.left;
      const pct = Math.max(0.04, Math.min(0.96, x / rect.width));
      this.setWiperPosition(pct);
    };

    const onPointerUp = () => {
      this.isWiping = false;
    };

    this.wiperContainer.addEventListener('mousedown', (e) => {
      if (this.activeView !== 'split') return;
      this.isWiping = true;
      onPointerMove(e);
    });

    this.wiperContainer.addEventListener('touchstart', (e) => {
      if (this.activeView !== 'split') return;
      this.isWiping = true;
      onPointerMove(e);
    }, { passive: true });

    window.addEventListener('mousemove', onPointerMove);
    window.addEventListener('touchmove', onPointerMove, { passive: true });
    window.addEventListener('mouseup', onPointerUp);
    window.addEventListener('touchend', onPointerUp);

    this.wiperDivider.setAttribute('tabindex', '0');
    this.wiperDivider.setAttribute('role', 'slider');
    this.wiperDivider.setAttribute('aria-label', 'Wiper split position');
    this.wiperDivider.addEventListener('keydown', (e) => {
      if (this.activeView !== 'split') return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        this.setWiperPosition(Math.max(0.05, this.wiperPosition - 0.05));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        this.setWiperPosition(Math.min(0.95, this.wiperPosition + 0.05));
      }
    });
  }

  setWiperPosition(pct) {
    this.wiperPosition = pct;
    const pct100 = (pct * 100).toFixed(1);
    if (this.wiperContainer) {
      this.wiperContainer.style.setProperty('--split-pct', `${pct100}%`);
    }

    if (this.activeView === 'split' && this.hudMode) {
      const t1 = Math.round(pct * 100);
      const t2 = 100 - t1;
      this.hudMode.textContent = `MODE: SPLIT (T1 ${t1}% / T2 ${t2}%)`;
    }
  }

  /* =========================================================================
     CUSTOM IMAGE UPLOADS & VALIDATION
     ========================================================================= */

  setupImageUploads() {
    const MAX_SIZE = 15 * 1024 * 1024; // 15 MB
    const VALID_EXTS = ['.png', '.jpg', '.jpeg', '.tif', '.tiff'];

    const validateFile = (file) => {
      if (!file) return 'No file selected.';
      if (file.size > MAX_SIZE) {
        return `File '${file.name}' is too large (${(file.size / (1024 * 1024)).toFixed(1)} MB). Maximum allowed is 15 MB.`;
      }
      const ext = '.' + file.name.split('.').pop().toLowerCase();
      if (!VALID_EXTS.includes(ext) && !file.type.startsWith('image/')) {
        return `Invalid file format for '${file.name}'. Allowed formats: PNG, JPG, TIFF.`;
      }
      return null;
    };

    if (this.inputUploadT1) {
      this.inputUploadT1.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const error = validateFile(file);
        if (error) {
          this.showError(error);
          e.target.value = '';
          return;
        }

        this.hideError();
        this.customT1File = file;
        this.selectedPresetId = null;

        if (this.presetsContainer) {
          this.presetsContainer.querySelectorAll('.modal-preset-btn').forEach(b => b.classList.remove('modal-preset-btn--active'));
        }

        const name = file.name.length > 14 ? `${file.name.slice(0, 11)}..` : file.name;
        if (this.labelUploadT1) this.labelUploadT1.textContent = `✓ T1: ${name}`;
        const fileBtnT1 = document.getElementById('file-btn-t1');
        if (fileBtnT1) fileBtnT1.classList.add('modal-file-btn--selected');

        this.loadedImages.t1 = URL.createObjectURL(file);
        this.setViewMode(this.activeView);
        this.updateRunButtonState();
      });
    }

    if (this.inputUploadT2) {
      this.inputUploadT2.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const error = validateFile(file);
        if (error) {
          this.showError(error);
          e.target.value = '';
          return;
        }

        this.hideError();
        this.customT2File = file;
        this.selectedPresetId = null;

        if (this.presetsContainer) {
          this.presetsContainer.querySelectorAll('.modal-preset-btn').forEach(b => b.classList.remove('modal-preset-btn--active'));
        }

        const name = file.name.length > 14 ? `${file.name.slice(0, 11)}..` : file.name;
        if (this.labelUploadT2) this.labelUploadT2.textContent = `✓ T2: ${name}`;
        const fileBtnT2 = document.getElementById('file-btn-t2');
        if (fileBtnT2) fileBtnT2.classList.add('modal-file-btn--selected');

        this.loadedImages.t2 = URL.createObjectURL(file);
        this.setViewMode(this.activeView);
        this.updateRunButtonState();
      });
    }
  }

  updateRunButtonState() {
    if (!this.btnRunAnalysis) return;

    const canRun = Boolean(this.selectedPresetId || (this.customT1File && this.customT2File));
    this.btnRunAnalysis.disabled = !canRun || this.isLoading;
    this.btnRunAnalysis.setAttribute('aria-disabled', String(!canRun || this.isLoading));

    if (canRun && !this.isLoading) {
      this.btnRunAnalysis.style.boxShadow = '0 0 16px rgba(59, 76, 255, 0.85)';
    } else {
      this.btnRunAnalysis.style.boxShadow = '';
    }
  }

  /* =========================================================================
     EXECUTE PIPELINE VIA REAL BACKEND API
     ========================================================================= */

  setupRunPipeline() {
    if (!this.btnRunAnalysis) return;

    this.btnRunAnalysis.addEventListener('click', () => {
      this.executeApiPipeline();
    });
  }

  async executeApiPipeline() {
    if (this.isLoading) return;
    this.isLoading = true;
    this.hideError();
    this.updateRunButtonState();

    // Show scanner HUD with sleep/warmup message
    if (this.scanHud && this.scanText) {
      this.scanHud.style.display = 'flex';
      this.scanText.textContent = 'WAKING UP SERVER... FIRST REQUEST CAN TAKE UP TO A MINUTE';
    }

    try {
      const response = await predict({
        t1: this.customT1File,
        t2: this.customT2File,
        presetId: this.selectedPresetId,
        threshold: 0.5,
        align: true,
        explain: true,
      });

      this.lastJobId = response.job_id;

      // Format Base64 images with proper data URI prefix
      const formatB64 = (b64) => {
        if (!b64) return '';
        return b64.startsWith('data:') ? b64 : `data:image/png;base64,${b64}`;
      };

      this.loadedImages.mask = formatB64(response.mask_png_base64);
      this.loadedImages.heatmap = formatB64(response.heatmap_png_base64);
      this.loadedImages.overlay = formatB64(response.overlay_png_base64);

      // Label heatmap tab strictly according to returned heatmap_type
      this.currentHeatmapType = response.heatmap_type;
      if (this.heatmapTab) {
        if (response.heatmap_type === 'difference_magnitude') {
          this.heatmapTab.textContent = 'Difference magnitude (baseline)';
        } else {
          this.heatmapTab.textContent = 'Grad-CAM Neural Attention';
        }
      }

      // Update mode badge
      if (this.modalBadge) {
        const modeLabel = response.mode === 'model' ? 'MODEL MODE (SIAMESE + GRAD-CAM)' : 'BASELINE MODE (DIFFERENCE)';
        this.modalBadge.textContent = `[API: ${modeLabel}]`;
      }

      // Update disclaimer text
      if (this.modalDisclaimer && response.disclaimer) {
        this.modalDisclaimer.textContent = `[${response.disclaimer.toUpperCase()}]`;
      }

      // Render actual quantitative metrics returned by the API
      this.renderApiResultsDashboard(response);

      // Enable export buttons
      if (this.btnExportGeoJSON) this.btnExportGeoJSON.disabled = false;
      if (this.btnExportReport) this.btnExportReport.disabled = false;

      // Switch to AI Change Mask view
      this.tabButtons.forEach(b => b.classList.remove('modal-mode-tab--active'));
      const maskTab = this.tabButtons.find(b => b.getAttribute('data-view') === 'mask');
      if (maskTab) maskTab.classList.add('modal-mode-tab--active');
      this.setViewMode('mask');

    } catch (err) {
      console.error('Pipeline execution failed:', err);
      this.showError(err.message || 'Pipeline failed to process images. Please try again.');
    } finally {
      this.isLoading = false;
      if (this.scanHud) this.scanHud.style.display = 'none';
      this.updateRunButtonState();
    }
  }

  renderApiResultsDashboard(response) {
    if (!this.metricsGrid) return;

    if (this.metricsEmpty) this.metricsEmpty.style.display = 'none';
    this.metricsGrid.style.display = 'grid';
    this.metricsGrid.innerHTML = '';

    const stats = response.stats || {};
    const timings = response.timings_ms || {};
    const totalTimeMs = (
      (timings.preprocess || 0) +
      (timings.inference || 0) +
      (timings.explain || 0) +
      (timings.render || 0)
    ).toFixed(0);

    const cards = [
      {
        label: 'CHANGED FRACTION',
        value: `${stats.changed_percent ?? '--'}%`,
        badge: response.mode ? response.mode.toUpperCase() : 'VERIFIED',
        alert: stats.changed_percent > 10 ? 'danger' : 'warning',
      },
      {
        label: 'CHANGED PIXELS',
        value: stats.changed_pixels != null ? `${stats.changed_pixels.toLocaleString()} px` : '--',
        badge: 'EXACT PIXEL COUNT',
      },
      {
        label: 'IDENTIFIED CLUSTERS',
        value: stats.num_regions != null ? `${stats.num_regions} regions` : '--',
        badge: 'CONTOURS',
        alert: 'success',
      },
      {
        label: 'CO-REGISTRATION',
        value: response.alignment?.applied ? response.alignment.method : 'Bypassed / None',
        badge: response.alignment?.applied ? 'ALIGNED' : 'RAW PASS',
      },
      {
        label: 'PIPELINE LATENCY',
        value: `${timings.inference ?? '--'} ms inference`,
        badge: `${totalTimeMs} ms TOTAL`,
      },
      {
        label: 'IMAGE RESOLUTION',
        value: response.image_size ? `${response.image_size.width} × ${response.image_size.height}` : '--',
        badge: 'TELEMETRY',
      },
    ];

    cards.forEach(c => {
      const cardEl = document.createElement('div');
      cardEl.className = 'modal-metric-card';
      const alertClass = c.alert ? `modal-metric-badge--${c.alert}` : '';
      cardEl.innerHTML = `
        <div class="modal-metric-header">
          <span class="modal-metric-label">${c.label}</span>
          ${c.badge ? `<span class="modal-metric-badge ${alertClass}">${c.badge}</span>` : ''}
        </div>
        <div class="modal-metric-value">${c.value}</div>
      `;
      this.metricsGrid.appendChild(cardEl);
    });
  }

  /* =========================================================================
     ERROR BANNER HANDLING
     ========================================================================= */

  setupErrorBanner() {
    if (this.errorRetryBtn) {
      this.errorRetryBtn.addEventListener('click', () => {
        this.hideError();
        this.executeApiPipeline();
      });
    }
  }

  showError(message) {
    if (!this.errorBanner || !this.errorText) return;
    this.errorText.textContent = message;
    this.errorBanner.style.display = 'flex';
  }

  hideError() {
    if (this.errorBanner) {
      this.errorBanner.style.display = 'none';
    }
  }

  /* =========================================================================
     REAL FILE EXPORTS (GEOJSON & REPORT DOWNLOADS)
     ========================================================================= */

  setupExports() {
    if (this.btnExportGeoJSON) {
      this.btnExportGeoJSON.addEventListener('click', async () => {
        if (!this.lastJobId) return;
        try {
          const blob = await exportGeoJson(this.lastJobId);
          this.triggerBrowserDownload(blob, `change_vectors_${this.lastJobId}.geojson`);
        } catch (err) {
          this.showError('Failed to download GeoJSON mask: ' + err.message);
        }
      });
    }

    if (this.btnExportReport) {
      this.btnExportReport.addEventListener('click', async () => {
        if (!this.lastJobId) return;
        try {
          const result = await exportReport(this.lastJobId);
          const blob = result instanceof Blob ? result : new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' });
          this.triggerBrowserDownload(blob, `assessment_report_${this.lastJobId}.json`);
        } catch (err) {
          this.showError('Failed to download assessment report: ' + err.message);
        }
      });
    }
  }

  triggerBrowserDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  /* =========================================================================
     CAROUSEL TRACK DRAG & SCROLLING
     ========================================================================= */

  dragStart(e) {
    if (e.target.closest('.modal-card') || e.target.closest('.modal-overlay')) return;
    this.isDragging = true;
    this.startX = e.clientX;
    this.track.classList.add('is-dragging');
  }

  dragMove(e) {
    if (!this.isDragging) return;
    const diff = e.clientX - this.startX;
    this.currentTranslate = this.prevTranslate + diff;
    this.applyTransform();
  }

  dragEnd() {
    if (!this.isDragging) return;
    this.isDragging = false;
    this.track.classList.remove('is-dragging');
    this.snapToNearest();
  }

  touchStart(e) {
    if (e.target.closest('.modal-card')) return;
    this.isDragging = true;
    this.startX = e.touches[0].clientX;
  }

  touchMove(e) {
    if (!this.isDragging) return;
    const diff = e.touches[0].clientX - this.startX;
    this.currentTranslate = this.prevTranslate + diff;
    this.applyTransform();
  }

  touchEnd() {
    this.isDragging = false;
    this.snapToNearest();
  }

  snapToNearest() {
    const cardWidth = this.cards[0].offsetWidth + 24;
    const index = Math.round(-this.currentTranslate / cardWidth);
    this.goToIndex(index);
  }

  goToIndex(index) {
    this.currentIndex = Math.max(0, Math.min(this.cards.length - 1, index));
    const cardWidth = this.cards[0].offsetWidth + 24;
    const target = -this.currentIndex * cardWidth;

    gsap.to(this, {
      currentTranslate: target,
      duration: 0.55,
      ease: 'power3.out',
      onUpdate: () => this.applyTransform(),
      onComplete: () => {
        this.prevTranslate = target;
        this.updateNavButtons();
      }
    });

    this.updateNavButtons();
  }

  slidePrev() {
    if (this.currentIndex > 0) {
      this.goToIndex(this.currentIndex - 1);
    }
  }

  slideNext() {
    if (this.currentIndex < this.cards.length - 1) {
      this.goToIndex(this.currentIndex + 1);
    }
  }

  updateNavButtons() {
    if (this.prevBtn) {
      const isStart = this.currentIndex <= 0;
      this.prevBtn.disabled = isStart;
      this.prevBtn.setAttribute('aria-disabled', isStart ? 'true' : 'false');
      this.prevBtn.classList.toggle('carousel-nav__btn--disabled', isStart);
    }
    if (this.nextBtn) {
      const isEnd = this.currentIndex >= this.cards.length - 1;
      this.nextBtn.disabled = isEnd;
      this.nextBtn.setAttribute('aria-disabled', isEnd ? 'true' : 'false');
      this.nextBtn.classList.toggle('carousel-nav__btn--disabled', isEnd);
    }
  }

  applyTransform() {
    if (this.track) {
      this.track.style.transform = `translateX(${this.currentTranslate}px)`;
    }
  }
}
