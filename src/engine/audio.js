// Procedural Web Audio API sound effects + upbeat BTD-style birthday party background loop.
// Zero external audio dependencies; auto-resumes safely on first user gesture.

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.sfxVolume = 0.65;
    this.musicEnabled = true;
    this.musicVolume = 0.22;
    this.lastPopTime = 0;
    this.musicTimer = null;
    this.musicStep = 0;
  }

  ensureContext() {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(muted) {
    this.muted = muted;
    if (muted) {
      this.stopMusic();
    } else if (this.musicEnabled && this.ctx) {
      this.startMusic();
    }
  }

  setMusicEnabled(enabled) {
    this.musicEnabled = enabled;
    if (!enabled) {
      this.stopMusic();
    } else if (!this.muted) {
      this.startMusic();
    }
  }

  setVolume(vol) {
    this.sfxVolume = Math.max(0, Math.min(1, vol));
  }

  playTone(freq, duration, type = 'sine', gainPeak = 0.2, freqEnd = null, delay = 0) {
    if (this.muted || this.sfxVolume <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }

    const peak = Math.max(0.001, gainPeak * this.sfxVolume);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.015);
  }

  playPop(pitchOffset = 0) {
    if (this.muted || this.sfxVolume <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Throttle dense pops slightly so 60+ pops/sec stay crisp
    if (now - this.lastPopTime < 0.028) return;
    this.lastPopTime = now;

    const base = 360 + Math.random() * 160 + pitchOffset * 28;
    this.playTone(base, 0.065, 'triangle', 0.22, base * 2.1);
  }

  playFoilClink() {
    this.playTone(1320, 0.07, 'square', 0.08, 920);
  }

  playExplosion() {
    if (this.muted || this.sfxVolume <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Noise burst + sub punch
    const bufferSize = Math.floor(ctx.sampleRate * 0.18);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(680, now);
    filter.frequency.exponentialRampToValueAtTime(110, now + 0.18);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.24 * this.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);

    this.playTone(135, 0.16, 'sine', 0.26, 42);
  }

  playNuke() {
    if (this.muted || this.sfxVolume <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const bufferSize = Math.floor(ctx.sampleRate * 0.36);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.3);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(540, now);
    filter.frequency.exponentialRampToValueAtTime(70, now + 0.36);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.32 * this.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);

    this.playTone(95, 0.32, 'sine', 0.34, 22);
  }

  playGavel() {
    this.playTone(230, 0.09, 'triangle', 0.22, 95);
    this.playTone(540, 0.05, 'sine', 0.12, 260);
  }

  playBrass() {
    this.playTone(185, 0.12, 'sawtooth', 0.08, 172);
  }

  playPlace() {
    this.playTone(260, 0.08, 'sine', 0.2, 420);
    this.playTone(420, 0.07, 'triangle', 0.16, 560, 0.04);
  }

  playCash() {
    this.playTone(740, 0.09, 'sine', 0.18, 980);
    this.playTone(988, 0.14, 'triangle', 0.18, 1318, 0.05);
  }

  playLeak() {
    this.playTone(210, 0.16, 'sawtooth', 0.14, 115);
  }

  playUnlock() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.22, 'triangle', 0.2, null, idx * 0.085);
    });
  }

  playVictory() {
    // Cheerful celebratory Happy-Birthday-inspired fanfare
    const melody = [
      [523.25, 0.0],
      [523.25, 0.16],
      [587.33, 0.34],
      [523.25, 0.56],
      [698.46, 0.78],
      [659.25, 1.0],
      [783.99, 1.32],
      [1046.5, 1.56]
    ];
    for (const [freq, delay] of melody) {
      this.playTone(freq, 0.28, 'triangle', 0.22, null, delay);
    }
  }

  startMusic() {
    if (this.muted || !this.musicEnabled || this.musicTimer) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    // Bouncy, cheerful sunny-park BTD-style marimba/bass loop (C major pentatonic groove)
    const lead = [523.25, 659.25, 783.99, 659.25, 880.0, 783.99, 659.25, 587.33, 523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 0];
    const bass = [130.81, 0, 196.0, 0, 174.61, 0, 196.0, 0, 130.81, 0, 164.81, 0, 146.83, 0, 196.0, 0];

    this.musicTimer = setInterval(() => {
      if (this.muted || !this.musicEnabled || !this.ctx || this.ctx.state !== 'running') return;
      const step = this.musicStep % lead.length;
      const fLead = lead[step];
      const fBass = bass[step];
      const vol = this.musicVolume * this.sfxVolume;
      if (vol <= 0.005) {
        this.musicStep++;
        return;
      }

      if (fLead > 0) {
        this._playMusicNote(fLead, 0.16, 'triangle', vol * 0.42);
      }
      if (fBass > 0) {
        this._playMusicNote(fBass, 0.22, 'sine', vol * 0.55);
      }
      this.musicStep++;
    }, 220);
  }

  _playMusicNote(freq, duration, type, peak) {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  stopMusic() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}

export const soundEngine = new SoundEngine();
