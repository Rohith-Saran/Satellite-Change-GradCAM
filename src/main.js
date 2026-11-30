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
import { getHealth, getMetrics } from './api.js';

gsap.registerPlugin(ScrollTrigger);

class App {
  constructor() {
    this.init();
  }

  init() {
    // 1. WebGL 3D Persistent Scene & Canvas
    const webglContainer = document.getElementById('webgl-container');
    this.sceneManager = new SceneManager(webglContainer);

    // 2. Smooth Scroll (Lenis)
    this.lenis = initSmoothScroll();

    // 3. Contextual Magnetic Cursor
    this.cursor = new Cursor();

    // 4. Fullscreen Menu Overlay with focus trap & scroll locking
    this.menu = new Menu(this.lenis);

    // 5. Sound Toggle (Web Audio ambient pad)
    this.soundToggle = new SoundToggle();

    // 6. Before/After Slider & Explainability Mode Tabs
    this.slider = new BeforeAfterSlider(this.sceneManager);
    this.explainToggle = new ExplainabilityToggle(this.sceneManager);

    // 7. Pipeline Accordion & Isolated Cursor Preview
    this.pipeline = new PipelineList();

    // 8. Use Cases Carousel & Modal
    this.carousel = new Carousel(this.lenis);

    // 9. Interactive Navigation Links & Button Bindings
    this.bindNavigationActions();

    // 10. Email Inquiry Toast
    this.bindInquiryToast();

    // 11. Backend API Status Check & Performance Metrics
    this.initApiHealthCheck();
    this.initMetricsSection();

    // 12. Preloader & Master Storytelling Scroll Choreography
    this.preloader = new Preloader(() => {
      this.onPreloaderComplete();
    });

    // 13. Refresh ScrollTrigger after fonts and resources load
    this.setupLoadRefresh();
  }

  onPreloaderComplete() {
    this.animateHeroEntrance();
    this.setupMasterScrollStorytelling();
    this.setupHeadingReveals();

    setTimeout(() => {
      ScrollTrigger.refresh();
    }, 150);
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
      y: 45,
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

  /**
   * Master GSAP timeline tied to ScrollTrigger scrub:
   * Drives persistent canvas camera and uTerrainOpacity per section smoothly:
   * - Hero: 1.0
   * - Intro: 0.25 (pushed down)
   * - Stage: 0.0 (completely hidden for clean satellite view)
   * - Pipeline, metrics, use cases, team: 0.15 (lower contrast, smaller points)
   * - Footer: 0.0 (hidden)
   */
  setupMasterScrollStorytelling() {
    // 1. Master Canvas State Scrub
    ScrollTrigger.create({
      trigger: document.body,
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.6,
      onUpdate: (self) => {
        if (this.sceneManager) {
          this.sceneManager.setScrollState(self.progress);
        }
      }
    });

    // 2. Smooth Section-Based Terrain Opacity Controller
    const terrainCtrl = { opacity: 1.0 };
    const setOpacity = (target) => {
      gsap.to(terrainCtrl, {
        opacity: target,
        duration: 0.45,
        ease: 'power2.out',
        onUpdate: () => {
          if (this.sceneManager) {
            this.sceneManager.setTerrainOpacity(terrainCtrl.opacity);
          }
        }
      });
    };

    // Ensure dots remain consistently visible across the complete website
    ScrollTrigger.create({
      trigger: '#hero',
      start: 'top top',
      end: 'bottom 40%',
      onEnter: () => setOpacity(1.0),
      onEnterBack: () => setOpacity(1.0)
    });

    ['#intro', '#stage', '#pipeline', '#metrics', '#use-cases', '#team', '#contact'].forEach((id) => {
      ScrollTrigger.create({
        trigger: id,
        start: 'top 85%',
        end: 'bottom 15%',
        onEnter: () => setOpacity(0.88),
        onEnterBack: () => setOpacity(0.88)
      });
    });

    // 3. Word-by-word reveal in intro paragraph
    this.setupWordReveal();

    // 4. Feature cards entrance animation (stagger 0.12s, once) & radial glow follower
    if (!prefersReducedMotion()) {
      gsap.from('.feature-card', {
        scrollTrigger: {
          trigger: '.intro-footnote',
          start: 'top 85%',
          once: true
        },
        y: 30,
        opacity: 0,
        duration: 0.7,
        stagger: 0.12,
        ease: 'power3.out'
      });
    }

    const featureCards = document.querySelectorAll('.feature-card');
    featureCards.forEach((card) => {
      card.addEventListener('mousemove', (e) => {
        const rect = card.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        card.style.setProperty('--mouse-x', `${x}px`);
        card.style.setProperty('--mouse-y', `${y}px`);
      });
    });

    // 5. Analytics stage: unpinned to ensure immediate, fluid scrolling up and down without any dead-zone freeze
    // ScrollTrigger.refresh() keeps all trigger offsets in sync
    ScrollTrigger.refresh();

    // 6. Stagger reveal for metric cards
    gsap.from('.metric-card', {
      scrollTrigger: {
        trigger: '.metrics-grid',
        start: 'top 85%'
      },
      y: 35,
      opacity: 0,
      duration: 0.7,
      stagger: 0.1,
      ease: 'power3.out'
    });

    // 6. Stagger reveal for team cards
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

  /**
   * Subtle line mask reveal on every H2
   */
  setupHeadingReveals() {
    if (prefersReducedMotion()) return;

    const headings = document.querySelectorAll('h2.title-large');
    headings.forEach((h2) => {
      gsap.from(h2, {
        scrollTrigger: {
          trigger: h2,
          start: 'top 88%'
        },
        y: 35,
        opacity: 0,
        duration: 0.75,
        ease: 'power3.out'
      });
    });
  }

  setupWordReveal() {
    const textEl = document.getElementById('reveal-text');
    if (!textEl) return;

    const words = textEl.textContent.trim().split(/\s+/);
    textEl.innerHTML = words.map(w => `<span class="word">${w}</span>`).join(' ');

    const wordSpans = textEl.querySelectorAll('.word');

    if (prefersReducedMotion()) {
      wordSpans.forEach(w => w.classList.add('is-active'));
      return;
    }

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

  bindNavigationActions() {
    // 1. Logo scrolls to top
    const logoLink = document.querySelector('.site-logo');
    if (logoLink) {
      logoLink.addEventListener('click', (e) => {
        e.preventDefault();
        this.scrollToTarget(0);
      });
    }

    // 2. Hero "LAUNCH INTERACTIVE DEMO" -> #stage
    const launchBtn = document.querySelector('.hero-launch-btn');
    if (launchBtn) {
      launchBtn.addEventListener('click', (e) => {
        e.preventDefault();
        this.scrollToTarget('#stage', -70);
      });
    }

    // 3. Hero "EXPLORE PIPELINE" -> #pipeline
    const exploreBtn = document.querySelector('.hero-pipeline-btn');
    if (exploreBtn) {
      exploreBtn.addEventListener('click', (e) => {
        e.preventDefault();
        this.scrollToTarget('#pipeline', -70);
      });
    }

    // 4. "Scroll to explore" cue -> #intro
    const scrollCue = document.querySelector('.scroll-cue');
    if (scrollCue) {
      scrollCue.addEventListener('click', (e) => {
        e.preventDefault();
        this.scrollToTarget('#intro', -70);
      });
    }

    // 5. Back to top button
    const backToTopBtn = document.querySelector('.back-to-top');
    if (backToTopBtn) {
      backToTopBtn.addEventListener('click', (e) => {
        e.preventDefault();
        this.scrollToTarget(0, 0);
      });
    }
  }

  scrollToTarget(target, offset = 0) {
    if (this.lenis) {
      this.lenis.scrollTo(target, { offset, duration: 1.3 });
    } else {
      if (typeof target === 'number') {
        window.scrollTo({ top: target, behavior: 'smooth' });
      } else {
        const el = document.querySelector(target);
        if (el) {
          const y = el.getBoundingClientRect().top + window.pageYOffset + offset;
          window.scrollTo({ top: y, behavior: 'smooth' });
        }
      }
    }
  }

  bindInquiryToast() {
    const inquiryBtn = document.querySelector('.inquiry-btn');
    const toast = document.getElementById('toast-notification');

    if (!inquiryBtn || !toast) return;

    inquiryBtn.addEventListener('click', () => {
      toast.classList.add('toast--active');
      setTimeout(() => {
        toast.classList.remove('toast--active');
      }, 3200);
    });
  }

  /**
   * Check backend API status on startup and update header chip
   */
  async initApiHealthCheck() {
    const chip = document.getElementById('api-status-chip');
    if (!chip) return;
    const label = chip.querySelector('.api-status-label');

    try {
      const data = await getHealth();
      chip.classList.remove('api-status-chip--waking', 'api-status-chip--error');
      chip.classList.add('api-status-chip--online');
      const modeText = data.mode === 'model' ? 'model mode' : 'baseline mode';
      if (label) label.textContent = `API online (${modeText})`;
      chip.setAttribute('title', `Status: ${data.status || 'ok'} | Device: ${data.device || 'cpu'} | Version: ${data.version || '1.0.0'}`);
    } catch (err) {
      chip.classList.remove('api-status-chip--waking', 'api-status-chip--online');
      chip.classList.add('api-status-chip--error');
      if (label) label.textContent = 'API offline';
      chip.setAttribute('title', err.message || 'Could not connect to backend API');
    }
  }

  /**
   * Load model benchmarks from /api/metrics; displays '--' if not yet evaluated
   */
  async initMetricsSection() {
    const precEl = document.getElementById('metric-precision');
    const recallEl = document.getElementById('metric-recall');
    const f1El = document.getElementById('metric-f1');
    const iouEl = document.getElementById('metric-iou');
    const noteEl = document.getElementById('metrics-dataset-note');

    const subPrecEl = document.getElementById('metric-sub-precision');
    const subRecallEl = document.getElementById('metric-sub-recall');
    const subF1El = document.getElementById('metric-sub-f1');
    const subIouEl = document.getElementById('metric-sub-iou');

    try {
      const data = await getMetrics();
      const hasEvaluated = typeof data.precision === 'number' && typeof data.recall === 'number';

      if (hasEvaluated) {
        if (precEl) precEl.textContent = (data.precision * 100).toFixed(1) + '%';
        if (recallEl) recallEl.textContent = (data.recall * 100).toFixed(1) + '%';
        if (f1El) f1El.textContent = (data.f1 * 100).toFixed(1) + '%';
        if (iouEl) iouEl.textContent = (data.iou * 100).toFixed(1) + '%';

        const splitText = data.split ? `TEST SPLIT (${data.split.toUpperCase()})` : 'EVALUATED TEST SPLIT';
        if (subPrecEl) subPrecEl.textContent = splitText;
        if (subRecallEl) subRecallEl.textContent = splitText;
        if (subF1El) subF1El.textContent = splitText;
        if (subIouEl) subIouEl.textContent = splitText;

        if (noteEl) {
          noteEl.textContent = data.note || `VALIDATED DATASET: ${data.dataset || 'LEVIR-CD'} | SAMPLES: ${data.num_test_images || 'N/A'}`;
        }
      } else {
        if (precEl) precEl.textContent = '--';
        if (recallEl) recallEl.textContent = '--';
        if (f1El) f1El.textContent = '--';
        if (iouEl) iouEl.textContent = '--';

        if (subPrecEl) subPrecEl.textContent = 'NO EVALUATION RUN YET';
        if (subRecallEl) subRecallEl.textContent = 'NO EVALUATION RUN YET';
        if (subF1El) subF1El.textContent = 'NO EVALUATION RUN YET';
        if (subIouEl) subIouEl.textContent = 'NO EVALUATION RUN YET';

        if (noteEl) {
          noteEl.textContent = data.note || 'NOTICE: NO EVALUATION RUN YET. RUN scripts/evaluate.py TO POPULATE RESULTS.';
        }
      }
    } catch {
      if (precEl) precEl.textContent = '--';
      if (recallEl) recallEl.textContent = '--';
      if (f1El) f1El.textContent = '--';
      if (iouEl) iouEl.textContent = '--';

      if (noteEl) {
        noteEl.textContent = 'NOTICE: CONNECTING TO BACKEND METRICS BENCHMARK...';
      }
    }
  }

  setupLoadRefresh() {
    const refresh = () => {
      ScrollTrigger.refresh();
    };

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(refresh);
    }

    window.addEventListener('load', refresh);
    window.addEventListener('resize', () => {
      clearTimeout(this._resizeTimer);
      this._resizeTimer = setTimeout(refresh, 150);
    });
  }
}

// Instantiate application on DOMContentLoaded
window.addEventListener('DOMContentLoaded', () => {
  new App();
});
