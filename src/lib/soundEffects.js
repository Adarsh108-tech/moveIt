"use client";

class SoundEffects {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensureContext() {
    if (this.muted || typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playTone(freq, duration = 0.1, type = "sine", gainVal = 0.12, endFreq = null) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    }

    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration);
  }

  jump() {
    this.playTone(320, 0.14, "triangle", 0.12, 680);
  }

  duck() {
    this.playTone(260, 0.12, "sine", 0.12, 130);
  }

  step() {
    this.playTone(440, 0.06, "sine", 0.06, 520);
  }

  collect() {
    this.playTone(660, 0.08, "triangle", 0.12, 990);
    setTimeout(() => this.playTone(990, 0.1, "triangle", 0.1, 1320), 55);
  }

  hit() {
    this.playTone(160, 0.22, "sawtooth", 0.14, 65);
  }

  perfect() {
    this.playTone(587.33, 0.08, "sine", 0.12, 880);
  }

  gameOver() {
    this.playTone(392, 0.16, "triangle", 0.13, 330);
    setTimeout(() => this.playTone(311, 0.24, "triangle", 0.13, 196), 160);
  }
}

export const sfx = new SoundEffects();
