export class BeforeAfterSlider {
  constructor(sceneManager) {
    this.sceneManager = sceneManager;
    this.container = document.querySelector('.compare-slider');
    this.handle = document.querySelector('.compare-slider__handle');
    this.dividerLine = document.querySelector('.compare-slider__line');
    this.beforeLabel = document.querySelector('.compare-label--before');
    this.afterLabel = document.querySelector('.compare-label--after');
    this.readout = document.querySelector('.compare-readout__value');

    this.isDragging = false;
    this.split = 0.5;

    this.init();
  }

  init() {
    if (!this.container || !this.handle) return;

    this.setSplit(0.5);

    // Mouse drag
    this.handle.addEventListener('mousedown', (e) => {
      this.startDrag(e);
    });

    this.container.addEventListener('mousedown', (e) => {
      if (e.target !== this.handle) {
        this.onPointerMove(e);
        this.startDrag(e);
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (this.isDragging) {
        this.onPointerMove(e);
      }
    });

    window.addEventListener('mouseup', () => {
      this.isDragging = false;
      document.body.classList.remove('is-dragging');
    });

    // Touch support for mobile / tablets
    this.handle.addEventListener('touchstart', (e) => {
      this.startDrag(e.touches[0]);
    }, { passive: true });

    window.addEventListener('touchmove', (e) => {
      if (this.isDragging) {
        this.onPointerMove(e.touches[0]);
      }
    }, { passive: true });

    window.addEventListener('touchend', () => {
      this.isDragging = false;
      document.body.classList.remove('is-dragging');
    });

    // Keyboard accessibility: Left / Right arrows
    this.handle.setAttribute('tabindex', '0');
    this.handle.setAttribute('role', 'slider');
    this.handle.setAttribute('aria-label', 'Satellite temporal split slider');
    this.handle.setAttribute('aria-valuemin', '0');
    this.handle.setAttribute('aria-valuemax', '100');
    this.handle.setAttribute('aria-valuenow', '50');

    this.handle.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        this.setSplit(this.split - 0.05);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        this.setSplit(this.split + 0.05);
      }
    });
  }

  startDrag(e) {
    this.isDragging = true;
    document.body.classList.add('is-dragging');
    this.onPointerMove(e);
  }

  onPointerMove(e) {
    if (!this.container) return;
    const rect = this.container.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const ratio = Math.max(0.02, Math.min(0.98, x / rect.width));
    this.setSplit(ratio);
  }

  setSplit(ratio) {
    this.split = Math.max(0.0, Math.min(1.0, ratio));
    const percent = this.split * 100;

    // Update UI elements
    if (this.handle) {
      this.handle.style.left = `${percent}%`;
      this.handle.setAttribute('aria-valuenow', Math.round(percent).toString());
    }
    if (this.dividerLine) {
      this.dividerLine.style.left = `${percent}%`;
    }
    if (this.readout) {
      this.readout.textContent = `T1 ${Math.round(percent)}% / T2 ${100 - Math.round(percent)}%`;
    }

    // Pass to WebGL Shader
    if (this.sceneManager) {
      this.sceneManager.setBeforeAfterSplit(this.split);
    }
  }
}
