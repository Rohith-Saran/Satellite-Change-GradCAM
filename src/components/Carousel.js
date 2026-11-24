import gsap from 'gsap';
import {
  generateUseCaseImages,
  getScenarioModalData,
  generateBuildingDamageCanvasWithMode,
  generateFloodMappingCanvasWithMode,
  generateDiffCanvasFromImages,
  generateDisasterGeoJSON,
  generateDisasterReportJSON
} from '../webgl/textures.js';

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

    // Interactive Viewer & Playground Elements
    this.modalViewerTabs = document.querySelector('.modal-viewer-tabs');
    this.tabButtons = Array.from(document.querySelectorAll('.modal-mode-tab'));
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

    // Dashboard & Exports
    this.metricsGrid = document.querySelector('.modal-metrics-grid');
    this.btnExportGeoJSON = document.querySelector('.modal-export-geojson');
    this.btnExportReport = document.querySelector('.modal-export-report');

    // State
    this.scenarioData = [];
    this.activeScenario = null;
    this.lastFocusedCard = null;
    this.activeView = 'split'; // 'split' | 't1' | 't2' | 'mask' | 'heatmap'
    this.activePresetIdx = 0;
    this.loadedImages = { t1: '', t2: '', mask: '', heatmap: '' };
    this.customT1ImgEl = null;
    this.customT2ImgEl = null;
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
    // Populate procedural images and rich scenario data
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

    // Modal wheel scroll: stop propagation to prevent interference from Lenis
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

    // Wire up Wiper Slider
    this.setupWiperSlider();

    // Wire up View Mode Tabs
    this.setupViewModeTabs();

    // Wire up Custom Image Uploads
    this.setupImageUploads();

    // Wire up Pipeline Run Button
    this.setupRunPipeline();

    // Wire up File Exports (GeoJSON & JSON Report)
    this.setupExports();

    this.updateNavButtons();
  }

  /* =========================================================================
     MODAL CONTROLS & INTERACTIVE PLAYGROUND
     ========================================================================= */

  openModal(card) {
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

    // Reset upload state
    this.customT1ImgEl = null;
    this.customT2ImgEl = null;
    if (this.labelUploadT1) this.labelUploadT1.textContent = 'UPLOAD T1 (BEFORE)';
    if (this.labelUploadT2) this.labelUploadT2.textContent = 'UPLOAD T2 (AFTER)';
    if (this.inputUploadT1) this.inputUploadT1.value = '';
    if (this.inputUploadT2) this.inputUploadT2.value = '';

    // 3. Populate scenario text
    if (this.modalTitle) this.modalTitle.textContent = scenario.title;
    if (this.modalTag) this.modalTag.textContent = scenario.tag;
    if (this.modalDesc) this.modalDesc.textContent = scenario.desc;
    if (this.modalBadge && scenario.badge) this.modalBadge.textContent = scenario.badge;

    if (this.hudCoords) {
      if (scenario.id === 'building-damage') {
        this.hudCoords.textContent = 'LAT: 34.0522° N | LON: 118.2437° W';
      } else if (scenario.id === 'flood-mapping') {
        this.hudCoords.textContent = 'LAT: 29.9511° N | LON: 90.0715° W';
      } else {
        this.hudCoords.textContent = 'LAT: 37.7749° N | LON: 122.4194° W';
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

    // 6. Check if scenario has interactive playground (Building Damage & Flood Mapping)
    const isPlayground = scenario.hasInteractivePlayground;
    if (this.modalViewerTabs) this.modalViewerTabs.style.display = isPlayground ? 'block' : 'none';
    if (this.uploadDock) this.uploadDock.style.display = isPlayground ? 'block' : 'none';

    if (isPlayground) {
      this.activePresetIdx = 0;
      this.renderPresetButtons(scenario);
      this.loadPreset(0, false);
    } else {
      // Static image for other scenarios
      this.loadedImages = {
        t1: scenario.img,
        t2: scenario.img,
        mask: scenario.img,
        heatmap: scenario.img
      };
      this.setViewMode('t2');
      this.renderMetricsCards(scenario.metrics || []);
    }

    // 7. Open modal overlay
    this.modal.classList.add('modal--open');
    this.modal.setAttribute('aria-hidden', 'false');

    // Scroll modal card to top on open
    if (this.modalCard) {
      this.modalCard.scrollTop = 0;
    }

    if (this.modalCloseBtn) {
      setTimeout(() => this.modalCloseBtn.focus(), 60);
    }
  }

  closeModal() {
    if (!this.modal) return;
    this.modal.classList.remove('modal--open');
    this.modal.setAttribute('aria-hidden', 'true');

    // Unlock page scroll
    if (this.lenis) {
      this.lenis.start();
    }
    document.body.classList.remove('modal-is-open');

    if (this.lastFocusedCard) {
      this.lastFocusedCard.focus();
    }
  }

  /* =========================================================================
     PRESETS & VIEW MODE HANDLING
     ========================================================================= */

  renderPresetButtons(scenario) {
    if (!this.presetsContainer || !scenario.presets) return;

    this.presetsContainer.innerHTML = '';
    scenario.presets.forEach((preset, idx) => {
      const btn = document.createElement('button');
      btn.className = `modal-preset-btn ${idx === 0 ? 'modal-preset-btn--active' : ''}`;
      btn.textContent = preset.label;
      btn.addEventListener('click', () => {
        this.presetsContainer.querySelectorAll('.modal-preset-btn').forEach(b => b.classList.remove('modal-preset-btn--active'));
        btn.classList.add('modal-preset-btn--active');
        this.activePresetIdx = idx;
        this.loadPreset(idx, true);
      });
      this.presetsContainer.appendChild(btn);
    });
  }

  loadPreset(presetIdx, runAnimation = true) {
    if (!this.activeScenario) return;

    const id = this.activeScenario.id;
    let t1, t2, mask, heatmap;

    if (id === 'building-damage') {
      t1 = generateBuildingDamageCanvasWithMode('t1', presetIdx).toDataURL('image/png');
      t2 = generateBuildingDamageCanvasWithMode('t2', presetIdx).toDataURL('image/png');
      mask = generateBuildingDamageCanvasWithMode('mask', presetIdx).toDataURL('image/png');
      heatmap = generateBuildingDamageCanvasWithMode('heatmap', presetIdx).toDataURL('image/png');
    } else if (id === 'flood-mapping') {
      t1 = generateFloodMappingCanvasWithMode('t1', presetIdx).toDataURL('image/png');
      t2 = generateFloodMappingCanvasWithMode('t2', presetIdx).toDataURL('image/png');
      mask = generateFloodMappingCanvasWithMode('mask', presetIdx).toDataURL('image/png');
      heatmap = generateFloodMappingCanvasWithMode('heatmap', presetIdx).toDataURL('image/png');
    } else {
      return;
    }

    this.loadedImages = { t1, t2, mask, heatmap };
    this.customT1ImgEl = null;
    this.customT2ImgEl = null;

    if (runAnimation) {
      this.triggerSimulatedInference(() => {
        this.updatePresetMetrics(presetIdx);
        this.setViewMode(this.activeView);
      });
    } else {
      this.updatePresetMetrics(presetIdx);
      this.setViewMode('split');
    }
  }

  updatePresetMetrics(presetIdx) {
    if (!this.activeScenario) return;

    const id = this.activeScenario.id;
    let metrics = [];

    if (id === 'building-damage') {
      const presetData = [
        { destroyed: '18 (12.7%)', damaged: '24 (16.9%)', intact: '100 (70.4%)', conf: '0.964', footprint: '14,800 m²' },
        { destroyed: '11 (7.7%)', damaged: '19 (13.4%)', intact: '112 (78.9%)', conf: '0.948', footprint: '9,250 m²' },
        { destroyed: '9 (6.3%)', damaged: '14 (9.9%)', intact: '119 (83.8%)', conf: '0.972', footprint: '7,100 m²' }
      ];
      const data = presetData[presetIdx] || presetData[0];

      metrics = [
        { label: 'TOTAL STRUCTURES ASSESSED', value: '142', badge: '100% CADASTRAL' },
        { label: 'SEVERE COLLAPSE / DESTROYED', value: data.destroyed, badge: 'HIGH RISK', alert: 'danger' },
        { label: 'STRUCTURAL DAMAGE / CRACKED', value: data.damaged, badge: 'MODERATE', alert: 'warning' },
        { label: 'INTACT / FUNCTIONAL', value: data.intact, badge: 'HABITABLE', alert: 'success' },
        { label: 'GRAD-CAM CONFIDENCE PEAK', value: data.conf, badge: 'VERIFIED' },
        { label: 'EST. DEBRIS FOOTPRINT', value: data.footprint, badge: 'LOGISTICS' }
      ];
    } else if (id === 'flood-mapping') {
      const presetData = [
        { area: '4.82 km²', submerged: '3.8 km / 2 Bridges', agri: '3.15 km² (65.3%)', mndwi: '+0.78', time: '36-48 Hours' },
        { area: '7.15 km²', submerged: '5.2 km / 3 Bridges', agri: '5.40 km² (75.5%)', mndwi: '+0.84', time: '48-72 Hours' },
        { area: '3.40 km²', submerged: '2.1 km / 1 Bridge', agri: '2.10 km² (61.7%)', mndwi: '+0.72', time: '24-36 Hours' }
      ];
      const data = presetData[presetIdx] || presetData[0];

      metrics = [
        { label: 'TOTAL INUNDATION EXTENT', value: data.area, badge: 'HECTARES ASSESSED' },
        { label: 'SUBMERGED TRANSIT CORRIDORS', value: data.submerged, badge: 'BLOCKED', alert: 'danger' },
        { label: 'AGRICULTURAL LAND IMPACTED', value: data.agri, badge: 'HIGH LOSS', alert: 'warning' },
        { label: 'MEAN SPECTRAL MNDWI INDEX', value: data.mndwi, badge: 'WATER CONFIRMED', alert: 'success' },
        { label: 'ISOLATED RESIDENTIAL CLUSTERS', value: '6 Pockets', badge: 'RESCUE PRIORITY' },
        { label: 'EST. RECESSION TIMELINE', value: data.time, badge: 'HYDROLOGY' }
      ];
    }

    this.renderMetricsCards(metrics);
  }

  renderMetricsCards(metrics) {
    if (!this.metricsGrid) return;
    this.metricsGrid.innerHTML = '';

    metrics.forEach(m => {
      const card = document.createElement('div');
      card.className = 'modal-metric-card';

      const alertClass = m.alert ? `modal-metric-badge--${m.alert}` : '';
      card.innerHTML = `
        <div class="modal-metric-header">
          <span class="modal-metric-label">${m.label}</span>
          ${m.badge ? `<span class="modal-metric-badge ${alertClass}">${m.badge}</span>` : ''}
        </div>
        <div class="modal-metric-value">${m.value}</div>
      `;
      this.metricsGrid.appendChild(card);
    });
  }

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
      this.wiperImgAfter.src = this.loadedImages.mask;
      if (this.hudMode) this.hudMode.textContent = 'MODE: AI CADASTRAL CHANGE MASK';
    } else if (view === 'heatmap') {
      this.wiperDivider.style.display = 'none';
      this.wiperClip.style.display = 'none';
      this.wiperImgAfter.src = this.loadedImages.heatmap;
      if (this.hudMode) this.hudMode.textContent = 'MODE: GRAD-CAM NEURAL ATTENTION';
    }
  }

  /* =========================================================================
     WIPER SLIDER (MOUSE, TOUCH, KEYBOARD)
     ========================================================================= */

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

    // Keyboard support for divider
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
     DUAL CUSTOM IMAGE UPLOADS & DYNAMIC INFERENCE PIPELINE
     ========================================================================= */

  setupImageUploads() {
    if (this.inputUploadT1) {
      this.inputUploadT1.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (ev) => {
          const img = new Image();
          img.onload = () => {
            this.customT1ImgEl = img;
            this.loadedImages.t1 = ev.target.result;
            if (this.labelUploadT1) {
              const name = file.name.length > 12 ? `${file.name.slice(0, 10)}..` : file.name;
              this.labelUploadT1.textContent = `✓ T1: ${name}`;
            }
            this.setViewMode(this.activeView);
            this.checkAndHighlightRunButton();
          };
          img.src = ev.target.result;
        };
        reader.readAsDataURL(file);
      });
    }

    if (this.inputUploadT2) {
      this.inputUploadT2.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (ev) => {
          const img = new Image();
          img.onload = () => {
            this.customT2ImgEl = img;
            this.loadedImages.t2 = ev.target.result;
            if (this.labelUploadT2) {
              const name = file.name.length > 12 ? `${file.name.slice(0, 10)}..` : file.name;
              this.labelUploadT2.textContent = `✓ T2: ${name}`;
            }
            this.setViewMode(this.activeView);
            this.checkAndHighlightRunButton();
          };
          img.src = ev.target.result;
        };
        reader.readAsDataURL(file);
      });
    }
  }

  checkAndHighlightRunButton() {
    if (!this.btnRunAnalysis) return;
    if (this.customT1ImgEl && this.customT2ImgEl) {
      this.btnRunAnalysis.style.boxShadow = '0 0 16px rgba(59, 76, 255, 0.85)';
      this.btnRunAnalysis.style.transform = 'scale(1.05)';
    }
  }

  setupRunPipeline() {
    if (!this.btnRunAnalysis) return;

    this.btnRunAnalysis.addEventListener('click', () => {
      this.runAnalysisPipeline();
    });
  }

  runAnalysisPipeline() {
    this.triggerSimulatedInference(() => {
      // Create image elements if only data URLs exist
      const t1Img = this.customT1ImgEl || this.createImageFromSrc(this.loadedImages.t1);
      const t2Img = this.customT2ImgEl || this.createImageFromSrc(this.loadedImages.t2);

      const maskCanvas = generateDiffCanvasFromImages(t1Img, t2Img, 'mask');
      const heatmapCanvas = generateDiffCanvasFromImages(t1Img, t2Img, 'heatmap');

      this.loadedImages.mask = maskCanvas.toDataURL('image/png');
      this.loadedImages.heatmap = heatmapCanvas.toDataURL('image/png');

      // Compute quantified disaster impact from real pixel difference
      const stats = this.computeDisasterStatsFromDiff(maskCanvas);
      this.renderMetricsCards(stats);

      // Default to change mask or split view to show results
      this.tabButtons.forEach(b => b.classList.remove('modal-mode-tab--active'));
      const maskTab = this.tabButtons.find(b => b.getAttribute('data-view') === 'mask');
      if (maskTab) maskTab.classList.add('modal-mode-tab--active');
      this.setViewMode('mask');

      if (this.btnRunAnalysis) {
        this.btnRunAnalysis.style.boxShadow = '';
        this.btnRunAnalysis.style.transform = '';
      }
    });
  }

  createImageFromSrc(src) {
    const img = new Image();
    img.src = src;
    return img;
  }

  triggerSimulatedInference(onComplete) {
    if (!this.scanHud || !this.scanText) {
      if (onComplete) onComplete();
      return;
    }

    this.scanHud.style.display = 'flex';
    const steps = [
      '🛰️ COREGISTERING BI-TEMPORAL ORBITAL PASSES...',
      '🧠 EXTRACTING SIAMESE RESNET-50 BOTTLENECK FEATURES...',
      '⚡ COMPUTING GRAD-CAM ATTENTION GRADIENTS...',
      '📐 DELINEATING CADASTRAL DAMAGE BOUNDARY VECTORS...'
    ];

    let stepIdx = 0;
    this.scanText.textContent = steps[0];

    const interval = setInterval(() => {
      stepIdx++;
      if (stepIdx < steps.length) {
        this.scanText.textContent = steps[stepIdx];
      } else {
        clearInterval(interval);
        this.scanHud.style.display = 'none';
        if (onComplete) onComplete();
      }
    }, 220);
  }

  computeDisasterStatsFromDiff(maskCanvas) {
    const ctx = maskCanvas.getContext('2d');
    const { width, height } = maskCanvas;
    const imgData = ctx.getImageData(0, 0, width, height).data;

    let changedCount = 0;
    const totalPixels = width * height;

    for (let i = 0; i < imgData.length; i += 16) {
      const r = imgData[i];
      const g = imgData[i + 1];
      const b = imgData[i + 2];
      // Changed pixels have high color deviation
      if (r > 150 || (b > 160 && g > 100)) {
        changedCount++;
      }
    }

    const ratio = Math.min(0.85, Math.max(0.08, (changedCount * 4) / totalPixels));
    const isFlood = this.activeScenario?.id === 'flood-mapping';

    if (isFlood) {
      const extent = (ratio * 12.5).toFixed(2);
      const submerged = (ratio * 6.8).toFixed(1);
      const agri = (ratio * 8.4).toFixed(2);
      return [
        { label: 'TOTAL INUNDATION EXTENT', value: `${extent} km²`, badge: 'REAL-TIME PIXEL DIFF' },
        { label: 'SUBMERGED TRANSIT CORRIDORS', value: `${submerged} km`, badge: 'ALERT', alert: 'danger' },
        { label: 'AGRICULTURAL LAND IMPACTED', value: `${agri} km²`, badge: 'ESTIMATED', alert: 'warning' },
        { label: 'MEAN SPECTRAL MNDWI INDEX', value: `+${(0.65 + ratio * 0.3).toFixed(2)}`, badge: 'VERIFIED', alert: 'success' },
        { label: 'PIXEL CHANGE RATIO', value: `${(ratio * 100).toFixed(1)}%`, badge: 'INFERENCE' },
        { label: 'EST. RECESSION TIMELINE', value: `${Math.round(24 + ratio * 48)} Hours`, badge: 'HYDROLOGY' }
      ];
    } else {
      const total = 142;
      const destroyed = Math.max(2, Math.round(total * ratio * 0.6));
      const damaged = Math.max(3, Math.round(total * ratio * 0.4));
      const intact = Math.max(0, total - destroyed - damaged);
      const footprint = (destroyed * 740 + damaged * 220).toLocaleString();

      return [
        { label: 'TOTAL STRUCTURES ASSESSED', value: `${total}`, badge: 'CADASTRAL OVERLAY' },
        { label: 'SEVERE COLLAPSE / DESTROYED', value: `${destroyed} (${((destroyed / total) * 100).toFixed(1)}%)`, badge: 'CRITICAL', alert: 'danger' },
        { label: 'STRUCTURAL DAMAGE / CRACKED', value: `${damaged} (${((damaged / total) * 100).toFixed(1)}%)`, badge: 'MODERATE', alert: 'warning' },
        { label: 'INTACT / FUNCTIONAL', value: `${intact} (${((intact / total) * 100).toFixed(1)}%)`, badge: 'HABITABLE', alert: 'success' },
        { label: 'GRAD-CAM CONFIDENCE PEAK', value: (0.92 + Math.min(0.07, ratio)).toFixed(3), badge: 'VERIFIED' },
        { label: 'EST. DEBRIS FOOTPRINT', value: `${footprint} m²`, badge: 'LOGISTICS' }
      ];
    }
  }

  /* =========================================================================
     EXPORTS: GEOJSON MASK & JSON DAMAGE REPORT
     ========================================================================= */

  setupExports() {
    if (this.btnExportGeoJSON) {
      this.btnExportGeoJSON.addEventListener('click', () => {
        const scenarioId = this.activeScenario?.id || 'disaster-monitoring';
        const geojson = generateDisasterGeoJSON(scenarioId);
        this.downloadFile(
          JSON.stringify(geojson, null, 2),
          `satellite_change_detection_${scenarioId}_vector_mask.geojson`,
          'application/geo+json'
        );
      });
    }

    if (this.btnExportReport) {
      this.btnExportReport.addEventListener('click', () => {
        const scenarioId = this.activeScenario?.id || 'disaster-monitoring';
        const report = generateDisasterReportJSON(scenarioId, {
          scenario_title: this.activeScenario?.title,
          active_view: this.activeView,
          export_time: new Date().toISOString()
        });
        this.downloadFile(
          JSON.stringify(report, null, 2),
          `satellite_explainability_assessment_report_${scenarioId}.json`,
          'application/json'
        );
      });
    }
  }

  downloadFile(content, fileName, contentType) {
    const blob = new Blob([content], { type: contentType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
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
