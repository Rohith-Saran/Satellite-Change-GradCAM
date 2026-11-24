/**
 * Ambient Audio Engine using Web Audio API
 * Generates a generative ambient satellite telemetry drone (sine + harmonic pad + resonant filter).
 * Fades in/out smoothly over 0.5s. Strictly initializes on user click to conform to browser autoplay policy.
 * Remembers state across session via sessionStorage.
 */

export class SoundToggle {
  constructor() {
    this.button = document.querySelector('.sound-toggle');
    this.statusLabel = document.querySelector('.sound-toggle__label');

    this.audioCtx = null;
    this.masterGain = null;
    this.isPlaying = false;

    this.init();
  }

  init() {
    if (!this.button) return;

    // Check session storage preference
    const savedState = sessionStorage.getItem('sat_change_audio_enabled');
    if (savedState === 'true') {
      // Prepared state - will activate upon first user gesture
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

  initAudioGraph() {
    if (this.audioCtx) return;

    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;

    this.audioCtx = new AudioContextClass();

    // Master Gain
    this.masterGain = this.audioCtx.createGain();
    this.masterGain.gain.setValueAtTime(0, this.audioCtx.currentTime);
    this.masterGain.connect(this.audioCtx.destination);

    // Warm Low-pass Filter
    const filter = this.audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(360, this.audioCtx.currentTime);
    filter.Q.setValueAtTime(3.5, this.audioCtx.currentTime);
    filter.connect(this.masterGain);

    // LFO for organic filter sweep
    const lfo = this.audioCtx.createOscillator();
    const lfoGain = this.audioCtx.createGain();
    lfo.frequency.setValueAtTime(0.08, this.audioCtx.currentTime); // very slow breath
    lfoGain.gain.setValueAtTime(140, this.audioCtx.currentTime);
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    // Oscillator 1 (Root: F2 87.31 Hz)
    const osc1 = this.audioCtx.createOscillator();
    const osc1Gain = this.audioCtx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(87.31, this.audioCtx.currentTime);
    osc1Gain.gain.setValueAtTime(0.6, this.audioCtx.currentTime);
    osc1.connect(osc1Gain);
    osc1Gain.connect(filter);
    osc1.start();

    // Oscillator 2 (Fifth: C3 130.81 Hz with subtle detune)
    const osc2 = this.audioCtx.createOscillator();
    const osc2Gain = this.audioCtx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(130.81, this.audioCtx.currentTime);
    osc2.detune.setValueAtTime(4.5, this.audioCtx.currentTime); // subtle chorus
    osc2Gain.gain.setValueAtTime(0.35, this.audioCtx.currentTime);
    osc2.connect(osc2Gain);
    osc2Gain.connect(filter);
    osc2.start();

    // Oscillator 3 (Sub-harmonic telemetry shimmer)
    const osc3 = this.audioCtx.createOscillator();
    const osc3Gain = this.audioCtx.createGain();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(174.61, this.audioCtx.currentTime); // F3
    osc3.detune.setValueAtTime(-5.0, this.audioCtx.currentTime);
    osc3Gain.gain.setValueAtTime(0.2, this.audioCtx.currentTime);
    osc3.connect(osc3Gain);
    osc3Gain.connect(filter);
    osc3.start();
  }

  toggle(shouldPlay) {
    this.isPlaying = shouldPlay;

    if (this.isPlaying) {
      if (!this.audioCtx) {
        this.initAudioGraph();
      }
      if (this.audioCtx && this.audioCtx.state === 'suspended') {
        this.audioCtx.resume();
      }
      if (this.masterGain && this.audioCtx) {
        // Fade in smoothly over 0.5s
        this.masterGain.gain.cancelScheduledValues(this.audioCtx.currentTime);
        this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, this.audioCtx.currentTime);
        this.masterGain.gain.linearRampToValueAtTime(0.12, this.audioCtx.currentTime + 0.5);
      }
      sessionStorage.setItem('sat_change_audio_enabled', 'true');
    } else {
      if (this.masterGain && this.audioCtx) {
        // Fade out smoothly over 0.5s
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
}
