import gsap from 'gsap';
import { generatePipelineThumbnails } from '../webgl/textures.js';
import { isMobileDevice } from '../utils/device.js';

export class PipelineList {
  constructor() {
    this.container = document.querySelector('.pipeline-list');
    this.rows = document.querySelectorAll('.pipeline-row');
    this.previewContainer = document.querySelector('.pipeline-preview');
    this.previewImg = document.querySelector('.pipeline-preview__img');

    if (!this.container || !this.rows.length) return;

    this.mouse = { x: -100, y: -100 };
    this.pos = { x: -100, y: -100 };
    this.activeIdx = -1;

    this.init();
  }

  init() {
    // Generate procedural thumbnails
    this.thumbnails = generatePipelineThumbnails();

    if (isMobileDevice()) {
      // Mobile: embed preview directly in rows or simplify
      this.rows.forEach((row, idx) => {
        const thumbUrl = this.thumbnails[idx];
        const mobileImg = document.createElement('img');
        mobileImg.src = thumbUrl;
        mobileImg.alt = `Pipeline step 0${idx + 1} preview`;
        mobileImg.className = 'pipeline-mobile-thumb';
        mobileImg.loading = 'lazy';
        row.appendChild(mobileImg);
      });
      return;
    }

    // Desktop hover floating preview
    window.addEventListener('mousemove', (e) => {
      this.mouse.x = e.clientX;
      this.mouse.y = e.clientY;
    }, { passive: true });

    gsap.ticker.add(() => {
      if (this.activeIdx === -1 || !this.previewContainer) return;
      this.pos.x += (this.mouse.x - this.pos.x) * 0.14;
      this.pos.y += (this.mouse.y - this.pos.y) * 0.14;

      gsap.set(this.previewContainer, {
        x: this.pos.x + 25,
        y: this.pos.y - 120
      });
    });

    this.rows.forEach((row, idx) => {
      row.addEventListener('mouseenter', () => {
        this.activeIdx = idx;
        if (this.previewImg && this.thumbnails[idx]) {
          this.previewImg.src = this.thumbnails[idx];
        }
        if (this.previewContainer) {
          gsap.to(this.previewContainer, {
            opacity: 1,
            scale: 1,
            duration: 0.35,
            ease: 'power3.out'
          });
        }
      });

      row.addEventListener('mouseleave', () => {
        this.activeIdx = -1;
        if (this.previewContainer) {
          gsap.to(this.previewContainer, {
            opacity: 0,
            scale: 0.85,
            duration: 0.25,
            ease: 'power2.in'
          });
        }
      });
    });
  }
}
