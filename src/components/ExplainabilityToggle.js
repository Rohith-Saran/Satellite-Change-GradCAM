export class ExplainabilityToggle {
  constructor(sceneManager) {
    this.sceneManager = sceneManager;
    this.buttons = Array.from(document.querySelectorAll('.mode-btn'));
    this.captionText = document.querySelector('.explain-caption__text');
    this.legendContainer = document.querySelector('.explain-legend');

    this.descriptions = {
      0: 'TEMPORAL SPLIT // Drag slider or use Left/Right arrow keys to compare pre-event optical baseline with post-disaster capture.',
      1: 'BINARY CHANGE MASK // Neural segmentation output isolating flooded zones, collapsed structures, and debris flow boundaries.',
      2: 'GRAD-CAM HEATMAP // Gradient-weighted class activation map showing neural influence regions. Note: Heatmaps highlight decision salience, not empirical ground proof.',
      3: 'HYBRID HUD OVERLAY // Multi-layer analytical projection combining satellite imagery, Grad-CAM gradients, and detected perimeter vectors.'
    };

    this.init();
  }

  init() {
    if (!this.buttons.length) return;

    this.buttons.forEach((btn, idx) => {
      btn.setAttribute('role', 'tab');
      btn.setAttribute('tabindex', idx === 0 ? '0' : '-1');

      btn.addEventListener('click', () => {
        const mode = parseInt(btn.getAttribute('data-mode'), 10);
        this.setMode(mode);
      });

      // Keyboard arrow navigation between tabs
      btn.addEventListener('keydown', (e) => {
        let targetIdx = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          e.preventDefault();
          targetIdx = (idx + 1) % this.buttons.length;
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          e.preventDefault();
          targetIdx = (idx - 1 + this.buttons.length) % this.buttons.length;
        }

        if (targetIdx !== null) {
          const targetBtn = this.buttons[targetIdx];
          targetBtn.focus();
          const mode = parseInt(targetBtn.getAttribute('data-mode'), 10);
          this.setMode(mode);
        }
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
      btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
      btn.setAttribute('tabindex', isActive ? '0' : '-1');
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
