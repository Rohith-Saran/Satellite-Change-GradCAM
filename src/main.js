import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SceneManager } from './webgl/SceneManager.js';
import { Preloader } from './components/Preloader.js';
import { Cursor } from './components/Cursor.js';
import { Menu } from './components/Menu.js';
import { BeforeAfterSlider } from './components/BeforeAfterSlider.js';
import { ExplainabilityToggle } from './components/ExplainabilityToggle.js';
import { PipelineList } from './components/PipelineList.js';
import { Carousel } from './components/Carousel.js';
import { SoundToggle } from './components/SoundToggle.js';
import { initSmoothScroll } from './utils/smoothScroll.js';
import { prefersReducedMotion } from './utils/device.js';

gsap.registerPlugin(ScrollTrigger);

class App {
  constructor() {
    this.init();
  }

  init() {
    // 1. WebGL 3D Persistent Scene
    const webglContainer = document.getElementById('webgl-container');
    this.sceneManager = new SceneManager(webglContainer);

    // 2. Smooth Scroll (Lenis)
    this.lenis = initSmoothScroll();

    // 3. Contextual Magnetic Cursor
    this.cursor = new Cursor();

    // 4. Menu Overlay
    this.menu = new Menu(this.lenis);

    // 5. Sound Toggle (UI indicator)
    this.soundToggle = new SoundToggle();

    // 6. Before/After Slider & Explainability Mode Switcher
    this.slider = new BeforeAfterSlider(this.sceneManager);
    this.explainToggle = new ExplainabilityToggle(this.sceneManager);

    // 7. Pipeline List Hover Previews
    this.pipeline = new PipelineList();

    // 8. Use Cases Carousel
    this.carousel = new Carousel();

    // 9. Back to Top Smooth Scroll
    this.bindBackToTop();

    // 10. Preloader & ScrollTrigger Choreography
    this.preloader = new Preloader(() => {
      this.onPreloaderComplete();
    });
  }

  onPreloaderComplete() {
    // Initial entrance animation for the hero section
    this.animateHeroEntrance();

    // Setup scroll-driven choreography and word-by-word reveal
    this.setupScrollTriggers();
  }

  animateHeroEntrance() {
    if (prefersReducedMotion()) return;

    const tl = gsap.timeline();

    tl.from('.site-header', {
      y: -40,
      opacity: 0,
      duration: 0.8,
      ease: 'power3.out'
    });

    tl.from('.hero-meta', {
      y: 20,
      opacity: 0,
      duration: 0.7,
      ease: 'power3.out'
    }, '-=0.5');

    tl.from('.hero-title', {
      y: 50,
      opacity: 0,
      duration: 1.0,
      ease: 'power4.out'
    }, '-=0.4');

    tl.from('.hero-bottom', {
      y: 30,
      opacity: 0,
      duration: 0.8,
      ease: 'power3.out'
    }, '-=0.6');
  }

  setupScrollTriggers() {
    // 1. Intro statement: Word-by-word reveal on scroll
    this.setupWordReveal();

    // 2. Section detection for WebGL camera & scene choreography
    const sections = [
      { id: 'hero', name: 'hero' },
      { id: 'intro', name: 'intro' },
      { id: 'stage', name: 'compare' },
      { id: 'pipeline', name: 'pipeline' },
      { id: 'metrics', name: 'metrics' },
      { id: 'use-cases', name: 'use-cases' },
      { id: 'team', name: 'team' },
      { id: 'contact', name: 'contact' }
    ];

    sections.forEach(({ id, name }) => {
      const sectionEl = document.getElementById(id);
      if (!sectionEl) return;

      ScrollTrigger.create({
        trigger: sectionEl,
        start: 'top 60%',
        end: 'bottom 40%',
        onEnter: () => this.sceneManager.updateScroll(0.5, name),
        onEnterBack: () => this.sceneManager.updateScroll(0.5, name)
      });
    });

    // 3. Stage section pinned effect
    const stageEl = document.getElementById('stage');
    if (stageEl && !prefersReducedMotion()) {
      ScrollTrigger.create({
        trigger: stageEl,
        start: 'top top',
        end: '+=800',
        pin: false, // Smooth inline flow for seamless responsive design
        onUpdate: (self) => {
          this.sceneManager.updateScroll(self.progress, 'compare');
        }
      });
    }

    // 4. Subtle reveal for metric cards
    gsap.from('.metric-card', {
      scrollTrigger: {
        trigger: '.metrics-grid',
        start: 'top 80%'
      },
      y: 40,
      opacity: 0,
      duration: 0.8,
      stagger: 0.12,
      ease: 'power3.out'
    });

    // 5. Subtle reveal for team cards
    gsap.from('.team-card', {
      scrollTrigger: {
        trigger: '.team-grid',
        start: 'top 85%'
      },
      y: 30,
      opacity: 0,
      duration: 0.7,
      stagger: 0.1,
      ease: 'power3.out'
    });
  }

  setupWordReveal() {
    const textEl = document.getElementById('reveal-text');
    if (!textEl) return;

    // Split paragraph text into spans wrapping each word
    const words = textEl.textContent.trim().split(/\s+/);
    textEl.innerHTML = words.map(w => `<span class="word">${w}</span>`).join(' ');

    const wordSpans = textEl.querySelectorAll('.word');

    if (prefersReducedMotion()) {
      wordSpans.forEach(w => w.classList.add('is-active'));
      return;
    }

    // Scrub word activation as user scrolls past the paragraph
    ScrollTrigger.create({
      trigger: '#intro',
      start: 'top 75%',
      end: 'bottom 55%',
      scrub: 0.6,
      onUpdate: (self) => {
        const activeCount = Math.floor(self.progress * wordSpans.length);
        wordSpans.forEach((word, idx) => {
          if (idx <= activeCount) {
            word.classList.add('is-active');
          } else {
            word.classList.remove('is-active');
          }
        });
      }
    });
  }

  bindBackToTop() {
    const backToTopBtn = document.querySelector('.back-to-top');
    if (!backToTopBtn) return;

    backToTopBtn.addEventListener('click', (e) => {
      e.preventDefault();
      if (this.lenis) {
        this.lenis.scrollTo(0, { duration: 1.5 });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });
  }
}

// Instantiate application on DOMContentLoaded
window.addEventListener('DOMContentLoaded', () => {
  new App();
});
