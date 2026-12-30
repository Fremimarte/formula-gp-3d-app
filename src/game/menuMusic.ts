// Procedural motorsport paddock menu music pre-rendered once into a seamless stereo AudioBuffer.
// Plays on a single looping AudioBufferSourceNode on the browser's dedicated audio thread so
// WebGL/UI FPS drops or main-thread load never cause glitches, stutters, or false-contact clicks.

interface ChordBar {
  bass: number;
  pad: number[];
  arp: number[];
  leadNote: number | null;
}

// 8-bar atmospheric + energetic F1 broadcast progression (~116 BPM)
const PROGRESSION: ChordBar[] = [
  {
    bass: 73.42, // D2
    pad: [146.83, 174.61, 220.0, 329.63], // Dm9
    arp: [293.66, 349.23, 440.0, 523.25, 659.25],
    leadNote: 587.33, // D5
  },
  {
    bass: 58.27, // Bb1
    pad: [116.54, 174.61, 220.0, 293.66], // BbMaj7
    arp: [233.08, 293.66, 349.23, 440.0, 587.33],
    leadNote: 523.25, // C5
  },
  {
    bass: 65.41, // C2
    pad: [130.81, 196.0, 220.0, 329.63], // C6
    arp: [261.63, 329.63, 392.0, 440.0, 659.25],
    leadNote: 659.25, // E5
  },
  {
    bass: 55.0, // A1
    pad: [110.0, 164.81, 196.0, 293.66], // Am11
    arp: [220.0, 261.63, 329.63, 392.0, 523.25],
    leadNote: 440.0, // A4
  },
  {
    bass: 98.0, // G2
    pad: [146.83, 196.0, 233.08, 349.23], // Gm7
    arp: [293.66, 349.23, 466.16, 587.33, 698.46],
    leadNote: 698.46, // F5
  },
  {
    bass: 73.42, // D2
    pad: [146.83, 220.0, 261.63, 329.63], // Dm9
    arp: [293.66, 349.23, 440.0, 523.25, 659.25],
    leadNote: 659.25, // E5
  },
  {
    bass: 58.27, // Bb1
    pad: [116.54, 174.61, 233.08, 293.66], // BbMaj7
    arp: [233.08, 293.66, 349.23, 466.16, 587.33],
    leadNote: 587.33, // D5
  },
  {
    bass: 55.0, // A1
    pad: [110.0, 164.81, 220.0, 293.66], // A7sus4
    arp: [220.0, 293.66, 329.63, 440.0, 587.33],
    leadNote: 523.25, // C5
  },
];

// 16-step per bar melodic arp index pattern (-1 = rest)
const ARP_PATTERN = [0, -1, 2, -1, 4, -1, 2, 1, 3, -1, 2, -1, 4, -1, 3, 1];
// 16-step driving motorsport bass pulse (0 = rest, >0 = accent)
const BASS_PATTERN = [1.0, 0, 0.55, 0.8, 0, 0, 0.85, 0, 0.95, 0, 0.65, 0, 0.85, 0, 0.6, 0.45];

const STEP_DURATION_S = 60 / 116 / 4; // ~129.31ms per 16th note at 116 BPM
const STEPS_PER_BAR = 16;
const TOTAL_BARS = PROGRESSION.length;
const LOOP_DURATION_S = STEP_DURATION_S * STEPS_PER_BAR * TOTAL_BARS; // ~16.55s seamless loop
const TAIL_DURATION_S = 1.65;

// Louder, fuller full-scale gain at 100% user volume without clipping
const BASE_MAX_GAIN = 1.0;

export class MenuMusicEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sourceNode: AudioBufferSourceNode | null = null;
  private loopBuffer: AudioBuffer | null = null;
  private buildBufferPromise: Promise<AudioBuffer | null> | null = null;

  private suspendTimeout: number | null = null;
  private playbackToken = 0;

  private enabled = true;
  private active = false;
  private volume = 1.0; // 0..1 user-controlled music volume
  private isPlaying = false;
  private listenersAttached = false;

  private ensureContext(): boolean {
    if (this.ctx && this.masterGain && this.musicBus) {
      return true;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;

    const ctx = new AudioCtx();

    const musicBus = ctx.createGain();
    musicBus.gain.value = 1.35;

    // Transparent safety limiter prevents harsh clipping even at 100% volume
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -1.5;
    compressor.knee.value = 6;
    compressor.ratio.value = 12;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.12;

    const masterGain = ctx.createGain();
    masterGain.gain.value = 0;

    musicBus.connect(compressor);
    compressor.connect(masterGain);
    masterGain.connect(ctx.destination);

    this.ctx = ctx;
    this.musicBus = musicBus;
    this.masterGain = masterGain;
    this.attachLifecycleListeners();
    return true;
  }

  private attachLifecycleListeners(): void {
    if (this.listenersAttached || typeof document === 'undefined') return;
    this.listenersAttached = true;

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.fadeOutAndPause(0.1);
      } else if (this.shouldPlay()) {
        void this.startOrUpdatePlayback();
      }
    });
  }

  private getTargetGain(): number {
    if (!this.shouldPlay()) return 0;
    return Math.max(0, Math.min(1, this.volume)) * BASE_MAX_GAIN;
  }

  private shouldPlay(): boolean {
    const hidden = typeof document !== 'undefined' && document.hidden;
    return this.enabled && this.active && this.volume > 0.005 && !hidden;
  }

  public setEnabled(enabled: boolean): void {
    if (this.enabled === enabled) return;
    this.enabled = enabled;
    if (this.shouldPlay()) {
      void this.startOrUpdatePlayback();
    } else {
      this.fadeOutAndPause(0.12);
    }
  }

  public setVolume(volume: number): void {
    const clamped = Number.isFinite(volume) ? Math.max(0, Math.min(1, volume)) : 1.0;
    if (Math.abs(this.volume - clamped) < 0.001) return;
    this.volume = clamped;

    if (!this.shouldPlay()) {
      this.fadeOutAndPause(0.08);
      return;
    }

    // Smooth responsive gain ramp if already streaming, or start cleanly from 0% -> >0%
    if (this.isPlaying && this.ctx && this.ctx.state === 'running') {
      this.rampGainTo(this.getTargetGain(), 0.06);
    } else {
      void this.startOrUpdatePlayback();
    }
  }

  public setActive(active: boolean): void {
    if (this.active === active) return;
    this.active = active;
    if (this.shouldPlay()) {
      void this.startOrUpdatePlayback();
    } else {
      this.fadeOutAndPause(0.14);
    }
  }

  public unlock(): void {
    if (!this.shouldPlay()) return;
    if (this.isPlaying && this.ctx && this.ctx.state === 'running' && this.sourceNode) {
      return;
    }
    void this.startOrUpdatePlayback();
  }

  public stop(): void {
    this.active = false;
    this.fadeOutAndPause(0.14);
  }

  private rampGainTo(targetGain: number, durationSec: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const param = this.masterGain.gain as AudioParam & {
      cancelAndHoldAtTime?: (cancelTime: number) => AudioParam;
    };

    try {
      if (typeof param.cancelAndHoldAtTime === 'function') {
        param.cancelAndHoldAtTime(now);
      } else {
        const cur = param.value;
        param.cancelScheduledValues(now);
        param.setValueAtTime(cur, now);
      }
    } catch {
      const cur = param.value;
      param.cancelScheduledValues(now);
      param.setValueAtTime(cur, now);
    }

    param.linearRampToValueAtTime(targetGain, now + Math.max(0.01, durationSec));
  }

  private async ensureLoopBuffer(sampleRate: number): Promise<AudioBuffer | null> {
    if (this.loopBuffer) return this.loopBuffer;
    if (this.buildBufferPromise) return this.buildBufferPromise;

    this.buildBufferPromise = this.renderSeamlessLoopBuffer(sampleRate)
      .then((buf) => {
        if (buf) this.loopBuffer = buf;
        return buf;
      })
      .catch(() => null);

    return this.buildBufferPromise;
  }

  private async renderSeamlessLoopBuffer(sampleRate: number): Promise<AudioBuffer | null> {
    const OfflineCtx =
      window.OfflineAudioContext ||
      (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext })
        .webkitOfflineAudioContext;

    const loopFrames = Math.round(LOOP_DURATION_S * sampleRate);
    const tailFrames = Math.round(TAIL_DURATION_S * sampleRate);
    const totalFrames = loopFrames + tailFrames;

    if (!OfflineCtx) {
      return this.renderFallbackBuffer(sampleRate, loopFrames);
    }

    const off = new OfflineCtx(2, totalFrames, sampleRate);

    const masterFilter = off.createBiquadFilter();
    masterFilter.type = 'lowpass';
    masterFilter.frequency.value = 3600;
    masterFilter.Q.value = 0.5;
    masterFilter.connect(off.destination);

    // Stereo ping-pong dotted-8th echo for wide paddock atmosphere
    const delayLeft = off.createDelay(1.0);
    delayLeft.delayTime.value = STEP_DURATION_S * 3;
    const delayRight = off.createDelay(1.0);
    delayRight.delayTime.value = STEP_DURATION_S * 4.5;

    const fbLeft = off.createGain();
    fbLeft.gain.value = 0.25;
    const fbRight = off.createGain();
    fbRight.gain.value = 0.22;

    const echoFilter = off.createBiquadFilter();
    echoFilter.type = 'lowpass';
    echoFilter.frequency.value = 1750;

    const merger = off.createChannelMerger(2);
    const delaySend = off.createGain();
    delaySend.gain.value = 0.28;

    delaySend.connect(delayLeft);
    delaySend.connect(delayRight);
    delayLeft.connect(fbLeft);
    fbLeft.connect(delayRight);
    delayRight.connect(fbRight);
    fbRight.connect(delayLeft);

    delayLeft.connect(merger, 0, 0);
    delayRight.connect(merger, 0, 1);
    merger.connect(echoFilter);
    echoFilter.connect(masterFilter);

    // Pre-generate crisp soft-air noise buffer and shared filter bus for percussive groove
    const noiseLen = Math.floor(sampleRate * 0.2);
    const noiseBuf = off.createBuffer(1, noiseLen, sampleRate);
    const noiseData = noiseBuf.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) {
      noiseData[i] = Math.random() * 2 - 1;
    }

    const hatHp = off.createBiquadFilter();
    hatHp.type = 'highpass';
    hatHp.frequency.value = 5200;
    const hatLp = off.createBiquadFilter();
    hatLp.type = 'lowpass';
    hatLp.frequency.value = 9200;
    hatHp.connect(hatLp);
    hatLp.connect(masterFilter);

    for (let barIdx = 0; barIdx < TOTAL_BARS; barIdx++) {
      const chord = PROGRESSION[barIdx];
      const barTime = barIdx * STEPS_PER_BAR * STEP_DURATION_S;
      const barDur = STEPS_PER_BAR * STEP_DURATION_S;

      // 1. Lush Stereo Pad
      this.scheduleOfflinePad(off, masterFilter, chord.pad, barTime, barDur);

      // 2. Subtle Cinematic Lead Accent on Beats 1 & 3 of Alternate Bars
      if (chord.leadNote !== null) {
        this.scheduleOfflineLead(
          off,
          masterFilter,
          delaySend,
          chord.leadNote,
          barTime + STEP_DURATION_S * 2,
          STEP_DURATION_S * 7
        );
      }

      // 3. 16th-note groove: Punchy Sub/Mid Bass, Arpeggio, Kick & Air Hats
      for (let step = 0; step < STEPS_PER_BAR; step++) {
        const t = barTime + step * STEP_DURATION_S;

        const bassVel = BASS_PATTERN[step];
        if (bassVel > 0) {
          this.scheduleOfflineBass(off, masterFilter, chord.bass, t, bassVel);
        }

        const arpIdx = ARP_PATTERN[step];
        if (arpIdx >= 0 && arpIdx < chord.arp.length) {
          const pan = step % 4 === 0 ? -0.22 : 0.22;
          this.scheduleOfflineArp(off, masterFilter, delaySend, chord.arp[arpIdx], t, pan);
        }

        // Clean warm low-end pulse on beats 1 and 3
        if (step === 0 || step === 8) {
          this.scheduleOfflinePulseKick(off, masterFilter, t);
        }

        // Crisp air shaker on off-beats
        if (step % 2 === 1) {
          const accent = step % 4 === 2 ? 1.0 : 0.55;
          this.scheduleOfflineHat(off, hatHp, noiseBuf, t, accent);
        }
      }
    }

    const rendered = await off.startRendering();
    if (!this.ctx) return null;

    // Overlap-add fold tail back onto head for mathematical 0-click looping, then peak-normalize
    const loopBuf = this.ctx.createBuffer(2, loopFrames, sampleRate);
    let maxPeak = 0.001;

    for (let ch = 0; ch < 2; ch++) {
      const src = rendered.getChannelData(ch);
      const dst = loopBuf.getChannelData(ch);
      for (let i = 0; i < loopFrames; i++) {
        dst[i] = src[i];
      }
      for (let i = 0; i < tailFrames && i < loopFrames; i++) {
        dst[i] += src[loopFrames + i];
      }
      for (let i = 0; i < loopFrames; i++) {
        const a = Math.abs(dst[i]);
        if (a > maxPeak) maxPeak = a;
      }
    }

    // Soft musical saturation lifts average loudness cleanly while clamping peaks strictly below 0 dBFS
    const drive = 2.25;
    const normTanh = Math.tanh(drive);
    const targetPeak = 0.96;
    for (let ch = 0; ch < 2; ch++) {
      const dst = loopBuf.getChannelData(ch);
      for (let i = 0; i < loopFrames; i++) {
        dst[i] = (Math.tanh((dst[i] / maxPeak) * drive) / normTanh) * targetPeak;
      }
    }

    return loopBuf;
  }

  private renderFallbackBuffer(sampleRate: number, loopFrames: number): AudioBuffer | null {
    if (!this.ctx) return null;
    const buf = this.ctx.createBuffer(2, loopFrames, sampleRate);
    const dur = loopFrames / sampleRate;
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < loopFrames; i++) {
        const t = i / sampleRate;
        const barIdx = Math.floor((t / dur) * TOTAL_BARS) % TOTAL_BARS;
        const bassFreq = PROGRESSION[barIdx].bass;
        const env = 0.5 + 0.5 * Math.sin((2 * Math.PI * t) / (STEP_DURATION_S * 4));
        data[i] =
          (Math.sin(2 * Math.PI * bassFreq * t) * 0.45 +
            Math.sin(2 * Math.PI * bassFreq * 2 * t) * 0.24) *
          env;
      }
    }
    return buf;
  }

  private scheduleOfflinePad(
    off: OfflineAudioContext,
    dest: AudioNode,
    freqs: number[],
    time: number,
    duration: number
  ): void {
    const filter = off.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(760, time);
    filter.frequency.linearRampToValueAtTime(1420, time + duration * 0.52);
    filter.frequency.linearRampToValueAtTime(740, time + duration);

    const env = off.createGain();
    const peak = 0.34 / freqs.length;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peak, time + 0.32);
    env.gain.setValueAtTime(peak * 0.92, time + duration - 0.3);
    env.gain.linearRampToValueAtTime(0.0001, time + duration + 0.16);

    filter.connect(env);
    env.connect(dest);

    for (let i = 0; i < freqs.length; i++) {
      const osc = off.createOscillator();
      osc.type = i % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freqs[i], time);
      osc.detune.setValueAtTime(i % 2 === 0 ? -7 : 7, time);

      if (typeof off.createStereoPanner === 'function') {
        const panner = off.createStereoPanner();
        panner.pan.value = i % 2 === 0 ? -0.35 : 0.35;
        osc.connect(panner);
        panner.connect(filter);
      } else {
        osc.connect(filter);
      }

      osc.start(time);
      osc.stop(time + duration + 0.2);
    }
  }

  private scheduleOfflineBass(
    off: OfflineAudioContext,
    dest: AudioNode,
    freq: number,
    time: number,
    velocity: number
  ): void {
    const sub = off.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(freq, time);

    const punch = off.createOscillator();
    punch.type = 'sawtooth';
    punch.frequency.setValueAtTime(freq * 2, time);

    const punchGain = off.createGain();
    punchGain.gain.value = 0.48;

    const filter = off.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 1.4;
    filter.frequency.setValueAtTime(720, time);
    filter.frequency.exponentialRampToValueAtTime(190, time + 0.16);

    const env = off.createGain();
    const peak = 0.44 * velocity;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peak, time + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.21);

    sub.connect(filter);
    punch.connect(punchGain);
    punchGain.connect(filter);
    filter.connect(env);
    env.connect(dest);

    sub.start(time);
    punch.start(time);
    sub.stop(time + 0.23);
    punch.stop(time + 0.23);
  }

  private scheduleOfflineArp(
    off: OfflineAudioContext,
    dest: AudioNode,
    delaySend: AudioNode,
    freq: number,
    time: number,
    panValue: number
  ): void {
    const osc = off.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);

    const bell = off.createOscillator();
    bell.type = 'sine';
    bell.frequency.setValueAtTime(freq * 2, time);

    const bellGain = off.createGain();
    bellGain.gain.value = 0.24;

    const env = off.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(0.2, time + 0.009);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.26);

    osc.connect(env);
    bell.connect(bellGain);
    bellGain.connect(env);

    if (typeof off.createStereoPanner === 'function') {
      const panner = off.createStereoPanner();
      panner.pan.value = panValue;
      env.connect(panner);
      panner.connect(dest);
    } else {
      env.connect(dest);
    }
    env.connect(delaySend);

    osc.start(time);
    bell.start(time);
    osc.stop(time + 0.28);
    bell.stop(time + 0.28);
  }

  private scheduleOfflineLead(
    off: OfflineAudioContext,
    dest: AudioNode,
    delaySend: AudioNode,
    freq: number,
    time: number,
    duration: number
  ): void {
    const osc = off.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);

    const overtone = off.createOscillator();
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq, time);
    overtone.detune.value = 5;

    const env = off.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(0.11, time + 0.08);
    env.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(env);
    overtone.connect(env);
    env.connect(dest);
    env.connect(delaySend);

    osc.start(time);
    overtone.start(time);
    osc.stop(time + duration + 0.05);
    overtone.stop(time + duration + 0.05);
  }

  private scheduleOfflinePulseKick(off: OfflineAudioContext, dest: AudioNode, time: number): void {
    const osc = off.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(108, time);
    osc.frequency.exponentialRampToValueAtTime(44, time + 0.095);

    const env = off.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(0.34, time + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.16);

    osc.connect(env);
    env.connect(dest);
    osc.start(time);
    osc.stop(time + 0.18);
  }

  private scheduleOfflineHat(
    off: OfflineAudioContext,
    hatBus: AudioNode,
    noiseBuf: AudioBuffer,
    time: number,
    accent: number
  ): void {
    const src = off.createBufferSource();
    src.buffer = noiseBuf;

    const env = off.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(0.045 * accent, time + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.042);

    src.connect(env);
    env.connect(hatBus);
    src.start(time);
    src.stop(time + 0.05);
  }

  private async startOrUpdatePlayback(): Promise<void> {
    if (!this.shouldPlay()) return;
    if (!this.ensureContext() || !this.ctx || !this.masterGain || !this.musicBus) return;

    if (this.suspendTimeout !== null) {
      window.clearTimeout(this.suspendTimeout);
      this.suspendTimeout = null;
    }

    const token = ++this.playbackToken;

    if (this.ctx.state === 'suspended') {
      // Anchor at 0 before resuming so wakeup never pops
      this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.masterGain.gain.setValueAtTime(0, this.ctx.currentTime);
      try {
        await this.ctx.resume();
      } catch {
        return;
      }
    }

    if (token !== this.playbackToken || !this.shouldPlay() || !this.ctx || this.ctx.state !== 'running') {
      return;
    }

    const buffer = await this.ensureLoopBuffer(this.ctx.sampleRate);
    if (
      token !== this.playbackToken ||
      !buffer ||
      !this.shouldPlay() ||
      !this.ctx ||
      !this.musicBus ||
      this.ctx.state !== 'running'
    ) {
      return;
    }

    if (!this.sourceNode) {
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      src.connect(this.musicBus);
      src.start(0);
      this.sourceNode = src;
    }

    this.isPlaying = true;
    this.rampGainTo(this.getTargetGain(), 0.24);
  }

  private fadeOutAndPause(fadeSec: number): void {
    ++this.playbackToken;

    if (this.suspendTimeout !== null) {
      window.clearTimeout(this.suspendTimeout);
      this.suspendTimeout = null;
    }

    if (!this.ctx || !this.masterGain) {
      this.isPlaying = false;
      return;
    }

    if (this.ctx.state !== 'running') {
      this.stopAndClearSource();
      this.isPlaying = false;
      return;
    }

    this.rampGainTo(0, fadeSec);
    const delayMs = Math.round(fadeSec * 1000) + 45;
    const ctxRef = this.ctx;

    this.suspendTimeout = window.setTimeout(() => {
      this.suspendTimeout = null;
      if (!this.shouldPlay()) {
        this.stopAndClearSource();
        this.isPlaying = false;
        if (ctxRef.state === 'running') {
          void ctxRef.suspend().catch(() => {});
        }
      }
    }, delayMs);
  }

  private stopAndClearSource(): void {
    if (this.sourceNode) {
      try {
        this.sourceNode.stop();
      } catch {
        // Already stopped
      }
      try {
        this.sourceNode.disconnect();
      } catch {
        // Ignore disconnect error
      }
      this.sourceNode = null;
    }
  }
}

export const menuMusic = new MenuMusicEngine();
