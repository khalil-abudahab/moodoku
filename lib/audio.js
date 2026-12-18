/**
 * Procedural cozy Web Audio API synthesizer (zero external audio files).
 */

class SoundEffects {
  constructor() {
    this.ctx = null;
    this.catAudio = null;
    this.enabled = true;
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    if (!this.enabled && this.catAudio) {
      this.catAudio.pause();
      this.catAudio.currentTime = 0;
    } else if (this.enabled) {
      this._ensureCatAudio();
    }
  }

  _ensureCatAudio() {
    if (!this.catAudio && typeof window !== 'undefined' && typeof window.Audio !== 'undefined') {
      const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
      this.catAudio = new window.Audio(`${basePath}/sounds/cat-meow.m4a`);
      this.catAudio.preload = 'auto';
    }
    return this.catAudio;
  }

  _ensureCtx() {
    if (!this.enabled) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _tone(freq, duration, type = 'sine', gainVal = 0.12, delay = 0, endFreq = null) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playClick() {
    this._tone(520, 0.055, 'triangle', 0.07, 0, 420);
  }

  playMark() {
    this._tone(340, 0.06, 'triangle', 0.08, 0, 260);
  }

  _playSynthCatChime() {
    this._tone(523.25, 0.14, 'sine', 0.12, 0);
    this._tone(659.25, 0.18, 'triangle', 0.11, 0.055);
    this._tone(620, 0.16, 'sine', 0.05, 0.08, 860);
  }

  playCatPlace() {
    if (!this.enabled) return;
    const audio = this._ensureCatAudio();
    if (!audio) {
      this._playSynthCatChime();
      return;
    }
    try {
      audio.pause();
      audio.currentTime = 0;
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          this._playSynthCatChime();
        });
      }
    } catch {
      this._playSynthCatChime();
    }
  }

  playMistake() {
    this._tone(210, 0.16, 'triangle', 0.14, 0, 145);
    this._tone(160, 0.22, 'sine', 0.12, 0.06, 110);
  }

  playShieldActivate() {
    this._tone(587.33, 0.16, 'sine', 0.1, 0);
    this._tone(880, 0.2, 'sine', 0.1, 0.06);
    this._tone(1174.66, 0.26, 'triangle', 0.08, 0.12);
  }

  playShieldBlock() {
    this._tone(784, 0.14, 'triangle', 0.12, 0, 1046);
    this._tone(1046.5, 0.24, 'sine', 0.1, 0.06);
  }

  playCatScan() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => this._tone(f, 0.15, 'sine', 0.09, idx * 0.06));
  }

  playPawSwipe() {
    this._tone(920, 0.2, 'sawtooth', 0.05, 0, 260);
    this._tone(680, 0.18, 'triangle', 0.09, 0.05, 1180);
  }

  playAutoCross() {
    [420, 490, 560].forEach((f, idx) => this._tone(f, 0.07, 'triangle', 0.06, idx * 0.04));
  }

  playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((f, idx) => {
      this._tone(f, idx === 4 ? 0.42 : 0.16, 'triangle', 0.12, idx * 0.085);
    });
  }
}

export const sfx = new SoundEffects();
