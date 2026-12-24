class RaceAudioEngine {
  private ctx: AudioContext | null = null;

  // === LAYER 1A & 1B: Phase-Locked V6 Low-Mid Body + High-RPM Harmonic Scream ===
  private combustionSource: AudioBufferSourceNode | null = null;
  private combustionDriveGain: GainNode | null = null;
  private combustionDriveShaper: WaveShaperNode | null = null;

  // Low-mid RPM body / chesty growl path
  private lowBodyFilter: BiquadFilterNode | null = null;
  private lowCutoffFilter: BiquadFilterNode | null = null;
  private lowBodyGain: GainNode | null = null;

  // High-RPM harmonic / metallic scream path (taps same phase-locked shaper + firing harmonics)
  private oscScreamFund: OscillatorNode | null = null;
  private oscScreamFundGain: GainNode | null = null;
  private oscScreamHarm: OscillatorNode | null = null;
  private oscScreamHarmGain: GainNode | null = null;
  private highFormantFilter: BiquadFilterNode | null = null;
  private highCutoffFilter: BiquadFilterNode | null = null;
  private highHarmonicGain: GainNode | null = null;

  // === LAYER 1C: Deep Irregular Off-Throttle Overrun / Exhaust Retention ===
  private overrunSource: AudioBufferSourceNode | null = null;
  private overrunFilter: BiquadFilterNode | null = null;
  private overrunGain: GainNode | null = null;

  // === LAYER 2: Carbon Airbox Induction + Aerodynamic Turbo, Blow-Off & Shift/Crackle ===
  private noiseSource: AudioBufferSourceNode | null = null;
  private airboxFilter: BiquadFilterNode | null = null;
  private airboxGain: GainNode | null = null;

  private oscTurboCore: OscillatorNode | null = null;
  private turboCoreGain: GainNode | null = null;
  private turboAirFilter: BiquadFilterNode | null = null;
  private turboAirGain: GainNode | null = null;
  private turboOutGain: GainNode | null = null;

  private blowOffFilter: BiquadFilterNode | null = null;
  private blowOffGain: GainNode | null = null;
  private shiftPopFilter: BiquadFilterNode | null = null;
  private shiftPopGain: GainNode | null = null;

  // === LAYER 3: Hybrid Electric MGU-K Drive & Braking Regen ===
  private oscHybrid: OscillatorNode | null = null;
  private oscHybridHarm: OscillatorNode | null = null;
  private hybridHarmGain: GainNode | null = null;
  private hybridFilter: BiquadFilterNode | null = null;
  private hybridGain: GainNode | null = null;

  // === Mobile-Safe Output Stage ===
  private speakerHpFilter: BiquadFilterNode | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;

  private enabled = true;
  private raceActive = false;
  private started = false;
  private readonly baseRpm = 6000;
  private suspendTimer: number | null = null;

  // Dynamic engine state (zero per-frame allocations)
  private smoothedRpm = 4200;
  private turboSpool = 0;
  private overrunMix = 0;
  private blowOffEnv = 0;
  private shiftPopEnv = 0;
  private lastThrottle = 0;
  private lastRpm = 4200;
  private lastGear = 1;
  private lastUpdateMs = 0;
  private lastParamPushMs = 0;
  private lastPushedActiveThrottle = false;
  private lastMasterMuted = true;
  private upshiftCutUntilMs = 0;
  private lastUpshiftCutAtMs = 0;
  private downshiftBlipUntilMs = 0;
  private downshiftBlipStartMs = 0;
  private lastDownshiftBlipAtMs = 0;
  private overrunCracklePhase = 0;

  // Cached parameter values to skip redundant WebAudio setTargetAtTime calls
  private paramCache = new Map<AudioParam, number>();

  private setParam(param: AudioParam, value: number, now: number, tau: number, eps = 0.0015): void {
    const prev = this.paramCache.get(param);
    if (prev !== undefined && Math.abs(prev - value) <= eps) {
      return;
    }
    this.paramCache.set(param, value);
    param.setTargetAtTime(value, now, tau);
  }

  private smoothstep(edge0: number, edge1: number, x: number): number {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

  // Asymmetric warm soft-saturation curve (even + odd harmonics for rich F1 exhaust timbre without clipping)
  private createWarmDriveCurve(): Float32Array<ArrayBuffer> {
    const samples = 1024;
    const buffer = new ArrayBuffer(samples * 4);
    const curve = new Float32Array(buffer);
    const norm = Math.tanh(1.75);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / (samples - 1) - 1;
      // Slight asymmetry adds warm 2nd-order exhaust fullness
      const biased = x + 0.08 * x * x;
      curve[i] = Math.tanh(biased * 1.75) / norm;
    }
    return curve;
  }

  // Deterministic lightweight PRNG for reproducible organic combustion buffers
  private createRng(seed: number): () => number {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  private finalizeLoopBuffer(data: Float32Array): void {
    const len = data.length;
    let sum = 0;
    for (let i = 0; i < len; i++) sum += data[i];
    const mean = sum / len;
    let maxAbs = 0.0001;
    for (let i = 0; i < len; i++) {
      data[i] -= mean;
      const a = Math.abs(data[i]);
      if (a > maxAbs) maxAbs = a;
    }
    const scale = 0.76 / maxAbs;
    for (let i = 0; i < len; i++) {
      data[i] *= scale;
    }
  }

  private createCombustionBuffer(ctx: AudioContext): AudioBuffer {
    const sr = ctx.sampleRate;
    const baseCycleHz = this.baseRpm / 120; // 50 four-stroke cycles/sec at 6000 RPM
    const cycles = 32;
    const cycleSamples = sr / baseCycleHz;
    const totalSamples = Math.round(cycleSamples * cycles);
    const buffer = ctx.createBuffer(1, totalSamples, sr);
    const data = buffer.getChannelData(0);
    const rng = this.createRng(918273);

    const firingsPerCycle = 6; // V6 4-stroke
    const pulseSpan = Math.floor(cycleSamples / firingsPerCycle);
    const attackSamples = Math.max(4, Math.floor(pulseSpan * 0.115));
    const decayTau = pulseSpan * 0.34;
    const headerResHz = 415; // exhaust header resonance inside each blowdown pulse
    const headerHarmHz = 830;

    for (let c = 0; c < cycles; c++) {
      for (let slot = 0; slot < firingsPerCycle; slot++) {
        const timingJitter = (rng() - 0.5) * 0.032;
        const startIdx = Math.floor((c + (slot + timingJitter) / firingsPerCycle) * cycleSamples);
        // V6 dual-bank asymmetry creates authentic 1.5x firing-order growl
        const bankWeight = slot % 2 === 0 ? 1.13 : 0.88;
        const amp = bankWeight * (0.91 + rng() * 0.18);
        const grainSeed = rng() * 0.14;

        const len = Math.floor(pulseSpan * 1.45);
        for (let k = 0; k < len; k++) {
          const idx = ((startIdx + k) % totalSamples + totalSamples) % totalSamples;
          let env = 0;
          if (k < attackSamples) {
            env = Math.sin((k / attackSamples) * (Math.PI * 0.5));
          } else {
            const d = k - attackSamples;
            const res =
              0.72 +
              0.20 * Math.cos((2 * Math.PI * headerResHz * d) / sr) +
              0.08 * Math.cos((2 * Math.PI * headerHarmHz * d) / sr);
            env = Math.exp(-d / decayTau) * res;
          }
          // Smooth cosine tail fade prevents any end-of-pulse step discontinuity
          const tailFade = k > len - 12 ? Math.cos(((k - (len - 12)) / 12) * (Math.PI * 0.5)) : 1;
          const crackle =
            k < pulseSpan * 0.35 ? (rng() * 2 - 1) * grainSeed * Math.exp(-k / (pulseSpan * 0.18)) : 0;
          data[idx] += (env * 0.82 - 0.13 * Math.exp(-k / (pulseSpan * 0.7)) + crackle) * amp * tailFade;
        }
      }
    }

    this.finalizeLoopBuffer(data);
    return buffer;
  }

  private createOverrunBuffer(ctx: AudioContext): AudioBuffer {
    const sr = ctx.sampleRate;
    const baseCycleHz = this.baseRpm / 120;
    const cycles = 32;
    const cycleSamples = sr / baseCycleHz;
    const totalSamples = Math.round(cycleSamples * cycles);
    const buffer = ctx.createBuffer(1, totalSamples, sr);
    const data = buffer.getChannelData(0);
    const rng = this.createRng(445566);

    const firingsPerCycle = 6;
    const pulseSpan = Math.floor(cycleSamples / firingsPerCycle);
    const attackSamples = Math.max(6, Math.floor(pulseSpan * 0.18));
    const decayTau = pulseSpan * 0.6;

    for (let c = 0; c < cycles; c++) {
      // Irregular cylinder-cut overrun pattern (authentic F1 off-throttle burble/growl)
      const cycleBurst = c % 3 === 0 ? 1.18 : c % 5 === 0 ? 0.58 : 0.9;
      for (let slot = 0; slot < firingsPerCycle; slot++) {
        const cylinderCut = rng() < 0.34 ? 0.24 : 1.0 + rng() * 0.34;
        const timingJitter = (rng() - 0.5) * 0.075;
        const startIdx = Math.floor((c + (slot + timingJitter) / firingsPerCycle) * cycleSamples);
        const bankWeight = slot % 2 === 0 ? 1.22 : 0.8;
        const popSpike = rng() < 0.11 ? 1.38 : 1.0;
        const amp = cycleBurst * cylinderCut * bankWeight * popSpike;

        const len = Math.floor(pulseSpan * 2.1);
        for (let k = 0; k < len; k++) {
          const idx = ((startIdx + k) % totalSamples + totalSamples) % totalSamples;
          let env = 0;
          if (k < attackSamples) {
            env = Math.sin((k / attackSamples) * (Math.PI * 0.5));
          } else {
            const d = k - attackSamples;
            const lowThrob = 0.73 + 0.27 * Math.cos((2 * Math.PI * 192 * d) / sr);
            env = Math.exp(-d / decayTau) * lowThrob;
          }
          const tailFade = k > len - 14 ? Math.cos(((k - (len - 14)) / 14) * (Math.PI * 0.5)) : 1;
          const exhaustGrit =
            k < pulseSpan * 0.52 ? (rng() * 2 - 1) * 0.16 * Math.exp(-k / (pulseSpan * 0.24)) : 0;
          data[idx] += (env * 0.88 + exhaustGrit) * amp * tailFade;
        }
      }
    }

    this.finalizeLoopBuffer(data);
    return buffer;
  }

  // Seamless crossfaded noise buffer (eliminates loop-boundary click every 1.8s)
  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 1.8);
    const fadeLen = Math.min(2048, Math.floor(length * 0.08));
    const rawLen = length + fadeLen;
    const raw = new Float32Array(rawLen);
    const rng = this.createRng(773311);
    let lastOut = 0;

    for (let i = 0; i < rawLen; i++) {
      const white = rng() * 2 - 1;
      lastOut = (lastOut + 0.08 * white) / 1.08;
      raw[i] = white * 0.56 + lastOut * 1.25;
    }

    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      if (i < fadeLen) {
        const t = i / fadeLen;
        const wIn = Math.sin(t * Math.PI * 0.5);
        const wOut = Math.cos(t * Math.PI * 0.5);
        data[i] = raw[i] * wIn + raw[length + i] * wOut;
      } else {
        data[i] = raw[i];
      }
    }
    this.finalizeLoopBuffer(data);
    return buffer;
  }

  private cancelPendingSuspend(): void {
    if (this.suspendTimer !== null) {
      window.clearTimeout(this.suspendTimer);
      this.suspendTimer = null;
    }
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if ((!enabled || !this.raceActive) && this.masterGain && this.ctx && !this.lastMasterMuted) {
      this.lastMasterMuted = true;
      this.setParam(this.masterGain.gain, 0, this.ctx.currentTime, 0.025, 0.0001);
    }
  }

  public setRaceActive(active: boolean): void {
    this.raceActive = active;
    if (!active) {
      this.smoothedRpm = 4200;
      this.turboSpool = 0;
      this.overrunMix = 0;
      this.blowOffEnv = 0;
      this.shiftPopEnv = 0;
      this.lastThrottle = 0;
      this.lastRpm = 4200;
      this.lastGear = 1;
      this.lastParamPushMs = 0;
      this.lastPushedActiveThrottle = false;
      this.lastMasterMuted = true;
      this.upshiftCutUntilMs = 0;
      this.lastUpshiftCutAtMs = 0;
      this.downshiftBlipUntilMs = 0;
      this.lastDownshiftBlipAtMs = 0;
      this.overrunCracklePhase = 0;
      this.stop();
    }
  }

  public unlock(): void {
    if (!this.enabled || !this.raceActive) return;
    this.cancelPendingSuspend();
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (!this.started && this.ctx) {
        this.started = true;
        const ctx = this.ctx;

        const combustionBuffer = this.createCombustionBuffer(ctx);
        const overrunBuffer = this.createOverrunBuffer(ctx);
        const noiseBuffer = this.createNoiseBuffer(ctx);

        // === LAYER 1: Shared Phase-Locked V6 Combustion Core ===
        this.combustionSource = ctx.createBufferSource();
        this.combustionSource.buffer = combustionBuffer;
        this.combustionSource.loop = true;
        this.combustionSource.playbackRate.value = 4200 / this.baseRpm;

        this.combustionDriveGain = ctx.createGain();
        this.combustionDriveGain.gain.value = 1.0;

        this.combustionDriveShaper = ctx.createWaveShaper();
        this.combustionDriveShaper.curve = this.createWarmDriveCurve();
        this.combustionDriveShaper.oversample = 'none';

        this.combustionSource.connect(this.combustionDriveGain);
        this.combustionDriveGain.connect(this.combustionDriveShaper);

        // --- LAYER 1A: Low & Mid-RPM Body / Chesty Exhaust Growl ---
        this.lowBodyFilter = ctx.createBiquadFilter();
        this.lowBodyFilter.type = 'peaking';
        this.lowBodyFilter.frequency.value = 180;
        this.lowBodyFilter.Q.value = 1.2;
        this.lowBodyFilter.gain.value = 3.6;

        this.lowCutoffFilter = ctx.createBiquadFilter();
        this.lowCutoffFilter.type = 'lowpass';
        this.lowCutoffFilter.frequency.value = 640;
        this.lowCutoffFilter.Q.value = 0.85;

        this.lowBodyGain = ctx.createGain();
        this.lowBodyGain.gain.value = 0.58;

        this.combustionDriveShaper.connect(this.lowBodyFilter);
        this.lowBodyFilter.connect(this.lowCutoffFilter);
        this.lowCutoffFilter.connect(this.lowBodyGain);

        // --- LAYER 1B: High-RPM Harmonic & Exhaust Scream Layer ---
        this.oscScreamFund = ctx.createOscillator();
        this.oscScreamFund.type = 'triangle';
        this.oscScreamFund.frequency.value = 210;

        this.oscScreamFundGain = ctx.createGain();
        this.oscScreamFundGain.gain.value = 0;

        this.oscScreamHarm = ctx.createOscillator();
        this.oscScreamHarm.type = 'triangle';
        this.oscScreamHarm.frequency.value = 420;

        this.oscScreamHarmGain = ctx.createGain();
        this.oscScreamHarmGain.gain.value = 0;

        this.highFormantFilter = ctx.createBiquadFilter();
        this.highFormantFilter.type = 'peaking';
        this.highFormantFilter.frequency.value = 1040;
        this.highFormantFilter.Q.value = 1.45;
        this.highFormantFilter.gain.value = 3.6;

        this.highCutoffFilter = ctx.createBiquadFilter();
        this.highCutoffFilter.type = 'lowpass';
        this.highCutoffFilter.frequency.value = 2750;
        this.highCutoffFilter.Q.value = 0.75;

        this.highHarmonicGain = ctx.createGain();
        this.highHarmonicGain.gain.value = 0.08;

        this.combustionDriveShaper.connect(this.highFormantFilter);
        this.oscScreamFund.connect(this.oscScreamFundGain);
        this.oscScreamFundGain.connect(this.highFormantFilter);
        this.oscScreamHarm.connect(this.oscScreamHarmGain);
        this.oscScreamHarmGain.connect(this.highFormantFilter);
        this.highFormantFilter.connect(this.highCutoffFilter);
        this.highCutoffFilter.connect(this.highHarmonicGain);

        // === LAYER 1C: Deep Irregular Overrun / Exhaust Retention Loop ===
        this.overrunSource = ctx.createBufferSource();
        this.overrunSource.buffer = overrunBuffer;
        this.overrunSource.loop = true;
        this.overrunSource.playbackRate.value = 4200 / this.baseRpm;

        this.overrunFilter = ctx.createBiquadFilter();
        this.overrunFilter.type = 'lowpass';
        this.overrunFilter.frequency.value = 600;
        this.overrunFilter.Q.value = 1.5;

        this.overrunGain = ctx.createGain();
        this.overrunGain.gain.value = 0;

        this.overrunSource.connect(this.overrunFilter);
        this.overrunFilter.connect(this.overrunGain);

        // === LAYER 2: Carbon Airbox Induction + Aerodynamic Turbo & Blow-Off ===
        this.noiseSource = ctx.createBufferSource();
        this.noiseSource.buffer = noiseBuffer;
        this.noiseSource.loop = true;

        this.airboxFilter = ctx.createBiquadFilter();
        this.airboxFilter.type = 'bandpass';
        this.airboxFilter.frequency.value = 540;
        this.airboxFilter.Q.value = 1.35;

        this.airboxGain = ctx.createGain();
        this.airboxGain.gain.value = 0;

        this.noiseSource.connect(this.airboxFilter);
        this.airboxFilter.connect(this.airboxGain);

        // Aerodynamic turbine whistle (crisp pressurized air + defined core sine)
        this.turboAirFilter = ctx.createBiquadFilter();
        this.turboAirFilter.type = 'bandpass';
        this.turboAirFilter.frequency.value = 2150;
        this.turboAirFilter.Q.value = 7.2;

        this.turboAirGain = ctx.createGain();
        this.turboAirGain.gain.value = 0.88;

        this.oscTurboCore = ctx.createOscillator();
        this.oscTurboCore.type = 'sine';
        this.oscTurboCore.frequency.value = 2150;

        this.turboCoreGain = ctx.createGain();
        this.turboCoreGain.gain.value = 0.34;

        this.turboOutGain = ctx.createGain();
        this.turboOutGain.gain.value = 0;

        this.noiseSource.connect(this.turboAirFilter);
        this.turboAirFilter.connect(this.turboAirGain);
        this.turboAirGain.connect(this.turboOutGain);
        this.oscTurboCore.connect(this.turboCoreGain);
        this.turboCoreGain.connect(this.turboOutGain);

        // Wastegate / lift-off compressed air exhale
        this.blowOffFilter = ctx.createBiquadFilter();
        this.blowOffFilter.type = 'bandpass';
        this.blowOffFilter.frequency.value = 2150;
        this.blowOffFilter.Q.value = 2.7;

        this.blowOffGain = ctx.createGain();
        this.blowOffGain.gain.value = 0;

        this.noiseSource.connect(this.blowOffFilter);
        this.blowOffFilter.connect(this.blowOffGain);

        // Gear-shift exhaust pop & smoothed overrun crackle
        this.shiftPopFilter = ctx.createBiquadFilter();
        this.shiftPopFilter.type = 'bandpass';
        this.shiftPopFilter.frequency.value = 390;
        this.shiftPopFilter.Q.value = 1.9;

        this.shiftPopGain = ctx.createGain();
        this.shiftPopGain.gain.value = 0;

        this.noiseSource.connect(this.shiftPopFilter);
        this.shiftPopFilter.connect(this.shiftPopGain);

        // === LAYER 3: Hybrid Electric MGU-K Drive & Braking Regen ===
        this.oscHybrid = ctx.createOscillator();
        this.oscHybrid.type = 'sine';
        this.oscHybrid.frequency.value = 820;

        this.oscHybridHarm = ctx.createOscillator();
        this.oscHybridHarm.type = 'triangle';
        this.oscHybridHarm.frequency.value = 1640;

        this.hybridHarmGain = ctx.createGain();
        this.hybridHarmGain.gain.value = 0.17;

        this.hybridFilter = ctx.createBiquadFilter();
        this.hybridFilter.type = 'bandpass';
        this.hybridFilter.frequency.value = 1220;
        this.hybridFilter.Q.value = 0.9;

        this.hybridGain = ctx.createGain();
        this.hybridGain.gain.value = 0;

        this.oscHybrid.connect(this.hybridFilter);
        this.oscHybridHarm.connect(this.hybridHarmGain);
        this.hybridHarmGain.connect(this.hybridFilter);
        this.hybridFilter.connect(this.hybridGain);

        // === MOBILE-SAFE OUTPUT STAGE (Clean Headroom, Zero Phone-Speaker Clipping) ===
        this.speakerHpFilter = ctx.createBiquadFilter();
        this.speakerHpFilter.type = 'highpass';
        this.speakerHpFilter.frequency.value = 96;
        this.speakerHpFilter.Q.value = 0.707;

        this.masterGain = ctx.createGain();
        this.masterGain.gain.value = 0;

        this.compressor = ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -14;
        this.compressor.knee.value = 11;
        this.compressor.ratio.value = 6.5;
        this.compressor.attack.value = 0.0025;
        this.compressor.release.value = 0.085;

        this.lowBodyGain.connect(this.speakerHpFilter);
        this.highHarmonicGain.connect(this.speakerHpFilter);
        this.overrunGain.connect(this.speakerHpFilter);
        this.airboxGain.connect(this.speakerHpFilter);
        this.turboOutGain.connect(this.speakerHpFilter);
        this.blowOffGain.connect(this.speakerHpFilter);
        this.shiftPopGain.connect(this.speakerHpFilter);
        this.hybridGain.connect(this.speakerHpFilter);

        this.speakerHpFilter.connect(this.masterGain);
        this.masterGain.connect(this.compressor);
        this.compressor.connect(ctx.destination);

        this.combustionSource.start();
        this.oscScreamFund.start();
        this.oscScreamHarm.start();
        this.overrunSource.start();
        this.noiseSource.start();
        this.oscTurboCore.start();
        this.oscHybrid.start();
        this.oscHybridHarm.start();
      }
    } catch {
      // Ignore Web Audio initialization errors on restricted browsers
    }
  }

  public updateEngine(
    rpm: number,
    throttle: number,
    active: boolean,
    gear = 1,
    braking = false,
    speedNorm?: number
  ): void {
    if (
      !this.ctx ||
      !this.combustionSource ||
      !this.overrunSource ||
      !this.combustionDriveGain ||
      !this.lowBodyFilter ||
      !this.lowCutoffFilter ||
      !this.lowBodyGain ||
      !this.oscScreamFund ||
      !this.oscScreamFundGain ||
      !this.oscScreamHarm ||
      !this.oscScreamHarmGain ||
      !this.highFormantFilter ||
      !this.highCutoffFilter ||
      !this.highHarmonicGain ||
      !this.overrunFilter ||
      !this.overrunGain ||
      !this.airboxFilter ||
      !this.airboxGain ||
      !this.oscTurboCore ||
      !this.turboAirFilter ||
      !this.turboOutGain ||
      !this.blowOffFilter ||
      !this.blowOffGain ||
      !this.shiftPopFilter ||
      !this.shiftPopGain ||
      !this.oscHybrid ||
      !this.oscHybridHarm ||
      !this.hybridHarmGain ||
      !this.hybridFilter ||
      !this.hybridGain ||
      !this.masterGain
    ) {
      return;
    }

    if (!this.enabled || !this.raceActive || !active) {
      if (!this.lastMasterMuted) {
        this.lastMasterMuted = true;
        this.setParam(this.masterGain.gain, 0, this.ctx.currentTime, 0.032, 0.0001);
      }
      this.turboSpool = 0;
      this.overrunMix = 0;
      this.blowOffEnv = 0;
      this.shiftPopEnv = 0;
      this.overrunCracklePhase = 0;
      return;
    }

    this.cancelPendingSuspend();
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    const nowMs = performance.now();
    const clampedThrottle = Math.max(0, Math.min(1, throttle));
    const throttleActive = clampedThrottle > 0.2;
    const inTransition =
      nowMs < this.upshiftCutUntilMs || nowMs < this.downshiftBlipUntilMs;

    if (
      !this.lastMasterMuted &&
      gear === this.lastGear &&
      throttleActive === this.lastPushedActiveThrottle &&
      !inTransition &&
      nowMs - this.lastParamPushMs < 28
    ) {
      return;
    }
    this.lastParamPushMs = nowMs;
    this.lastPushedActiveThrottle = throttleActive;
    this.lastMasterMuted = false;

    const dt =
      this.lastUpdateMs > 0
        ? Math.min(0.08, Math.max(0.001, (nowMs - this.lastUpdateMs) / 1000))
        : 0.016;
    this.lastUpdateMs = nowMs;

    const now = this.ctx.currentTime;

    // Smooth raw RPM input so sudden step targets (e.g. countdown grid revving) rise & fall organically
    const clampedTargetRpm = Math.max(3600, Math.min(13800, rpm));
    const rpmFollowRate =
      gear !== this.lastGear
        ? 45
        : clampedTargetRpm > this.smoothedRpm
          ? 14.5
          : 9.8;
    this.smoothedRpm +=
      (clampedTargetRpm - this.smoothedRpm) * (1 - Math.exp(-rpmFollowRate * dt));

    // === 1. Crisp Gear Shifts (Ignition Cut + Pop on Upshift, Throttle Blip on Downshift) ===
    if (
      gear > this.lastGear &&
      clampedThrottle > 0.24 &&
      nowMs - this.lastUpshiftCutAtMs > 350
    ) {
      this.lastUpshiftCutAtMs = nowMs;
      this.upshiftCutUntilMs = nowMs + 64;
      this.shiftPopEnv = Math.max(this.shiftPopEnv, 0.85);
    } else if (
      gear < this.lastGear &&
      clampedThrottle < 0.3 &&
      this.smoothedRpm > 4200 &&
      nowMs - this.lastDownshiftBlipAtMs > 200
    ) {
      this.lastDownshiftBlipAtMs = nowMs;
      this.downshiftBlipStartMs = nowMs;
      this.downshiftBlipUntilMs = nowMs + 170;
      this.shiftPopEnv = Math.max(this.shiftPopEnv, 0.65);
    }
    this.lastGear = gear;

    // Lift-off turbo wastegate / blow-off exhale
    if (this.lastThrottle > 0.38 && clampedThrottle < 0.2 && this.turboSpool > 0.16) {
      this.blowOffEnv = Math.min(1, 0.44 + this.turboSpool * 0.62);
    }
    this.lastThrottle = clampedThrottle;
    this.blowOffEnv *= Math.exp(-5.4 * dt);
    this.shiftPopEnv *= Math.exp(-20 * dt);

    const inUpshiftCut = nowMs < this.upshiftCutUntilMs;
    let blipBoost = 0;
    if (nowMs < this.downshiftBlipUntilMs) {
      const blipAge = (nowMs - this.downshiftBlipStartMs) / 170;
      blipBoost =
        Math.sin(Math.min(1, blipAge * 4.2) * (Math.PI * 0.5)) *
        Math.exp(-blipAge * 2.65);
    }

    const rpmSlope = (this.smoothedRpm - this.lastRpm) / dt;
    this.lastRpm = this.smoothedRpm;

    const effectiveRpm = Math.max(3600, Math.min(14000, this.smoothedRpm + blipBoost * 2700));
    const normRpm = Math.max(0, Math.min(1, (effectiveRpm - 3800) / 8900));
    const drivetrainProgress =
      typeof speedNorm === 'number'
        ? Math.max(0, Math.min(1, speedNorm))
        : Math.max(0, Math.min(1, (gear - 1 + normRpm) / 8));

    // === 2. Overrun & Turbo Boost Envelopes ===
    const isOffThrottleDecel =
      clampedThrottle < 0.2 && (braking || rpmSlope < -110 || this.smoothedRpm > 4750);
    const targetOverrun = isOffThrottleDecel ? Math.min(1, 0.58 + normRpm * 0.42) : 0;
    const overrunRate = targetOverrun > this.overrunMix ? 14 : 17;
    this.overrunMix += (targetOverrun - this.overrunMix) * (1 - Math.exp(-overrunRate * dt));

    const targetSpool =
      clampedThrottle > 0.2
        ? Math.min(1, 0.22 + normRpm * (0.38 + clampedThrottle * 0.4))
        : Math.max(0, normRpm * 0.14);
    const spoolRate = targetSpool > this.turboSpool ? 4.8 : 3.0;
    this.turboSpool += (targetSpool - this.turboSpool) * (1 - Math.exp(-spoolRate * dt));

    // === 3. Synchronized RPM Pitch Tracking Across Combustion, Scream & Overrun ===
    const rate = Math.max(0.55, Math.min(2.45, effectiveRpm / this.baseRpm));
    const rateTau = inUpshiftCut || blipBoost > 0.08 ? 0.01 : 0.018;
    this.setParam(this.combustionSource.playbackRate, rate, now, rateTau, 0.0012);
    this.setParam(this.overrunSource.playbackRate, rate * 0.96, now, rateTau, 0.0012);

    // Phase-locked V6 firing-order fundamental (6th order) + upper harmonic (12th order scream)
    const firingHz = effectiveRpm / 20;
    this.setParam(this.oscScreamFund.frequency, firingHz, now, rateTau, 1.0);
    this.setParam(this.oscScreamHarm.frequency, firingHz * 2.0, now, rateTau, 1.5);

    // === 4. Smooth Crossfade Between Low-Mid Body & High-RPM Harmonic Scream ===
    const driveAmount =
      0.88 + clampedThrottle * 0.52 + normRpm * 0.24 + blipBoost * 0.34 - this.overrunMix * 0.2;
    this.setParam(this.combustionDriveGain.gain, Math.max(0.74, driveAmount), now, 0.026, 0.005);

    // Smooth crossfade weights: low-mid dominant at low/mid RPM; mid/high harmonic scream blooms smoothly
    const midPresence = this.smoothstep(0.14, 0.72, normRpm);
    const highPresence = this.smoothstep(0.26, 0.96, normRpm);
    const lowBodyWeight = 1.0 - 0.36 * this.smoothstep(0.46, 1.0, normRpm);
    const cutGainScale = inUpshiftCut ? 0.12 : 1.0;

    // Layer 1A: Low-Mid Body / Chesty Growl
    const bodyFreq = 162 + normRpm * 155 - this.overrunMix * 24;
    this.setParam(this.lowBodyFilter.frequency, bodyFreq, now, 0.04, 2);
    this.setParam(this.lowBodyFilter.gain, 3.2 + this.overrunMix * 1.8, now, 0.04, 0.08);
    this.setParam(
      this.lowCutoffFilter.frequency,
      620 + normRpm * 520 + clampedThrottle * 280 - this.overrunMix * 150,
      now,
      0.03,
      4
    );
    const lowBodyLevel =
      (0.39 + clampedThrottle * 0.22 + blipBoost * 0.25) *
      lowBodyWeight *
      (1 - this.overrunMix * 0.42) *
      cutGainScale;
    this.setParam(this.lowBodyGain.gain, lowBodyLevel, now, inUpshiftCut ? 0.008 : 0.02, 0.002);

    // Layer 1B: Mid/High-RPM Modern F1 Harmonic Scream
    const highFormantFreq = 760 + normRpm * 1160 + clampedThrottle * 180 + blipBoost * 260;
    this.setParam(this.highFormantFilter.frequency, highFormantFreq, now, 0.03, 5);
    this.setParam(
      this.highFormantFilter.gain,
      2.2 + highPresence * 2.6 + clampedThrottle * 1.5 + blipBoost * 1.2,
      now,
      0.03,
      0.08
    );
    this.setParam(
      this.highCutoffFilter.frequency,
      2150 + normRpm * 2150 + clampedThrottle * 360,
      now,
      0.03,
      8
    );

    const fundToneMix =
      midPresence * (0.042 + clampedThrottle * 0.052 + blipBoost * 0.045) * (1 - this.overrunMix * 0.62);
    const screamToneMix =
      highPresence * (0.052 + clampedThrottle * 0.064 + blipBoost * 0.048) * (1 - this.overrunMix * 0.65);
    this.setParam(this.oscScreamFundGain.gain, fundToneMix, now, 0.024, 0.001);
    this.setParam(this.oscScreamHarmGain.gain, screamToneMix, now, 0.024, 0.001);

    const highHarmLevel =
      (0.11 + highPresence * (0.36 + clampedThrottle * 0.24) + blipBoost * 0.27) *
      (1 - this.overrunMix * 0.56) *
      cutGainScale;
    this.setParam(this.highHarmonicGain.gain, highHarmLevel, now, inUpshiftCut ? 0.008 : 0.02, 0.002);

    // Layer 1C: Deep Irregular Overrun / Exhaust Retention
    this.setParam(
      this.overrunFilter.frequency,
      460 + normRpm * 390 + blipBoost * 500,
      now,
      0.026,
      4
    );
    const overrunLevel =
      this.overrunMix * (0.64 + (braking ? 0.2 : 0)) * (1 - blipBoost * 0.22);
    this.setParam(this.overrunGain.gain, overrunLevel, now, 0.026, 0.002);

    // === 5. Carbon Airbox, High-Definition Turbo Whistle, Blow-Off & Exhaust Crackle ===
    this.setParam(
      this.airboxFilter.frequency,
      440 + normRpm * 690 + clampedThrottle * 280,
      now,
      0.03,
      5
    );
    const airboxLevel =
      (0.026 + clampedThrottle * 0.072 + normRpm * 0.034 + blipBoost * 0.05) *
      (inUpshiftCut ? 0.34 : 1);
    this.setParam(this.airboxGain.gain, airboxLevel, now, 0.024, 0.001);

    const turboFreq = 1950 + this.turboSpool * 2300;
    this.setParam(this.turboAirFilter.frequency, turboFreq, now, 0.028, 8);
    this.setParam(this.oscTurboCore.frequency, turboFreq, now, 0.028, 8);

    const turboLevel =
      Math.pow(Math.max(0, this.turboSpool), 0.96) *
      (0.088 + clampedThrottle * 0.21) *
      (1 - this.overrunMix * 0.52) *
      (inUpshiftCut ? 0.74 : 1);
    this.setParam(this.turboOutGain.gain, turboLevel, now, 0.026, 0.0015);

    const blowWave = 0.78 + 0.22 * Math.sin(nowMs * 0.115);
    this.setParam(this.blowOffFilter.frequency, 1380 + this.blowOffEnv * 1650, now, 0.02, 8);
    this.setParam(this.blowOffGain.gain, this.blowOffEnv * 0.225 * blowWave, now, 0.014, 0.0015);

    // Smoothed exhaust crackle pulses during high-RPM lift-off / downshift
    let crackleLevel = 0;
    if (this.overrunMix > 0.45 && this.smoothedRpm > 5000) {
      this.overrunCracklePhase += dt * (17 + normRpm * 22);
      const pulse =
        Math.sin(this.overrunCracklePhase * 6.28318) *
        Math.sin(this.overrunCracklePhase * 11.7);
      if (pulse > 0.58) {
        const shaped = Math.pow((pulse - 0.58) / 0.42, 1.45);
        crackleLevel = shaped * 0.076 * this.overrunMix;
      }
    }
    this.setParam(
      this.shiftPopFilter.frequency,
      crackleLevel > 0 ? 510 + normRpm * 240 : 380,
      now,
      0.018,
      6
    );
    this.setParam(
      this.shiftPopGain.gain,
      Math.max(this.shiftPopEnv * 0.135, crackleLevel),
      now,
      0.012,
      0.0015
    );

    // === 6. Reinforced Hybrid Electric MGU-K Deploy & Braking Regen ===
    const isRegen = braking || this.overrunMix > 0.3;
    const hybridFreq = isRegen
      ? 640 + drivetrainProgress * 1080 + blipBoost * 90
      : 820 + drivetrainProgress * 1340 + normRpm * 260;
    this.setParam(this.oscHybrid.frequency, hybridFreq, now, 0.024, 4);
    this.setParam(this.oscHybridHarm.frequency, hybridFreq * 2.0, now, 0.024, 8);
    this.setParam(
      this.hybridFilter.frequency,
      isRegen ? hybridFreq * 0.96 : hybridFreq * 1.1,
      now,
      0.028,
      5
    );
    this.setParam(this.hybridHarmGain.gain, isRegen ? 0.28 : 0.17, now, 0.028, 0.005);

    const hybridDeploy =
      clampedThrottle > 0.2 ? 0.092 + clampedThrottle * 0.115 + normRpm * 0.045 : 0;
    const hybridRegen = isRegen
      ? (braking ? 0.22 : 0.125) * (0.38 + drivetrainProgress * 0.62)
      : 0;
    const hybridLevel = Math.max(hybridDeploy, hybridRegen) * (inUpshiftCut ? 0.68 : 1);
    this.setParam(this.hybridGain.gain, hybridLevel, now, 0.022, 0.0015);

    // === 7. Clean Mobile-Balanced Master Volume (Zero Distortion / Clipping) ===
    const masterLevel =
      (0.145 +
        clampedThrottle * 0.062 +
        normRpm * 0.036 +
        this.overrunMix * 0.03 +
        blipBoost * 0.044) *
      (inUpshiftCut ? 0.56 : 1);
    this.setParam(this.masterGain.gain, masterLevel, now, inUpshiftCut ? 0.009 : 0.022, 0.0015);
  }

  public playLightBeep(highPitch = false): void {
    if (!this.enabled || !this.raceActive) return;
    this.unlock();
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const dur = highPitch ? 0.35 : 0.18;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = highPitch ? 880 : 440;
      // Smooth 8ms fade-in avoids oscillator start click
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.078, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);
      osc.connect(gain);
      gain.connect(this.compressor ?? this.ctx.destination);
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };
      osc.start(now);
      osc.stop(now + dur + 0.015);
    } catch {
      // Ignore audio scheduling errors
    }
  }

  public stop(): void {
    this.cancelPendingSuspend();
    if (this.masterGain && this.ctx) {
      try {
        this.lastMasterMuted = true;
        this.setParam(this.masterGain.gain, 0, this.ctx.currentTime, 0.014, 0.0001);
      } catch {
        // Ignore
      }
    }
    if (this.ctx && this.ctx.state === 'running') {
      this.suspendTimer = window.setTimeout(() => {
        this.suspendTimer = null;
        if (this.ctx && this.ctx.state === 'running' && this.lastMasterMuted) {
          this.ctx.suspend().catch(() => {});
        }
      }, 75);
    }
  }
}

export const raceAudio = new RaceAudioEngine();
