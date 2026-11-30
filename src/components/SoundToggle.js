/**
 * Ambient Audio Engine for Satellite Change Detection
 * Plays a bespoke cinematic ambient orbital telemetry soundscape (/audio/ambient.wav).
 * Implements smooth volume fading, seamless looping, session persistence,
 * and Web Audio API fallback for complete cross-browser reliability.
 */

export class SoundToggle {
  constructor() {
    this.button = document.querySelector('.sound-toggle');
    this.statusLabel = document.querySelector('.sound-toggle__label');

    this.audioEl = null;
    this.audioCtx = null;
    this.masterGain = null;
    this.isPlaying = false;
    this.targetVolume = 0.42;

    this.init();
  }

  init() {
    if (!this.button) return;

    // Initialize HTML5 Audio element for the ambient track
    this.setupAudioElement();

    // Check session storage preference
    const savedState = sessionStorage.getItem('sat_change_audio_enabled');
    if (savedState === 'true') {
      const unlockAudio = () => {
        window.removeEventListener('click', unlockAudio);
        if (!this.isPlaying) {
          this.toggle(true);
        }
      };
      window.addEventListener('click', unlockAudio, { once: true });
    }

    this.button.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggle(!this.isPlaying);
    });
  }

  setupAudioElement() {
    try {
      this.audioEl = new Audio();
      const canPlayMp3 = this.audioEl.canPlayType('audio/mpeg');
      this.audioEl.src = canPlayMp3 ? '/audio/ambient.mp3' : '/audio/ambient.wav';
      this.audioEl.loop = true;
      this.audioEl.volume = 0.0;
      this.audioEl.preload = 'auto';
    } catch (err) {
      console.warn('HTML5 Audio init failed, using Web Audio fallback', err);
    }
  }

  initWebAudioFallback() {
    if (this.audioCtx) return;

    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;

    this.audioCtx = new AudioContextClass();
    this.masterGain = this.audioCtx.createGain();
    this.masterGain.gain.setValueAtTime(0, this.audioCtx.currentTime);
    this.masterGain.connect(this.audioCtx.destination);

    // Warm Low-pass Filter
    const filter = this.audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(360, this.audioCtx.currentTime);
    filter.Q.setValueAtTime(3.5, this.audioCtx.currentTime);
    filter.connect(this.masterGain);

    // Slow organic LFO filter sweep
    const lfo = this.audioCtx.createOscillator();
    const lfoGain = this.audioCtx.createGain();
    lfo.frequency.setValueAtTime(0.08, this.audioCtx.currentTime);
    lfoGain.gain.setValueAtTime(140, this.audioCtx.currentTime);
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    // Root: D2 (73.42 Hz)
    const osc1 = this.audioCtx.createOscillator();
    const osc1Gain = this.audioCtx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(73.42, this.audioCtx.currentTime);
    osc1Gain.gain.setValueAtTime(0.5, this.audioCtx.currentTime);
    osc1.connect(osc1Gain);
    osc1Gain.connect(filter);
    osc1.start();

    // Fifth: A2 (110.0 Hz)
    const osc2 = this.audioCtx.createOscillator();
    const osc2Gain = this.audioCtx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(110.0, this.audioCtx.currentTime);
    osc2.detune.setValueAtTime(4.0, this.audioCtx.currentTime);
    osc2Gain.gain.setValueAtTime(0.3, this.audioCtx.currentTime);
    osc2.connect(osc2Gain);
    osc2Gain.connect(filter);
    osc2.start();

    // Harmonic telemetry shimmer: F3 (174.61 Hz)
    const osc3 = this.audioCtx.createOscillator();
    const osc3Gain = this.audioCtx.createGain();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(174.61, this.audioCtx.currentTime);
    osc3.detune.setValueAtTime(-5.0, this.audioCtx.currentTime);
    osc3Gain.gain.setValueAtTime(0.2, this.audioCtx.currentTime);
    osc3.connect(osc3Gain);
    osc3Gain.connect(filter);
    osc3.start();
  }

  fadeAudioElement(targetVol, durationMs = 600) {
    if (!this.audioEl) return;

    if (this._fadeTimer) clearInterval(this._fadeTimer);

    const startVol = this.audioEl.volume;
    const startTime = performance.now();

    this._fadeTimer = setInterval(() => {
      const elapsed = performance.now() - startTime;
      const progress = Math.min(1.0, elapsed / durationMs);

      // Ease in-out
      const ease = progress < 0.5
        ? 2 * progress * progress
        : 1 - Math.pow(-2 * progress + 2, 2) / 2;

      this.audioEl.volume = Math.max(0.0, Math.min(1.0, startVol + (targetVol - startVol) * ease));

      if (progress >= 1.0) {
        clearInterval(this._fadeTimer);
        this._fadeTimer = null;
        if (targetVol === 0) {
          this.audioEl.pause();
        }
      }
    }, 25);
  }

  toggle(shouldPlay) {
    this.isPlaying = shouldPlay;

    if (this.isPlaying) {
      let started = false;

      // Try HTML5 Audio first
      if (this.audioEl) {
        const playPromise = this.audioEl.play();
        if (playPromise !== undefined) {
          playPromise
            .then(() => {
              started = true;
              this.fadeAudioElement(this.targetVolume, 700);
            })
            .catch(() => {
              // If file playback blocked, fallback to Web Audio synthesis
              this.playWebAudioFallback();
            });
        } else {
          this.fadeAudioElement(this.targetVolume, 700);
          started = true;
        }
      }

      if (!started && !this.audioEl) {
        this.playWebAudioFallback();
      }

      sessionStorage.setItem('sat_change_audio_enabled', 'true');
    } else {
      // Fade out
      if (this.audioEl) {
        this.fadeAudioElement(0.0, 500);
      }
      if (this.masterGain && this.audioCtx) {
        this.masterGain.gain.cancelScheduledValues(this.audioCtx.currentTime);
        this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, this.audioCtx.currentTime);
        this.masterGain.gain.linearRampToValueAtTime(0.0001, this.audioCtx.currentTime + 0.5);
      }
      sessionStorage.setItem('sat_change_audio_enabled', 'false');
    }

    // Update UI DOM
    this.button.classList.toggle('sound-toggle--active', this.isPlaying);
    this.button.setAttribute('aria-pressed', this.isPlaying ? 'true' : 'false');
    if (this.statusLabel) {
      this.statusLabel.textContent = this.isPlaying ? 'AUDIO ON' : 'AUDIO OFF';
    }
  }

  playWebAudioFallback() {
    if (!this.audioCtx) {
      this.initWebAudioFallback();
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }
    if (this.masterGain && this.audioCtx) {
      this.masterGain.gain.cancelScheduledValues(this.audioCtx.currentTime);
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, this.audioCtx.currentTime);
      this.masterGain.gain.linearRampToValueAtTime(0.18, this.audioCtx.currentTime + 0.5);
    }
  }
}
