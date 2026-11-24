import gsap from 'gsap';

export class Preloader {
  constructor(onComplete) {
    this.container = document.querySelector('.preloader');
    this.counterEl = document.querySelector('.preloader__counter-number');
    this.barEl = document.querySelector('.preloader__bar-fill');
    this.statusEl = document.querySelector('.preloader__status');
    this.onComplete = onComplete;

    this.init();
  }

  init() {
    if (!this.container) {
      if (this.onComplete) this.onComplete();
      return;
    }

    const statuses = [
      'INITIALIZING ORBITAL SENSORS...',
      'CALIBRATING HYPERSPECTRAL ARRAYS...',
      'COMPUTING SIAMESE RESNET WEIGHTS...',
      'GENERATING GRAD-CAM ATTENTION MAPS...',
      'SYSTEM READY'
    ];

    const counter = { val: 0 };
    const tl = gsap.timeline({
      onComplete: () => this.revealHero()
    });

    tl.to(counter, {
      val: 100,
      duration: 1.8,
      ease: 'power2.inOut',
      onUpdate: () => {
        const rounded = Math.floor(counter.val);
        if (this.counterEl) {
          this.counterEl.textContent = rounded.toString().padStart(3, '0');
        }
        if (this.barEl) {
          this.barEl.style.width = `${rounded}%`;
        }

        if (this.statusEl) {
          const statusIdx = Math.min(
            statuses.length - 1,
            Math.floor((rounded / 100) * statuses.length)
          );
          this.statusEl.textContent = statuses[statusIdx];
        }
      }
    });
  }

  revealHero() {
    const tl = gsap.timeline({
      onComplete: () => {
        if (this.container) {
          this.container.style.display = 'none';
        }
        if (this.onComplete) this.onComplete();
      }
    });

    // Smooth curtain reveal using clip-path
    tl.to(this.container, {
      clipPath: 'polygon(0% 0%, 100% 0%, 100% 0%, 0% 0%)',
      duration: 1.0,
      ease: 'power4.inOut'
    });
  }
}
