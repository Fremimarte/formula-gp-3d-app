// Lightweight zero-latency tactile UI click sound engine.
// Uses a single pre-rendered short mono AudioBuffer (no per-click oscillators or allocations)
// and operates independently of menuMusic/raceAudio so clicks stay crisp across all UI screens.

const CLICK_GAIN = 0.68;

class UiSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private clickBuffer: AudioBuffer | null = null;
  private wheelGunBuffer: AudioBuffer | null = null;
  private wheelGunFinalBuffer: AudioBuffer | null = null;
  private enabled = true;
  private lastPlayMs = 0;
  private lastWheelGunMs = 0;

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
        this.wheelGunBuffer = this.buildWheelGunBuffer(this.ctx, false);
        this.wheelGunFinalBuffer = this.buildWheelGunBuffer(this.ctx, true);
      } catch {
        this.ctx = null;
        this.masterGain = null;
        this.clickBuffer = null;
        this.wheelGunBuffer = null;
        this.wheelGunFinalBuffer = null;
      }
    }
    return this.ctx;
  }

  private buildWheelGunBuffer(ctx: AudioContext, isFinal: boolean): AudioBuffer {
    const sampleRate = ctx.sampleRate || 44100;
    const durationSec = isFinal ? 0.23 : 0.195;
    const length = Math.max(1024, Math.floor(sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    // Deterministic lightweight PRNG for crisp consistent air-burst texture
    let seed = isFinal ? 0x5f3759df : 0x2c1b3c6d;
    const nextNoise = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 2147483648 - 1;
    };

    const pulses = isFinal ? [0.0, 0.032, 0.064, 0.096, 0.13] : [0.0, 0.033, 0.066, 0.10];
    const baseFreq = isFinal ? 255 : 225;
    const clickTime = isFinal ? 0.168 : 0.136;

    // Simple 1-pole state for bandpass-like pneumatic air hiss
    let lp = 0;
    let prevLp = 0;
    let maxAbs = 0;

    for (let i = 0; i < length; i++) {
      const t = i / sampleRate;
      const white = nextNoise();
      // Band-limited hiss around upper-mid range (~1.8–4.5kHz feel)
      lp = lp + 0.42 * (white - lp);
      const bpNoise = lp - prevLp;
      prevLp = lp;

      let impact = 0;
      let airEnv = 0;

      for (let p = 0; p < pulses.length; p++) {
        const dt = t - pulses[p];
        if (dt >= 0 && dt < 0.048) {
          const pitchLift = 1 + p * 0.07;
          const bodyFreq = baseFreq * pitchLift;
          const metalFreq = (1380 + p * 115) * (isFinal ? 1.08 : 1);
          const env = Math.exp(-dt * 125) * (dt < 0.0012 ? dt / 0.0012 : 1);
          const transientEnv = Math.exp(-dt * 320);
          impact +=
            (Math.sin(2 * Math.PI * bodyFreq * dt) * 0.72 +
              Math.sin(2 * Math.PI * bodyFreq * 2.18 * dt) * 0.34) *
              env +
            Math.sin(2 * Math.PI * metalFreq * dt) * transientEnv * 0.42;
          airEnv = Math.max(airEnv, Math.exp(-dt * 68) * 0.9);
        }
      }

      // Sustained high-RPM compressed air spin + crisp pneumatic tail
      const overallAir =
        t < clickTime
          ? 0.45 + 0.35 * Math.sin(2 * Math.PI * 30 * t)
          : 0.45 * Math.exp(-(t - clickTime) * 42);
      const hiss = (bpNoise * 2.1 + white * 0.28) * Math.max(airEnv, overallAir * 0.6);

      // Final crisp metallic torque-wrench lock click
      let lockClick = 0;
      const cdt = t - clickTime;
      if (cdt >= 0 && cdt < 0.045) {
        const cEnv = Math.exp(-cdt * 220) * (cdt < 0.0008 ? cdt / 0.0008 : 1);
        lockClick =
          (Math.sin(2 * Math.PI * (isFinal ? 2680 : 2320) * cdt) * 0.55 +
            Math.sin(2 * Math.PI * (isFinal ? 4120 : 3560) * cdt) * 0.28 +
            white * 0.32) *
          cEnv;
      }

      // Subtle fade-in/out to guarantee click-free edges
      let edge = 1;
      if (t < 0.002) edge = t / 0.002;
      else if (t > durationSec - 0.014) edge = Math.max(0, (durationSec - t) / 0.014);

      const sample = (impact * 0.7 + hiss * 0.52 + lockClick * 0.78) * edge;
      data[i] = sample;
      const abs = Math.abs(sample);
      if (abs > maxAbs) maxAbs = abs;
    }

    if (maxAbs > 0) {
      const scale = (isFinal ? 0.94 : 0.88) / maxAbs;
      for (let i = 0; i < length; i++) {
        data[i] *= scale;
      }
    }

    return buffer;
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

  private playBuffer(buffer: AudioBuffer | null): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !buffer) return;

    const trigger = () => {
      if (!this.enabled || !this.ctx || !this.masterGain) return;
      try {
        const src = this.ctx.createBufferSource();
        src.buffer = buffer;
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

  playClick(): void {
    if (!this.enabled) return;

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastPlayMs < 35) return;
    this.lastPlayMs = now;

    this.ensureContext();
    this.playBuffer(this.clickBuffer);
  }

  playWheelGun(isFinal = false): void {
    if (!this.enabled) return;

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastWheelGunMs < 55) return;
    this.lastWheelGunMs = now;

    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playBuffer(isFinal ? this.wheelGunFinalBuffer : this.wheelGunBuffer);
  }
}

export const uiSound = new UiSoundEngine();
