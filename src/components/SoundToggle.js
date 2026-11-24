export class SoundToggle {
  constructor() {
    this.button = document.querySelector('.sound-toggle');
    this.statusLabel = document.querySelector('.sound-toggle__label');
    this.bars = document.querySelectorAll('.sound-bar');

    this.isPlaying = false;
    this.init();
  }

  init() {
    if (!this.button) return;

    this.button.addEventListener('click', () => {
      this.isPlaying = !this.isPlaying;
      this.button.classList.toggle('sound-toggle--active', this.isPlaying);
      this.button.setAttribute('aria-pressed', this.isPlaying ? 'true' : 'false');

      if (this.statusLabel) {
        this.statusLabel.textContent = this.isPlaying ? 'AUDIO ON' : 'AUDIO OFF';
      }
    });
  }
}
