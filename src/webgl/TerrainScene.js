import * as THREE from 'three';
import { terrainVertexShader, terrainFragmentShader } from '../shaders/terrainShaders.js';
import { isMobileDevice, getSafePixelRatio } from '../utils/device.js';

export class TerrainScene {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'TerrainGroup';

    this.mouse = new THREE.Vector2(0, 0);
    this.targetMouse = new THREE.Vector2(0, 0);
    this.morphProgress = 0.0;
    this.targetMorph = 0.0;
    this.terrainOpacity = 1.0;
    this.targetOpacity = 1.0;
    this.isLowQuality = false;

    this.init();
  }

  init() {
    const isMobile = isMobileDevice();
    // High dot density across the full viewport and entire website
    const resolution = isMobile ? 85 : (this.isLowQuality ? 95 : 150);
    const size = 16.0;
    const halfSize = size / 2;

    const count = resolution * resolution;
    const positions = new Float32Array(count * 3);
    const aRandom = new Float32Array(count);
    const aElevation = new Float32Array(count);

    let idx = 0;
    for (let i = 0; i < resolution; i++) {
      const y = (i / (resolution - 1)) * size - halfSize;
      for (let j = 0; j < resolution; j++) {
        const x = (j / (resolution - 1)) * size - halfSize;

        positions[idx * 3 + 0] = x;
        positions[idx * 3 + 1] = y;
        positions[idx * 3 + 2] = 0.0;

        aRandom[idx] = Math.random();
        aElevation[idx] = 0.0;

        idx++;
      }
    }

    if (this.geometry) {
      this.geometry.dispose();
    }
    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.geometry.setAttribute('aRandom', new THREE.BufferAttribute(aRandom, 1));
    this.geometry.setAttribute('aElevation', new THREE.BufferAttribute(aElevation, 1));

    if (!this.material) {
      this.material = new THREE.ShaderMaterial({
        vertexShader: terrainVertexShader,
        fragmentShader: terrainFragmentShader,
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uMouse: { value: new THREE.Vector2(0, 0) },
          uMouseStrength: { value: 1.0 },
          uScrollProgress: { value: 0 },
          uMorphProgress: { value: 0 },
          uTerrainOpacity: { value: 1.0 },
          uPixelRatio: { value: getSafePixelRatio() },
          uBaseColor: { value: new THREE.Color('#6c707e') },
          uAccentColor: { value: new THREE.Color('#3b4cff') },
          uPeakColor: { value: new THREE.Color('#9498a7') },
          uFogColor: { value: new THREE.Color('#f2f1ee') }
        }
      });
    } else {
      this.material.uniforms.uBaseColor.value.set('#6c707e');
      this.material.uniforms.uAccentColor.value.set('#3b4cff');
      this.material.uniforms.uPeakColor.value.set('#9498a7');
      this.material.uniforms.uFogColor.value.set('#f2f1ee');
    }

    if (this.points) {
      this.group.remove(this.points);
    }
    this.points = new THREE.Points(this.geometry, this.material);
    this.points.rotation.x = -Math.PI * 0.35;
    this.points.position.set(0, -0.25, 0);

    this.group.add(this.points);
  }

  setMouse(nx, ny) {
    this.targetMouse.set(nx, ny);
  }

  setTerrainOpacity(val) {
    this.targetOpacity = Math.max(0.0, Math.min(1.0, val));
  }

  setMorphProgress(progress) {
    this.targetMorph = Math.max(0.0, Math.min(1.0, progress));
  }

  setScrollProgress(progress) {
    if (this.material) {
      this.material.uniforms.uScrollProgress.value = progress;
    }
  }

  setQuality(low = false) {
    if (this.isLowQuality === low) return;
    this.isLowQuality = low;
    this.init();
  }

  update(time, delta) {
    if (!this.material) return;

    // Smooth opacity transition (no hard cuts)
    this.terrainOpacity += (this.targetOpacity - this.terrainOpacity) * 0.09;
    this.material.uniforms.uTerrainOpacity.value = this.terrainOpacity;

    // Smooth morph transition
    this.morphProgress += (this.targetMorph - this.morphProgress) * 0.08;
    this.material.uniforms.uMorphProgress.value = this.morphProgress;

    // Mouse-driven camera parallax with soft inertia (lerp 0.06)
    this.mouse.lerp(this.targetMouse, 0.06);
    this.material.uniforms.uMouse.value.copy(this.mouse);
    this.material.uniforms.uTime.value = time;

    // Continuous slow planetary rotation
    const morph = this.morphProgress;
    this.points.rotation.z = (time * 0.04) * (1.0 - morph) + this.mouse.x * 0.07;
    this.points.rotation.x = -Math.PI * 0.35 * (1.0 - morph * 0.3) + this.mouse.y * 0.05;
  }

  onResize() {
    if (this.material) {
      this.material.uniforms.uPixelRatio.value = getSafePixelRatio();
    }
  }

  dispose() {
    if (this.geometry) this.geometry.dispose();
    if (this.material) this.material.dispose();
  }
}
