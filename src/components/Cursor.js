import gsap from 'gsap';
import { isMobileDevice, prefersReducedMotion } from '../utils/device.js';

export class Cursor {
  constructor() {
    this.dot = document.querySelector('.cursor-dot');
    this.ring = document.querySelector('.cursor-ring');
    this.label = document.querySelector('.cursor-label');

    if (!this.dot || !this.ring || isMobileDevice() || prefersReducedMotion()) {
      if (this.dot) this.dot.style.display = 'none';
      if (this.ring) this.ring.style.display = 'none';
      return;
    }

    this.mouse = { x: -100, y: -100 };
    this.ringPos = { x: -100, y: -100 };
    this.isHovered = false;

    this.init();
  }

  init() {
    window.addEventListener('mousemove', (e) => {
      this.mouse.x = e.clientX;
      this.mouse.y = e.clientY;

      // Direct movement for the crisp dot
      gsap.set(this.dot, {
        x: this.mouse.x,
        y: this.mouse.y
      });
    }, { passive: true });

    // Smooth lerp loop for the outer ring using GSAP ticker
    gsap.ticker.add(() => {
      this.ringPos.x += (this.mouse.x - this.ringPos.x) * 0.16;
      this.ringPos.y += (this.mouse.y - this.ringPos.y) * 0.16;

      gsap.set(this.ring, {
        x: this.ringPos.x,
        y: this.ringPos.y
      });
    });

    this.bindHoverTargets();
    this.bindMagneticElements();
  }

  bindHoverTargets() {
    // Links and buttons
    const interactiveEls = document.querySelectorAll('a, button, [role="button"], input, .pill-btn, .step-item');
    interactiveEls.forEach((el) => {
      el.addEventListener('mouseenter', () => {
        this.setHoverState(true);
      });
      el.addEventListener('mouseleave', () => {
        this.setHoverState(false);
      });
    });

    // Elements with contextual cursor text (e.g. data-cursor="DRAG" or data-cursor="VIEW")
    const contextualEls = document.querySelectorAll('[data-cursor]');
    contextualEls.forEach((el) => {
      const text = el.getAttribute('data-cursor');
      el.addEventListener('mouseenter', () => {
        this.setContextualText(text);
      });
      el.addEventListener('mouseleave', () => {
        this.setContextualText('');
      });
    });
  }

  setHoverState(isHovered) {
    this.isHovered = isHovered;
    if (isHovered) {
      this.ring.classList.add('cursor-ring--hover');
      this.dot.classList.add('cursor-dot--hover');
    } else {
      this.ring.classList.remove('cursor-ring--hover');
      this.dot.classList.remove('cursor-dot--hover');
    }
  }

  setContextualText(text) {
    if (!this.label) return;

    if (text) {
      this.label.textContent = text;
      this.ring.classList.add('cursor-ring--labeled');
    } else {
      this.label.textContent = '';
      this.ring.classList.remove('cursor-ring--labeled');
    }
  }

  bindMagneticElements() {
    const magnetics = document.querySelectorAll('[data-magnetic]');
    magnetics.forEach((el) => {
      el.addEventListener('mousemove', (e) => {
        const rect = el.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        const dx = (e.clientX - centerX) * 0.28;
        const dy = (e.clientY - centerY) * 0.28;

        gsap.to(el, {
          x: dx,
          y: dy,
          duration: 0.3,
          ease: 'power2.out'
        });
      });

      el.addEventListener('mouseleave', () => {
        gsap.to(el, {
          x: 0,
          y: 0,
          duration: 0.5,
          ease: 'elastic.out(1, 0.4)'
        });
      });
    });
  }
}
