import gsap from 'gsap';

export class Menu {
  constructor(lenis) {
    this.lenis = lenis;
    this.menuToggle = document.querySelector('.menu-toggle');
    this.toggleLabel = document.querySelector('.menu-toggle__label');
    this.overlay = document.querySelector('.menu-overlay');
    this.links = Array.from(document.querySelectorAll('.menu-nav__link'));
    this.closeBtn = document.querySelector('.menu-overlay__close');

    this.isOpen = false;
    this.focusableElements = [];
    this.init();
  }

  init() {
    if (!this.menuToggle || !this.overlay) return;

    this.menuToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggle();
    });

    if (this.closeBtn) {
      this.closeBtn.addEventListener('click', () => this.close());
    }

    // Keyboard support: Escape closes menu, Tab traps focus
    window.addEventListener('keydown', (e) => {
      if (this.isOpen) {
        if (e.key === 'Escape') {
          this.close();
        } else if (e.key === 'Tab') {
          this.handleFocusTrap(e);
        }
      }
    });

    // Links navigation
    this.links.forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const targetId = link.getAttribute('href');
        this.close(() => {
          if (this.lenis && targetId && targetId !== '#') {
            const targetEl = document.querySelector(targetId);
            if (targetEl) {
              this.lenis.scrollTo(targetEl, { offset: -70, duration: 1.4 });
            }
          }
        });
      });
    });
  }

  toggle() {
    if (this.isOpen) {
      this.close();
    } else {
      this.open();
    }
  }

  open() {
    if (this.isOpen) return;
    this.isOpen = true;

    this.menuToggle.setAttribute('aria-expanded', 'true');
    if (this.toggleLabel) this.toggleLabel.textContent = 'CLOSE';
    this.overlay.setAttribute('aria-hidden', 'false');
    this.overlay.classList.add('menu-overlay--open');

    // Collect focusable elements inside overlay for focus trap
    this.focusableElements = [this.closeBtn, ...this.links].filter(Boolean);

    // Stop Lenis page scrolling while menu is active
    if (this.lenis) this.lenis.stop();

    const tl = gsap.timeline();

    // Fullscreen circle clip-path transition
    tl.fromTo(
      this.overlay,
      { clipPath: 'circle(0% at 94% 4%)' },
      {
        clipPath: 'circle(150% at 94% 4%)',
        duration: 0.7,
        ease: 'power3.inOut'
      }
    );

    // Staggered link reveal with large index numbers
    tl.fromTo(
      this.links,
      { y: 55, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: 0.5,
        stagger: 0.07,
        ease: 'power3.out'
      },
      '-=0.3'
    );

    // Focus close button initially
    if (this.closeBtn) {
      setTimeout(() => this.closeBtn.focus(), 100);
    }
  }

  close(onComplete) {
    if (!this.isOpen) return;
    this.isOpen = false;

    this.menuToggle.setAttribute('aria-expanded', 'false');
    if (this.toggleLabel) this.toggleLabel.textContent = 'MENU';
    this.overlay.setAttribute('aria-hidden', 'true');

    // Resume smooth scroll
    if (this.lenis) this.lenis.start();

    const tl = gsap.timeline({
      onComplete: () => {
        this.overlay.classList.remove('menu-overlay--open');
        // Return focus to menu toggle button
        if (this.menuToggle) this.menuToggle.focus();
        if (onComplete) onComplete();
      }
    });

    tl.to(this.links, {
      y: -30,
      opacity: 0,
      duration: 0.3,
      stagger: 0.04,
      ease: 'power2.in'
    });

    tl.to(
      this.overlay,
      {
        clipPath: 'circle(0% at 94% 4%)',
        duration: 0.55,
        ease: 'power3.inOut'
      },
      '-=0.15'
    );
  }

  handleFocusTrap(e) {
    if (!this.focusableElements.length) return;

    const firstEl = this.focusableElements[0];
    const lastEl = this.focusableElements[this.focusableElements.length - 1];

    if (e.shiftKey) {
      if (document.activeElement === firstEl) {
        e.preventDefault();
        lastEl.focus();
      }
    } else {
      if (document.activeElement === lastEl) {
        e.preventDefault();
        firstEl.focus();
      }
    }
  }
}
