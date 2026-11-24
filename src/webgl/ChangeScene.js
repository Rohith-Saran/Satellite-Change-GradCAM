import * as THREE from 'three';
import { changeMaskVertexShader, changeMaskFragmentShader } from '../shaders/changeMaskShaders.js';
import { createThreeSatelliteTextures } from './textures.js';
import { getSafePixelRatio } from '../utils/device.js';
import gsap from 'gsap';

export class ChangeScene {
  constructor() {
    this.canvas = document.getElementById('analytics-canvas');
    this.prevMode = 0;
    this.mode = 0; // 0: Split, 1: Mask, 2: Heatmap, 3: Overlay
    this.split = 0.5;
    this.transition = 1.0;

    this.init();
  }

  init() {
    if (!this.canvas) return;

    // Dedicated WebGL renderer for the analytics viewport
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance'
    });
    this.renderer.setClearColor(0x0c0d10, 1.0); // Opaque background
    this.renderer.setPixelRatio(getSafePixelRatio());

    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
    this.camera.position.z = 1.0;

    // Generate high-resolution synthetic satellite imagery
    this.textures = createThreeSatelliteTextures();

    this.material = new THREE.ShaderMaterial({
      vertexShader: changeMaskVertexShader,
      fragmentShader: changeMaskFragmentShader,
      side: THREE.DoubleSide,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uBefore: { value: this.textures.beforeTexture },
        uAfter: { value: this.textures.afterTexture },
        uMask: { value: this.textures.maskTexture },
        uHeatmap: { value: this.textures.heatmapTexture },
        uSplit: { value: 0.5 },
        uMode: { value: 0.0 },
        uPrevMode: { value: 0.0 },
        uTransition: { value: 1.0 },
        uTime: { value: 0 },
        uResolution: { value: new THREE.Vector2(1024, 1024) },
        uAccentColor: { value: new THREE.Color('#3b4cff') }
      }
    });

    const geometry = new THREE.PlaneGeometry(2, 2);
    this.mesh = new THREE.Mesh(geometry, this.material);
    this.scene.add(this.mesh);

    this.onResize();
  }

  setSplit(val) {
    this.split = Math.max(0.0, Math.min(1.0, val));
    if (this.material) {
      this.material.uniforms.uSplit.value = this.split;
    }
  }

  setMode(modeIndex) {
    if (this.mode === modeIndex) return;
    this.prevMode = this.mode;
    this.mode = modeIndex;

    if (this.material) {
      this.material.uniforms.uPrevMode.value = this.prevMode;
      this.material.uniforms.uMode.value = this.mode;
      this.material.uniforms.uTransition.value = 0.0;

      gsap.killTweensOf(this.material.uniforms.uTransition);
      gsap.to(this.material.uniforms.uTransition, {
        value: 1.0,
        duration: 0.55,
        ease: 'power2.out'
      });
    }
  }

  onResize() {
    if (!this.canvas || !this.renderer) return;
    const width = this.canvas.clientWidth || 800;
    const height = this.canvas.clientHeight || 500;

    if (width > 0 && height > 0) {
      this.renderer.setSize(width, height, false);
      if (this.material) {
        this.material.uniforms.uResolution.value.set(width, height);
      }
    }
  }

  update(time) {
    if (!this.renderer || !this.scene || !this.camera || !this.canvas) return;

    if (this.material) {
      this.material.uniforms.uTime.value = time;
    }

    // Dynamic resize sync
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    const dpr = this.renderer.getPixelRatio();
    const expectedW = Math.round(width * dpr);
    const expectedH = Math.round(height * dpr);

    if (width > 0 && height > 0 && (this.canvas.width !== expectedW || this.canvas.height !== expectedH)) {
      this.renderer.setSize(width, height, false);
    }

    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    if (this.mesh) {
      this.mesh.geometry.dispose();
      this.mesh.material.dispose();
    }
    if (this.renderer) {
      this.renderer.dispose();
    }
    if (this.textures) {
      Object.values(this.textures).forEach(tex => tex.dispose());
    }
  }
}
