import * as THREE from 'three';
import { TerrainScene } from './TerrainScene.js';
import { ChangeScene } from './ChangeScene.js';
import { isWebGLAvailable, getSafePixelRatio, prefersReducedMotion } from '../utils/device.js';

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

    this.init();
  }

  init() {
    // 1. Scene
    this.scene = new THREE.Scene();

    // 2. Camera
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    this.camera.position.set(0, 0, 4.5);
    this.targetCameraPos = new THREE.Vector3(0, 0, 4.5);

    // 3. Renderer with powerPreference and capped pixel ratio
    this.renderer = new THREE.WebGLRenderer({
      powerPreference: 'high-performance',
      antialias: true,
      alpha: true,
      stencil: false,
      depth: true
    });

    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(getSafePixelRatio());
    this.renderer.setClearColor(0x000000, 0.0); // Transparent to show editorial #f2f1ee background

    this.domElement = this.renderer.domElement;
    this.domElement.id = 'webgl-canvas';
    this.domElement.setAttribute('aria-hidden', 'true');
    this.container.appendChild(this.domElement);

    // 4. Sub-scenes
    this.terrain = new TerrainScene();
    this.scene.add(this.terrain.group);

    this.changeScene = new ChangeScene();
    this.scene.add(this.changeScene.group);

    // 5. Event Listeners
    this.bindEvents();

    // 6. Start Loop
    this.start();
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
    // Normalized Device Coordinates (-1 to 1)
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
    this.renderer.setPixelRatio(getSafePixelRatio());

    if (this.terrain) {
      this.terrain.onResize();
    }
  }

  /**
   * Scroll-driven camera and scene coordination
   */
  updateScroll(progress, activeSection = 'hero') {
    if (!this.camera) return;

    if (this.terrain) {
      this.terrain.setScrollProgress(progress);
    }

    // Dynamic camera and scene choreography based on scroll progress
    if (activeSection === 'hero') {
      this.targetCameraPos.set(0, 0, 4.5);
      if (this.changeScene) this.changeScene.reveal(0);
    } else if (activeSection === 'intro') {
      this.targetCameraPos.set(0, -0.4, 4.8);
      if (this.changeScene) this.changeScene.reveal(0);
    } else if (activeSection === 'compare' || activeSection === 'explain') {
      // Bring ChangeScene satellite plane into prime view
      this.targetCameraPos.set(0, 0, 3.8);
      if (this.changeScene) this.changeScene.reveal(1.0);
    } else if (activeSection === 'pipeline') {
      this.targetCameraPos.set(0.6, -0.2, 5.2);
      if (this.changeScene) this.changeScene.reveal(0);
    } else {
      // General ambient particle overview
      this.targetCameraPos.set(0, -0.5, 5.5);
      if (this.changeScene) this.changeScene.reveal(0);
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

    const delta = Math.min(this.clock.getDelta(), 0.1);
    const elapsedTime = this.clock.getElapsedTime();

    // Smooth camera lerp
    this.camera.position.lerp(this.targetCameraPos, 0.05);

    // Subtle parallax tilt from mouse
    if (!prefersReducedMotion()) {
      this.mouse.lerp(this.targetMouse, 0.05);
      this.camera.position.x += this.mouse.x * 0.05;
      this.camera.position.y += this.mouse.y * 0.03;
      this.camera.lookAt(0, 0, 0);
    }

    // Update scenes
    if (this.terrain) {
      this.terrain.update(elapsedTime, delta);
    }
    if (this.changeScene) {
      this.changeScene.update(elapsedTime);
    }

    // Render single frame
    this.renderer.render(this.scene, this.camera);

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
