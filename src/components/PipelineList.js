import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { generatePipelineThumbnails } from '../webgl/textures.js';
import { isMobileDevice } from '../utils/device.js';

export class PipelineList {
  constructor() {
    this.container = document.querySelector('.pipeline-list');
    this.section = document.getElementById('pipeline');
    this.rows = Array.from(document.querySelectorAll('.pipeline-row'));
    this.previewContainer = document.querySelector('.pipeline-preview');
    this.previewImg = document.querySelector('.pipeline-preview__img');

    if (!this.container || !this.rows.length) return;

    this.mouse = { x: -300, y: -300 };
    this.pos = { x: -300, y: -300 };
    this.activeIdx = -1;
    this.isHovering = false;
    this.expandedIdx = 0; // Default first row expanded

    this.init();
  }

  init() {
    this.thumbnails = generatePipelineThumbnails();

    // Ensure floating preview card is hidden initially
    if (this.previewContainer) {
      gsap.set(this.previewContainer, {
        autoAlpha: 0,
        scale: 0.8,
        x: -500,
        y: -500
      });
      this.previewContainer.style.pointerEvents = 'none';
      this.previewContainer.style.visibility = 'hidden';
    }

    // Desktop hover & cursor-following loop
    if (!isMobileDevice()) {
      window.addEventListener('mousemove', (e) => {
        this.mouse.x = e.clientX;
        this.mouse.y = e.clientY;
      }, { passive: true });

      gsap.ticker.add(() => {
        if (!this.isHovering || !this.previewContainer) return;

        // Position preview card offset to the right of cursor and bounded inside viewport
        const cardW = 320;
        const cardH = 200;
        let targetX = this.mouse.x + 35;
        if (targetX + cardW > window.innerWidth - 20) {
          targetX = this.mouse.x - cardW - 25;
        }

        let targetY = this.mouse.y - cardH / 2;
        targetY = Math.max(80, Math.min(window.innerHeight - cardH - 20, targetY));

        this.pos.x += (targetX - this.pos.x) * 0.16;
        this.pos.y += (targetY - this.pos.y) * 0.16;

        gsap.set(this.previewContainer, {
          x: this.pos.x,
          y: this.pos.y
        });
      });
    }

    // Configure accordion rows
    this.rows.forEach((row, idx) => {
      row.setAttribute('tabindex', '0');
      row.setAttribute('role', 'button');
      row.setAttribute('aria-expanded', idx === this.expandedIdx ? 'true' : 'false');

      // Hover preview trigger
      row.addEventListener('mouseenter', () => this.showPreview(idx));
      row.addEventListener('mouseleave', (e) => {
        const related = e.relatedTarget;
        if (!related || !related.closest('.pipeline-row')) {
          this.hidePreview();
        }
      });

      // Click / Keyboard Enter or Space toggles accordion
      row.addEventListener('click', (e) => {
        e.preventDefault();
        this.toggleAccordion(idx);
      });

      row.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          this.toggleAccordion(idx);
        }
      });
    });

    // Container and Section mouseleave listeners
    this.container.addEventListener('mouseleave', () => this.hidePreview());
    if (this.section) {
      this.section.addEventListener('mouseleave', () => this.hidePreview());
    }

    // Scroll listener: hide preview card on scroll
    window.addEventListener('scroll', () => {
      if (this.isHovering) {
        this.hidePreview();
      }
    }, { passive: true });

    // Viewport IntersectionObserver
    if (this.section && 'IntersectionObserver' in window) {
      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) {
            this.hidePreview();
          }
        });
      }, { threshold: 0.05 });

      observer.observe(this.section);
    }
  }

  toggleAccordion(idx) {
    if (this.expandedIdx === idx) {
      this.expandedIdx = -1;
    } else {
      this.expandedIdx = idx;
    }

    this.rows.forEach((row, rIdx) => {
      const isExpanded = rIdx === this.expandedIdx;
      row.setAttribute('aria-expanded', isExpanded ? 'true' : 'false');
      row.classList.toggle('pipeline-row--open', isExpanded);
    });

    // Refresh ScrollTrigger as drawer opens and pushes following rows down
    ScrollTrigger.refresh();
    setTimeout(() => {
      ScrollTrigger.refresh();
    }, 420);
  }

  showPreview(idx) {
    if (isMobileDevice()) return;

    this.isHovering = true;
    this.activeIdx = idx;

    if (!this.previewContainer) return;

    if (this.previewImg && this.thumbnails[idx]) {
      this.previewImg.src = this.thumbnails[idx];
    }

    const cardW = 320;
    const cardH = 200;
    let targetX = this.mouse.x + 35;
    if (targetX + cardW > window.innerWidth - 20) {
      targetX = this.mouse.x - cardW - 25;
    }
    let targetY = Math.max(80, Math.min(window.innerHeight - cardH - 20, this.mouse.y - cardH / 2));

    this.pos.x = targetX;
    this.pos.y = targetY;
    gsap.set(this.previewContainer, {
      x: this.pos.x,
      y: this.pos.y
    });

    gsap.killTweensOf(this.previewContainer);
    gsap.to(this.previewContainer, {
      autoAlpha: 1,
      scale: 1,
      duration: 0.28,
      ease: 'power3.out'
    });
  }

  hidePreview() {
    this.isHovering = false;
    this.activeIdx = -1;

    if (!this.previewContainer) return;

    gsap.killTweensOf(this.previewContainer);
    gsap.to(this.previewContainer, {
      autoAlpha: 0,
      scale: 0.8,
      duration: 0.2,
      ease: 'power2.out'
    });
  }
}
