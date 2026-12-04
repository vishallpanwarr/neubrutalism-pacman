(function (global) {
  'use strict';

  const STORAGE_KEY_MUTE = 'brutal_chomp_muted';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.chompToggle = false;

      try {
        this.muted = localStorage.getItem(STORAGE_KEY_MUTE) === 'true';
      } catch (_) {
        this.muted = false;
      }
    }

    ensureContext() {
      if (this.muted) return null;
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    setMuted(flag) {
      this.muted = Boolean(flag);
      try {
        localStorage.setItem(STORAGE_KEY_MUTE, String(this.muted));
      } catch (_) {
        // Ignore storage restrictions
      }
    }

    toggleMute() {
      this.setMuted(!this.muted);
      if (!this.muted) {
        this.playButton();
      }
      return this.muted;
    }

    playTone({ freqStart, freqEnd, duration, type = 'square', gain = 0.08, delay = 0 }) {
      const ctx = this.ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const vol = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      if (freqEnd !== undefined && freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
      }

      vol.gain.setValueAtTime(0.0001, now);
      vol.gain.linearRampToValueAtTime(gain, now + 0.01);
      vol.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(vol);
      vol.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + duration + 0.01);
    }

    playChomp() {
      this.chompToggle = !this.chompToggle;
      const freq = this.chompToggle ? 420 : 320;
      this.playTone({
        freqStart: freq,
        freqEnd: freq * 0.72,
        duration: 0.075,
        type: 'triangle',
        gain: 0.09,
      });
    }

    playPowerUp() {
      const notes = [330, 440, 554, 660, 880];
      notes.forEach((freq, idx) => {
        this.playTone({
          freqStart: freq,
          freqEnd: freq * 1.06,
          duration: 0.075,
          type: 'square',
          gain: 0.07,
          delay: idx * 0.055,
        });
      });
    }

    playEatGhost() {
      this.playTone({
        freqStart: 280,
        freqEnd: 920,
        duration: 0.19,
        type: 'sawtooth',
        gain: 0.09,
      });
    }

    playDeath() {
      const steps = [520, 440, 360, 290, 220, 140];
      steps.forEach((freq, idx) => {
        this.playTone({
          freqStart: freq,
          freqEnd: freq * 0.8,
          duration: 0.13,
          type: 'sawtooth',
          gain: 0.085,
          delay: idx * 0.11,
        });
      });
    }

    playLevelClear() {
      const fanfare = [523.25, 659.25, 783.99, 1046.5];
      fanfare.forEach((freq, idx) => {
        this.playTone({
          freqStart: freq,
          freqEnd: freq,
          duration: idx === fanfare.length - 1 ? 0.28 : 0.11,
          type: 'square',
          gain: 0.08,
          delay: idx * 0.11,
        });
      });
    }

    playButton() {
      this.playTone({
        freqStart: 620,
        freqEnd: 780,
        duration: 0.045,
        type: 'square',
        gain: 0.05,
      });
    }
  }

  global.PacManAudio = new SoundEngine();
})(window);
