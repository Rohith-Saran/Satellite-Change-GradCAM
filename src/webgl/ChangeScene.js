import * as THREE from 'three';
import { changeMaskVertexShader, changeMaskFragmentShader } from '../shaders/changeMaskShaders.js';
import { createThreeSatelliteTextures } from './textures.js';
import gsap from 'gsap';

export class ChangeScene {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'ChangeSceneGroup';

    this.split = 0.5;
    this.mode = 0; // 0: Split, 1: Mask, 2: Heatmap, 3: Overlay
    this.transition = 1.0;

    this.init();
  }

  init() {
    // Generate high-resolution procedural textures
    this.textures = createThreeSatelliteTextures();

    // 4:3 aspect ratio plane quad
    const width = 3.6;
    const height = 2.7;
    const geometry = new THREE.PlaneGeometry(width, height, 32, 32);

    this.material = new THREE.ShaderMaterial({
      vertexShader: changeMaskVertexShader,
      fragmentShader: changeMaskFragmentShader,
      side: THREE.DoubleSide,
      uniforms: {
        uBefore: { value: this.textures.beforeTexture },
        uAfter: { value: this.textures.afterTexture },
        uMask: { value: this.textures.maskTexture },
        uHeatmap: { value: this.textures.heatmapTexture },
        uSplit: { value: 0.5 },
        uMode: { value: 0.0 },
        uTransition: { value: 1.0 },
        uTime: { value: 0 },
        uResolution: { value: new THREE.Vector2(1024, 1024) },
        uAccentColor: { value: new THREE.Color('#3b4cff') }
      }
    });

    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.position.set(0, 0, -2);
    // Initially hidden / scaled down; scroll triggers reveal it in section 4 & 5
    this.mesh.scale.set(0.001, 0.001, 0.001);
    this.group.add(this.mesh);
  }

  setSplit(val) {
    this.split = Math.max(0.0, Math.min(1.0, val));
    if (this.material) {
      this.material.uniforms.uSplit.value = this.split;
    }
  }

  setMode(modeIndex) {
    if (this.mode === modeIndex) return;
    this.mode = modeIndex;

    if (this.material) {
      // Smooth GSAP transition into the new mode
      this.material.uniforms.uTransition.value = 0.0;
      this.material.uniforms.uMode.value = modeIndex;

      gsap.to(this.material.uniforms.uTransition, {
        value: 1.0,
        duration: 0.65,
        ease: 'power2.out'
      });
    }
  }

  reveal(progress = 1.0) {
    if (!this.mesh) return;
    // Map progress (0 to 1) into scale and position
    const s = THREE.MathUtils.lerp(0.001, 1.0, progress);
    this.mesh.scale.set(s, s, s);
    this.mesh.position.z = THREE.MathUtils.lerp(-2.0, 0.2, progress);
    this.mesh.rotation.y = THREE.MathUtils.lerp(0.2, 0.0, progress);
  }

  update(time) {
    if (!this.material) return;
    this.material.uniforms.uTime.value = time;
  }

  dispose() {
    if (this.mesh) {
      this.mesh.geometry.dispose();
      this.mesh.material.dispose();
    }
    Object.values(this.textures).forEach(tex => tex.dispose());
  }
}
