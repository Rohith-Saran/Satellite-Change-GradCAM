export class ExplainabilityToggle {
  constructor(sceneManager) {
    this.sceneManager = sceneManager;
    this.buttons = document.querySelectorAll('.mode-btn');
    this.captionText = document.querySelector('.explain-caption__text');
    this.legendContainer = document.querySelector('.explain-legend');

    this.descriptions = {
      0: 'TEMPORAL SPLIT // Drag slider to compare pre-disaster optical baseline with post-event capture.',
      1: 'BINARY CHANGE MASK // Neural segmentation output isolating flooded zones, collapsed structures, and debris flow.',
      2: 'GRAD-CAM HEATMAP // Gradient-weighted class activation map showing neural influence regions. Note: Heatmaps highlight decision salience, not empirical ground proof.',
      3: 'HYBRID HUD OVERLAY // Multi-layer analytical projection combining satellite imagery, Grad-CAM gradients, and detected perimeter vectors.'
    };

    this.init();
  }

  init() {
    if (!this.buttons.length) return;

    this.buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = parseInt(btn.getAttribute('data-mode'), 10);
        this.setMode(mode);
      });
    });

    // Default mode
    this.setMode(0);
  }

  setMode(mode) {
    this.buttons.forEach((btn) => {
      const btnMode = parseInt(btn.getAttribute('data-mode'), 10);
      const isActive = btnMode === mode;
      btn.classList.toggle('mode-btn--active', isActive);
      btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    });

    if (this.captionText && this.descriptions[mode]) {
      this.captionText.textContent = this.descriptions[mode];
    }

    if (this.legendContainer) {
      this.legendContainer.setAttribute('data-active-mode', mode.toString());
    }

    if (this.sceneManager) {
      this.sceneManager.setChangeMode(mode);
    }
  }
}
