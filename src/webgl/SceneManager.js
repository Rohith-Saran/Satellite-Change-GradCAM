import * as THREE from 'three';
import { TerrainScene } from './TerrainScene.js';
import { ChangeScene } from './ChangeScene.js';
import { isWebGLAvailable, getSafePixelRatio, prefersReducedMotion, FPSMonitor } from '../utils/device.js';

export class SceneManager {
  constructor(canvasContainer) {
    this.container = canvasContainer;
    this.isSupported = isWebGLAvailable();

    if (!this.isSupported) {
      this.initFallback();
      return;
    }

    this.clock = new THREE.Clock();
    this.isRunning = false;
    this.mouse = new THREE.Vector2(0, 0);
    this.targetMouse = new THREE.Vector2(0, 0);

    // Dynamic quality scaler
    this.fpsMonitor = new FPSMonitor(() => {
      this.degradeQuality();
    });

    this.init();
  }

  init() {
    // 1. Scene for Background 3D Terrain
    this.scene = new THREE.Scene();

    // 2. Camera for Hero 3D Terrain
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    this.camera.position.set(0, 0, 3.7);
    this.targetCameraPos = new THREE.Vector3(0, 0, 3.7);

    // 3. Renderer with high performance & capped pixel ratio
    this.renderer = new THREE.WebGLRenderer({
      powerPreference: 'high-performance',
      antialias: true,
      alpha: true,
      stencil: false,
      depth: true
    });

    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(getSafePixelRatio());
    this.renderer.setClearColor(0x000000, 0.0);

    this.domElement = this.renderer.domElement;
    this.domElement.id = 'webgl-canvas';
    this.domElement.setAttribute('aria-hidden', 'true');
    this.container.appendChild(this.domElement);

    // 4. Hero 3D Terrain Sub-scene
    this.terrain = new TerrainScene();
    this.scene.add(this.terrain.group);

    // 5. Change Scene with dedicated canvas in .compare-viewport
    this.changeScene = new ChangeScene();

    // 6. Event Listeners
    this.bindEvents();

    // 7. Start Loop
    this.start();
  }

  degradeQuality() {
    if (this.renderer) {
      this.renderer.setPixelRatio(1.0);
    }
    if (this.terrain) {
      this.terrain.setQuality(true);
    }
  }

  initFallback() {
    const fallback = document.createElement('div');
    fallback.id = 'webgl-fallback';
    fallback.className = 'webgl-fallback';
    this.container.appendChild(fallback);
  }

  bindEvents() {
    this.onWindowResize = this.onWindowResize.bind(this);
    this.onMouseMove = this.onMouseMove.bind(this);
    this.onVisibilityChange = this.onVisibilityChange.bind(this);

    window.addEventListener('resize', this.onWindowResize, { passive: true });
    window.addEventListener('mousemove', this.onMouseMove, { passive: true });
    document.addEventListener('visibilitychange', this.onVisibilityChange);
  }

  onMouseMove(e) {
    const nx = (e.clientX / window.innerWidth) * 2 - 1;
    const ny = -(e.clientY / window.innerHeight) * 2 + 1;

    this.targetMouse.set(nx, ny);
    if (this.terrain) {
      this.terrain.setMouse(nx, ny);
    }
  }

  onVisibilityChange() {
    if (document.hidden) {
      this.stop();
    } else {
      this.start();
    }
  }

  onWindowResize() {
    if (!this.renderer || !this.camera) return;

    const width = window.innerWidth;
    const height = window.innerHeight;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(this.fpsMonitor?.hasDegraded ? 1.0 : getSafePixelRatio());

    if (this.terrain) {
      this.terrain.onResize();
    }
    if (this.changeScene) {
      this.changeScene.onResize();
    }
  }

  /**
   * Controlled by master scroll timeline:
   * - Hero: full strength (1.0)
   * - Intro: fade to ~25% (0.25) and push down
   * - Analytics (stage): hide completely (0.0) so satellite image is clean
   * - Pipeline, metrics, use cases, team: ~15% (0.15), lower contrast, smaller points
   * - Footer: hidden (0.0)
   */
  setTerrainOpacity(val) {
    if (this.terrain) {
      this.terrain.setTerrainOpacity(val);
    }
  }

  setScrollState(progress) {
    if (!this.camera || prefersReducedMotion()) return;

    if (this.terrain) {
      this.terrain.setScrollProgress(progress);
    }

    // Camera dolly and positions
    if (progress < 0.25) {
      const p = progress / 0.25;
      this.targetCameraPos.set(0, -p * 0.2, 3.7 - p * 0.4);
    } else if (progress < 0.55) {
      this.targetCameraPos.set(0, -0.25, 4.4);
    } else if (progress < 0.85) {
      this.targetCameraPos.set(0.2, -0.35, 4.8);
    } else {
      this.targetCameraPos.set(0, -0.5, 5.2);
    }
  }

  setBeforeAfterSplit(splitVal) {
    if (this.changeScene) {
      this.changeScene.setSplit(splitVal);
    }
  }

  setChangeMode(mode) {
    if (this.changeScene) {
      this.changeScene.setMode(mode);
    }
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.clock.start();
    this.tick();
  }

  stop() {
    this.isRunning = false;
    this.clock.stop();
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  tick() {
    if (!this.isRunning) return;

    if (this.fpsMonitor) {
      this.fpsMonitor.tick();
    }

    const delta = Math.min(this.clock.getDelta(), 0.1);
    const elapsedTime = this.clock.getElapsedTime();

    // Smooth camera inertia (lerp 0.06)
    this.camera.position.lerp(this.targetCameraPos, 0.06);

    // Mouse-driven camera parallax with soft inertia
    if (!prefersReducedMotion()) {
      this.mouse.lerp(this.targetMouse, 0.06);
      this.camera.position.x += this.mouse.x * 0.06;
      this.camera.position.y += this.mouse.y * 0.04;
      this.camera.lookAt(0, 0, 0);
    }

    // 1. Render 3D Background Terrain
    if (this.terrain) {
      this.terrain.update(elapsedTime, delta);
      this.renderer.render(this.scene, this.camera);
    }

    // 2. Render Analytics Satellite Viewport
    if (this.changeScene) {
      this.changeScene.update(elapsedTime);
    }

    this.rafId = requestAnimationFrame(() => this.tick());
  }

  dispose() {
    this.stop();
    window.removeEventListener('resize', this.onWindowResize);
    window.removeEventListener('mousemove', this.onMouseMove);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);

    if (this.terrain) this.terrain.dispose();
    if (this.changeScene) this.changeScene.dispose();
    if (this.renderer) {
      this.renderer.dispose();
      if (this.domElement && this.domElement.parentNode) {
        this.domElement.parentNode.removeChild(this.domElement);
      }
    }
  }
}
