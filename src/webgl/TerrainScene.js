import * as THREE from 'three';
import { terrainVertexShader, terrainFragmentShader } from '../shaders/terrainShaders.js';
import { isMobileDevice, getSafePixelRatio } from '../utils/device.js';

export class TerrainScene {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'TerrainGroup';

    this.mouse = new THREE.Vector2(0, 0);
    this.targetMouse = new THREE.Vector2(0, 0);

    this.init();
  }

  init() {
    const isMobile = isMobileDevice();
    const resolution = isMobile ? 90 : 150;
    const size = 9.0;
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

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aRandom', new THREE.BufferAttribute(aRandom, 1));
    geometry.setAttribute('aElevation', new THREE.BufferAttribute(aElevation, 1));

    // Colors matching minimal editorial design:
    // Base: dark slate charcoal #1c1c20
    // Accent: electric blue #3b4cff
    // Peak: cool ice slate #8c90a4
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
        uPixelRatio: { value: getSafePixelRatio() },
        uBaseColor: { value: new THREE.Color('#1c1c20') },
        uAccentColor: { value: new THREE.Color('#3b4cff') },
        uPeakColor: { value: new THREE.Color('#787d94') }
      }
    });

    this.points = new THREE.Points(geometry, this.material);
    // Orient terrain grid tilted slightly back for depth perspective
    this.points.rotation.x = -Math.PI * 0.38;
    this.points.position.set(0, -0.6, 0);

    this.group.add(this.points);
  }

  setMouse(nx, ny) {
    this.targetMouse.set(nx, ny);
  }

  setScrollProgress(progress) {
    if (this.material) {
      this.material.uniforms.uScrollProgress.value = progress;
    }
  }

  update(time, delta) {
    if (!this.material) return;

    // Smooth mouse lerp
    this.mouse.lerp(this.targetMouse, 0.06);
    this.material.uniforms.uMouse.value.copy(this.mouse);
    this.material.uniforms.uTime.value = time;

    // Gentle global rotation on the terrain for organic feel
    this.points.rotation.z = Math.sin(time * 0.15) * 0.05 + this.mouse.x * 0.08;
    this.points.rotation.x = -Math.PI * 0.38 + this.mouse.y * 0.05;
  }

  onResize() {
    if (this.material) {
      this.material.uniforms.uPixelRatio.value = getSafePixelRatio();
    }
  }

  dispose() {
    if (this.points) {
      this.points.geometry.dispose();
      this.points.material.dispose();
    }
  }
}
