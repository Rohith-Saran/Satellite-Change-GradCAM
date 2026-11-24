import gsap from 'gsap';

export class BeforeAfterSlider {
  constructor(sceneManager) {
    this.sceneManager = sceneManager;
    this.container = document.querySelector('.compare-slider');
    this.handle = document.querySelector('.compare-slider__handle');
    this.dividerLine = document.querySelector('.compare-slider__line');
    this.readout = document.querySelector('.compare-readout__value');
    this.playBtn = document.querySelector('.slider-play-btn');
    this.resetBtn = document.querySelector('.slider-reset-btn');

    this.isDragging = false;
    this.isPlaying = false;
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
      if (e.target !== this.handle && !this.handle.contains(e.target)) {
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
        this.setSplit(this.split - 0.04);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        this.setSplit(this.split + 0.04);
      }
    });

    // Play auto-animation button
    if (this.playBtn) {
      this.playBtn.addEventListener('click', () => this.playAnimation());
    }

    // Reset button
    if (this.resetBtn) {
      this.resetBtn.addEventListener('click', () => {
        if (this.animTween) this.animTween.kill();
        this.isPlaying = false;
        if (this.playBtn) this.playBtn.innerHTML = '<span>PLAY</span><span aria-hidden="true">&rarr;</span>';
        gsap.to(this, {
          split: 0.5,
          duration: 0.4,
          ease: 'power2.out',
          onUpdate: () => this.setSplit(this.split)
        });
      });
    }
  }

  playAnimation() {
    if (this.isPlaying) return;
    this.isPlaying = true;

    if (this.playBtn) {
      this.playBtn.innerHTML = '<span>SWEEPING...</span>';
    }

    const state = { val: this.split };
    const tl = gsap.timeline({
      onComplete: () => {
        this.isPlaying = false;
        if (this.playBtn) {
          this.playBtn.innerHTML = '<span>PLAY SWEEP</span><span aria-hidden="true">&rarr;</span>';
        }
      }
    });

    tl.to(state, {
      val: 0.15,
      duration: 0.7,
      ease: 'power2.inOut',
      onUpdate: () => this.setSplit(state.val)
    })
    .to(state, {
      val: 0.88,
      duration: 1.2,
      ease: 'power2.inOut',
      onUpdate: () => this.setSplit(state.val)
    })
    .to(state, {
      val: 0.50,
      duration: 0.8,
      ease: 'power2.out',
      onUpdate: () => this.setSplit(state.val)
    });

    this.animTween = tl;
  }

  startDrag(e) {
    if (this.animTween) this.animTween.kill();
    this.isPlaying = false;
    if (this.playBtn) this.playBtn.innerHTML = '<span>PLAY SWEEP</span><span aria-hidden="true">&rarr;</span>';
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
