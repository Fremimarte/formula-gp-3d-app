// Lightweight zero-latency tactile UI click sound engine.
// Uses a single pre-rendered short mono AudioBuffer (no per-click oscillators or allocations)
// and operates independently of menuMusic/raceAudio so clicks stay crisp across all UI screens.

const CLICK_GAIN = 0.68;

class UiSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private clickBuffer: AudioBuffer | null = null;
  private enabled = true;
  private lastPlayMs = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx({ latencyHint: 'interactive' });
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.enabled ? CLICK_GAIN : 0;
        this.masterGain.connect(this.ctx.destination);
        this.clickBuffer = this.buildClickBuffer(this.ctx);
      } catch {
        this.ctx = null;
        this.masterGain = null;
        this.clickBuffer = null;
      }
    }
    return this.ctx;
  }

  private buildClickBuffer(ctx: AudioContext): AudioBuffer {
    const sampleRate = ctx.sampleRate || 44100;
    const durationSec = 0.032; // 32ms crisp, well-defined tactile tap
    const length = Math.max(256, Math.floor(sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    const fadeInSec = 0.002;
    const fadeOutSec = 0.0055;
    let phase1 = 0;
    let phase2 = 0;
    let maxAbs = 0;

    for (let i = 0; i < length; i++) {
      const t = i / sampleRate;
      const progress = t / durationSec;

      // Clear downward pitch sweep for a punchy, defined motorsport switch feel
      const f1 = 920 - 440 * progress;
      const f2 = 1950 - 750 * progress;
      phase1 += (2 * Math.PI * f1) / sampleRate;
      phase2 += (2 * Math.PI * f2) / sampleRate;

      const body = Math.sin(phase1) * Math.exp(-130 * t);
      const transient = 0.42 * Math.sin(phase2) * Math.exp(-250 * t);

      let env = 1;
      if (t < fadeInSec) {
        env = 0.5 * (1 - Math.cos((Math.PI * t) / fadeInSec));
      } else if (t > durationSec - fadeOutSec) {
        const rem = Math.max(0, durationSec - t);
        env = 0.5 * (1 - Math.cos((Math.PI * rem) / fadeOutSec));
      }

      const sample = (body + transient) * env;
      data[i] = sample;
      const abs = Math.abs(sample);
      if (abs > maxAbs) maxAbs = abs;
    }

    // Normalize cleanly below clipping (0.88 peak) before CLICK_GAIN for zero saturation
    if (maxAbs > 0) {
      const scale = 0.88 / maxAbs;
      for (let i = 0; i < length; i++) {
        data[i] *= scale;
      }
    }

    return buffer;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(enabled ? CLICK_GAIN : 0, this.ctx.currentTime);
    }
  }

  playClick(): void {
    if (!this.enabled) return;

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastPlayMs < 35) return;
    this.lastPlayMs = now;

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.clickBuffer) return;

    const trigger = () => {
      if (!this.enabled || !this.ctx || !this.masterGain || !this.clickBuffer) return;
      try {
        const src = this.ctx.createBufferSource();
        src.buffer = this.clickBuffer;
        src.connect(this.masterGain);
        src.start(0);
      } catch {
        // Ignore audio scheduling failures on restricted contexts
      }
    };

    if (ctx.state === 'suspended') {
      ctx
        .resume()
        .then(() => {
          trigger();
        })
        .catch(() => {
          // Ignore blocked autoplay restrictions
        });
    } else {
      trigger();
    }
  }
}

export const uiSound = new UiSoundEngine();
