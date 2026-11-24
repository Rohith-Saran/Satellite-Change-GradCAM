import gsap from 'gsap';
import { generateUseCaseImages } from '../webgl/textures.js';

export class Carousel {
  constructor() {
    this.container = document.querySelector('.carousel-wrapper');
    this.track = document.querySelector('.carousel-track');
    this.cards = document.querySelectorAll('.carousel-card');
    this.prevBtn = document.querySelector('.carousel-nav__btn--prev');
    this.nextBtn = document.querySelector('.carousel-nav__btn--next');

    if (!this.track || !this.cards.length) return;

    this.isDragging = false;
    this.startX = 0;
    this.currentTranslate = 0;
    this.prevTranslate = 0;
    this.currentIndex = 0;

    this.init();
  }

  init() {
    // Populate procedural images
    const images = generateUseCaseImages();
    this.cards.forEach((card, idx) => {
      const imgEl = card.querySelector('.carousel-card__img');
      if (imgEl && images[idx]) {
        imgEl.src = images[idx];
        imgEl.alt = card.querySelector('.carousel-card__title')?.textContent || `Use case 0${idx + 1}`;
      }
    });

    // Touch events
    this.track.addEventListener('touchstart', (e) => this.touchStart(e), { passive: true });
    this.track.addEventListener('touchmove', (e) => this.touchMove(e), { passive: true });
    this.track.addEventListener('touchend', () => this.touchEnd());

    // Mouse drag events
    this.track.addEventListener('mousedown', (e) => this.dragStart(e));
    window.addEventListener('mousemove', (e) => this.dragMove(e));
    window.addEventListener('mouseup', () => this.dragEnd());

    // Navigation buttons
    if (this.prevBtn) {
      this.prevBtn.addEventListener('click', () => this.slidePrev());
    }
    if (this.nextBtn) {
      this.nextBtn.addEventListener('click', () => this.slideNext());
    }
  }

  dragStart(e) {
    this.isDragging = true;
    this.startX = e.clientX;
    this.track.classList.add('is-dragging');
  }

  dragMove(e) {
    if (!this.isDragging) return;
    const diff = e.clientX - this.startX;
    this.currentTranslate = this.prevTranslate + diff;
    this.applyTransform();
  }

  dragEnd() {
    if (!this.isDragging) return;
    this.isDragging = false;
    this.track.classList.remove('is-dragging');
    this.snapToNearest();
  }

  touchStart(e) {
    this.isDragging = true;
    this.startX = e.touches[0].clientX;
  }

  touchMove(e) {
    if (!this.isDragging) return;
    const diff = e.touches[0].clientX - this.startX;
    this.currentTranslate = this.prevTranslate + diff;
    this.applyTransform();
  }

  touchEnd() {
    this.isDragging = false;
    this.snapToNearest();
  }

  snapToNearest() {
    const cardWidth = this.cards[0].offsetWidth + 24; // width + gap
    const index = Math.round(-this.currentTranslate / cardWidth);
    this.goToIndex(index);
  }

  goToIndex(index) {
    this.currentIndex = Math.max(0, Math.min(this.cards.length - 1, index));
    const cardWidth = this.cards[0].offsetWidth + 24;
    const target = -this.currentIndex * cardWidth;

    gsap.to(this, {
      currentTranslate: target,
      duration: 0.55,
      ease: 'power3.out',
      onUpdate: () => this.applyTransform(),
      onComplete: () => {
        this.prevTranslate = target;
      }
    });
  }

  slidePrev() {
    this.goToIndex(this.currentIndex - 1);
  }

  slideNext() {
    this.goToIndex(this.currentIndex + 1);
  }

  applyTransform() {
    if (this.track) {
      this.track.style.transform = `translateX(${this.currentTranslate}px)`;
    }
  }
}
