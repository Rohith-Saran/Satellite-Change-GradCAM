import gsap from 'gsap';

export class Menu {
  constructor(lenis) {
    this.lenis = lenis;
    this.menuToggle = document.querySelector('.menu-toggle');
    this.overlay = document.querySelector('.menu-overlay');
    this.links = document.querySelectorAll('.menu-nav__link');
    this.closeBtn = document.querySelector('.menu-overlay__close');

    this.isOpen = false;
    this.init();
  }

  init() {
    if (!this.menuToggle || !this.overlay) return;

    this.menuToggle.addEventListener('click', () => this.toggle());

    if (this.closeBtn) {
      this.closeBtn.addEventListener('click', () => this.close());
    }

    // Keyboard support: Escape closes menu
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.isOpen) {
        this.close();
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
              this.lenis.scrollTo(targetEl, { offset: 0, duration: 1.5 });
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
    this.overlay.setAttribute('aria-hidden', 'false');
    this.overlay.classList.add('menu-overlay--open');

    // Pause Lenis scroll while menu is open
    if (this.lenis) this.lenis.stop();

    const tl = gsap.timeline();

    // Clip-path reveal transition
    tl.fromTo(
      this.overlay,
      { clipPath: 'circle(0% at 95% 5%)' },
      {
        clipPath: 'circle(150% at 95% 5%)',
        duration: 0.75,
        ease: 'power3.inOut'
      }
    );

    // Stagger in links
    tl.fromTo(
      this.links,
      { y: 60, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: 0.55,
        stagger: 0.08,
        ease: 'power3.out'
      },
      '-=0.3'
    );
  }

  close(onComplete) {
    if (!this.isOpen) return;
    this.isOpen = false;

    this.menuToggle.setAttribute('aria-expanded', 'false');
    this.overlay.setAttribute('aria-hidden', 'true');

    if (this.lenis) this.lenis.start();

    const tl = gsap.timeline({
      onComplete: () => {
        this.overlay.classList.remove('menu-overlay--open');
        if (onComplete) onComplete();
      }
    });

    tl.to(this.links, {
      y: -30,
      opacity: 0,
      duration: 0.35,
      stagger: 0.04,
      ease: 'power2.in'
    });

    tl.to(
      this.overlay,
      {
        clipPath: 'circle(0% at 95% 5%)',
        duration: 0.6,
        ease: 'power3.inOut'
      },
      '-=0.15'
    );
  }
}
