/**
 * Device, accessibility, WebGL capability, and dynamic performance monitoring
 */

export function isWebGLAvailable() {
  try {
    const canvas = document.createElement('canvas');
    return !!(
      window.WebGLRenderingContext &&
      (canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
    );
  } catch (e) {
    return false;
  }
}

export function prefersReducedMotion() {
  return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function isMobileDevice() {
  return window.innerWidth <= 768 || /Android|iPhone|iPad|iPod|Windows Phone/i.test(navigator.userAgent);
}

export function getSafePixelRatio() {
  return Math.min(window.devicePixelRatio || 1, 2);
}

/**
 * Dynamic FPS Quality Scaler
 * If FPS drops below 45 for 2 consecutive seconds, triggers degradation
 * to reduce particle count and cap DPR at 1.0.
 */
export class FPSMonitor {
  constructor(onDegrade) {
    this.onDegrade = onDegrade;
    this.hasDegraded = false;
    this.lowFpsDuration = 0;
    this.lastTime = performance.now();
    this.frames = 0;
  }

  tick() {
    if (this.hasDegraded) return;

    this.frames++;
    const now = performance.now();
    const elapsed = now - this.lastTime;

    if (elapsed >= 500) {
      const fps = (this.frames * 1000) / elapsed;
      this.frames = 0;
      this.lastTime = now;

      if (fps < 45) {
        this.lowFpsDuration += elapsed / 1000;
        if (this.lowFpsDuration >= 2.0) {
          this.hasDegraded = true;
          console.info(`[PERF] Dynamic FPS Scaler activated (FPS: ${Math.round(fps)}). Reducing particle count and DPR.`);
          if (this.onDegrade) {
            this.onDegrade();
          }
        }
      } else {
        this.lowFpsDuration = Math.max(0, this.lowFpsDuration - 0.5);
      }
    }
  }
}
