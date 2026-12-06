/**
 * Abyssal Alchemist — Drop-in Spatial Stereo Audio Engine (ES Module)
 * Zero external dependencies. Supports seamless BGM crossfading, directional L/R SFX,
 * dialogue ducking, and live L/R stereo metering.
 */

export const BGM_TRACKS = {
  prologue: 'bgm-prologue.wav',
  tutorial: 'bgm-prologue.wav',
  bells: 'bgm-belfry.wav',
  flood: 'bgm-archive.wav',
  mirror: 'bgm-mirror.wav',
  archive: 'bgm-archive.wav',
  surety: 'bgm-mirror.wav',
};

export const SFX_MAP = {
  ready: 'sfx-ready.wav',
  forge: 'sfx-forge.wav',
  reforge: 'sfx-reforge.wav',
  reflect: 'sfx-reflect.wav',
  hit: 'sfx-reflect.wav',
  veil: 'sfx-veil.wav',
  strike: 'sfx-strike.wav',
  'lure-left': 'sfx-lure-left.wav',
  'lure-right': 'sfx-lure-right.wav',
  'evade-left': 'sfx-evade-left.wav',
  'evade-right': 'sfx-evade-right.wav',
  evade: 'sfx-evade-right.wav',
  echo: 'sfx-echo.wav',
  sidestep: 'sfx-echo.wav',
  miss: 'sfx-miss.wav',
  'grab-left': 'sfx-miss.wav',
  'grab-right': 'sfx-miss.wav',
  won: 'sfx-clear.wav',
  clear: 'sfx-clear.wav',
};

export class AbyssalAudioEngine {
  constructor(basePath = './wav') {
    this.basePath = basePath.replace(/\/$/, '');
    this.ctx = null;
    this.masterGain = null;
    this.bgmBus = null;
    this.sfxBus = null;
    this.splitter = null;
    this.analyserL = null;
    this.analyserR = null;
    this.buffers = new Map();
    this.loading = new Map();
    this.currentBgmKey = null;
    this.pendingBgmKey = null;
    this.bgmRevision = 0;
    this.activeBgm = null;
    this.muted = false;
    this.bgmVolume = 0.72;
    this.sfxVolume = 0.92;
    this.ducked = false;
    this.phase = 'idle';
  }

  async unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx({ sampleRate: 44100 });

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 1;

      const limiter = this.ctx.createDynamicsCompressor();
      limiter.threshold.value = -6;
      limiter.knee.value = 10;
      limiter.ratio.value = 6;
      limiter.attack.value = 0.003;
      limiter.release.value = 0.1;

      this.bgmBus = this.ctx.createGain();
      this.bgmBus.gain.value = this.bgmVolume * (this.ducked ? 10 ** (-6 / 20) : 1);
      this.bgmFilter = this.ctx.createBiquadFilter();
      this.bgmFilter.type = 'lowpass';

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = this.sfxVolume;

      this.bgmBus.connect(this.bgmFilter);
      this.bgmFilter.connect(limiter);
      this.setPhase(this.phase);
      this.sfxBus.connect(limiter);
      limiter.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      // Stereo L/R level metering
      this.splitter = this.ctx.createChannelSplitter(2);
      this.analyserL = this.ctx.createAnalyser();
      this.analyserR = this.ctx.createAnalyser();
      this.analyserL.fftSize = 256;
      this.analyserR.fftSize = 256;
      this.masterGain.connect(this.splitter);
      this.splitter.connect(this.analyserL, 0);
      this.splitter.connect(this.analyserR, 1);
    }

    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    return this.ctx;
  }

  async loadBuffer(filename) {
    if (this.buffers.has(filename)) return this.buffers.get(filename);
    if (this.loading.has(filename)) return this.loading.get(filename);

    const p = (async () => {
      const ctx = await this.unlock();
      const res = await fetch(`${this.basePath}/${filename}`);
      if (!res.ok) throw new Error(`Failed to fetch ${filename} (${res.status})`);
      const ab = await res.arrayBuffer();
      const decoded = await ctx.decodeAudioData(ab);
      this.buffers.set(filename, decoded);
      return decoded;
    })();

    this.loading.set(filename, p);
    try {
      return await p;
    } finally {
      this.loading.delete(filename);
    }
  }

  async preloadAll() {
    const files = new Set([...Object.values(BGM_TRACKS), ...Object.values(SFX_MAP)]);
    await Promise.all([...files].map((f) => this.loadBuffer(f)));
  }

  setMuted(muted) {
    this.muted = !!muted;
    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 1, now, 0.025);
    }
  }

  setBgmVolume(vol) {
    this.bgmVolume = Math.max(0, Math.min(1, vol));
    this.duckBgm(this.ducked);
  }

  setSfxVolume(vol) {
    this.sfxVolume = Math.max(0, Math.min(1, vol));
    if (this.sfxBus && this.ctx) {
      this.sfxBus.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.04);
    }
  }

  /** Duck BGM gently (-6 dB) while reading story clues or Ember Elf coaching */
  duckBgm(ducked) {
    this.ducked = ducked;
    if (!this.bgmBus || !this.ctx) return;
    const target = ducked ? this.bgmVolume * 10 ** (-6 / 20) : this.bgmVolume;
    this.bgmBus.gain.setTargetAtTime(target, this.ctx.currentTime, 0.18);
  }

  setPhase(phase) {
    this.phase = phase;
    if (!this.bgmFilter) return;
    const filters = { echo: 1100, 'sidestep-cue': 650, sidestep: 1200, exposed: 1900, reforge: 2400 };
    this.bgmFilter.frequency.setTargetAtTime(filters[phase] || 15000, this.ctx.currentTime, .12);
  }

  async playBgm(trackKey, crossfadeSec = 1.1) {
    const filename = BGM_TRACKS[trackKey];
    if (!filename) return;
    if (this.pendingBgmKey === trackKey) return;
    const revision = ++this.bgmRevision;
    this.pendingBgmKey = null;
    if (this.currentBgmKey === trackKey && this.activeBgm) return;
    this.pendingBgmKey = trackKey;

    let buffer;
    try {
      buffer = await this.loadBuffer(filename);
    } finally {
      if (revision === this.bgmRevision) this.pendingBgmKey = null;
    }
    if (revision !== this.bgmRevision) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // Crossfade out previous BGM smoothly
    if (this.activeBgm) {
      const prev = this.activeBgm;
      this.activeBgm = null;
      try {
        prev.gain.gain.cancelScheduledValues(now);
        prev.gain.gain.setValueAtTime(Math.max(prev.gain.gain.value, 0.0001), now);
        prev.gain.gain.linearRampToValueAtTime(0.0001, now + crossfadeSec);
        prev.source.stop(now + crossfadeSec + 0.05);
      } catch {
        // Ignore already stopped
      }
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(1.0, now + Math.min(crossfadeSec, 0.85));

    source.connect(gain);
    gain.connect(this.bgmBus);
    source.start(now);

    this.currentBgmKey = trackKey;
    this.activeBgm = { source, gain };
  }

  stopBgm(fadeSec = 0.5) {
    ++this.bgmRevision;
    this.pendingBgmKey = null;
    this.currentBgmKey = null;
    if (!this.activeBgm || !this.ctx) return;
    const prev = this.activeBgm;
    this.activeBgm = null;
    const now = this.ctx.currentTime;
    try {
      prev.gain.gain.cancelScheduledValues(now);
      prev.gain.gain.setValueAtTime(Math.max(prev.gain.gain.value, 0.0001), now);
      prev.gain.gain.linearRampToValueAtTime(0.0001, now + fadeSec);
      prev.source.stop(now + fadeSec + 0.04);
    } catch {
      // Ignore
    }
  }

  async playSfx(kind, gainScale = 1.0, { pan, maxDelay = .35 } = {}) {
    const filename = SFX_MAP[kind] || SFX_MAP.hit;
    const requested = performance.now();
    const buffer = await this.loadBuffer(filename);
    if (this.muted || (performance.now() - requested) / 1000 > maxDelay) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainScale, now);

    const direction = pan ?? (kind === 'grab-left' ? -.55 : kind === 'grab-right' ? .55 : null);
    if (direction !== null && ctx.createStereoPanner) {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(direction, now);
      source.connect(gain);
      gain.connect(panner);
      panner.connect(this.sfxBus);
      source.onended = () => {
        source.disconnect();
        gain.disconnect();
        panner.disconnect();
      };
    } else {
      source.connect(gain);
      gain.connect(this.sfxBus);
      source.onended = () => {
        source.disconnect();
        gain.disconnect();
      };
    }

    source.start(now);
  }

  getStereoLevels() {
    if (!this.analyserL || !this.analyserR) return { left: 0, right: 0 };
    const bufL = new Float32Array(this.analyserL.fftSize);
    const bufR = new Float32Array(this.analyserR.fftSize);
    this.analyserL.getFloatTimeDomainData(bufL);
    this.analyserR.getFloatTimeDomainData(bufR);
    let maxL = 0;
    let maxR = 0;
    for (let i = 0; i < bufL.length; i++) {
      const aL = Math.abs(bufL[i]);
      const aR = Math.abs(bufR[i]);
      if (aL > maxL) maxL = aL;
      if (aR > maxR) maxR = aR;
    }
    return { left: Math.min(1, maxL * 1.4), right: Math.min(1, maxR * 1.4) };
  }
}
