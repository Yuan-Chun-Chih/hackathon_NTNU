/**
 * Abyssal Alchemist — Drop-in Spatial Stereo Audio Engine (ES Module)
 * Zero external dependencies. Supports seamless BGM crossfading, directional L/R SFX,
 * dialogue ducking, and live L/R stereo metering.
 */

export const BGM_TRACKS = {
  prologue: 'bgm-prologue.wav',
  tutorial: 'bgm-prologue.wav',
  bells: 'bgm-belfry.wav',
  flood: 'bgm-flood.wav',
  mirror: 'bgm-mirror.wav',
  archive: 'bgm-archive.wav',
  surety: 'bgm-kyubey.wav',
  morning: 'bgm-morning.wav',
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
  popup: 'sfx-popup.wav',
  miss: 'sfx-miss.wav',
  'grab-left': 'sfx-miss.wav',
  'grab-right': 'sfx-miss.wav',
  won: 'sfx-clear.wav',
  clear: 'sfx-clear.wav',
  papers: 'sfx-papers.wav',
  glass: 'sfx-glass.wav',
  'doll-snap': 'sfx-doll-snap.wav',
  rip: 'sfx-rip.wav',
  water: 'sfx-water.wav',
  stone: 'sfx-stone.wav',
  wind: 'sfx-wind.wav',
};

export const VOICE_MAP = {
  'kyubey-welcome': 'voice/v-kyubey-welcome.wav',
  'kyubey-shortage': 'voice/v-kyubey-shortage.wav',
  'kyubey-registered': 'voice/v-kyubey-registered.wav',
  'kyubey-boss': 'voice/v-kyubey-boss.wav',
  'kyubey-act2': 'voice/v-kyubey-act2.wav',
  'kyubey-act3': 'voice/v-kyubey-act3.wav',
  'kyubey-lastwords': 'voice/v-kyubey-lastwords.wav',
  'kyubey-egg': 'voice/v-kyubey-egg.wav',
  'tutorial-open': 'voice/v-tutorial-open.wav',
  'tutorial-last': 'voice/v-tutorial-last.wav',
  'bells-open': 'voice/v-bells-open.wav',
  'bells-last': 'voice/v-bells-last.wav',
  'flood-open': 'voice/v-flood-open.wav',
  'flood-last': 'voice/v-flood-last.wav',
  'mirror-open': 'voice/v-mirror-open.wav',
  'mirror-last': 'voice/v-mirror-last.wav',
  'archive-open': 'voice/v-archive-open.wav',
  'archive-last': 'voice/v-archive-last.wav',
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
    this.voiceVolume = 1.0;
    this.ducked = false;
    this.phase = 'idle';
    this.voiceBus = null;
    this.activeVoice = null;
    this.voiceRevision = 0;
    this.chargeNodes = null;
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

      this.voiceBus = this.ctx.createGain();
      this.voiceBus.gain.value = this.voiceVolume;

      this.bgmBus.connect(this.bgmFilter);
      this.bgmFilter.connect(limiter);
      this.setPhase(this.phase);
      this.sfxBus.connect(limiter);
      this.voiceBus.connect(limiter);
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
    if (this.muted) this.updateChargeHum(false);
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

  stopVoice() {
    ++this.voiceRevision;
    if (!this.activeVoice) return;
    const prev = this.activeVoice;
    this.activeVoice = null;
    try {
      prev.source.onended = null;
      prev.source.stop();
      prev.source.disconnect();
      prev.gain.disconnect();
    } catch {
      // Ignore already stopped
    }
    prev.onEnded?.(true);
  }

  async playVoice(key, { gainScale = 1.0, onEnded } = {}) {
    const filename = VOICE_MAP[key];
    if (!filename || this.muted) return false;
    this.stopVoice();
    const rev = this.voiceRevision;
    const buffer = await this.loadBuffer(filename);
    if (this.muted || rev !== this.voiceRevision || !this.voiceBus) return false;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainScale, now);
    source.connect(gain);
    gain.connect(this.voiceBus);

    const entry = { source, gain, onEnded };
    this.activeVoice = entry;
    source.onended = () => {
      if (this.activeVoice === entry) this.activeVoice = null;
      try {
        source.disconnect();
        gain.disconnect();
      } catch {
        // Ignore cleanup errors
      }
      onEnded?.(false);
    };
    source.start(now);
    return true;
  }

  updateChargeHum(active, element = 'fire', progress = 0, ready = false) {
    if (!this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    if (!active || this.muted || progress < 0.03) {
      if (this.chargeNodes) {
        this.chargeNodes.gain.gain.setTargetAtTime(0.0001, now, 0.035);
      }
      return;
    }
    if (!this.chargeNodes) {
      const oscA = this.ctx.createOscillator();
      const oscB = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      oscA.type = 'triangle';
      oscB.type = 'sine';
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(750, now);
      gain.gain.setValueAtTime(0.0001, now);
      oscA.connect(filter);
      oscB.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxBus);
      oscA.start(now);
      oscB.start(now);
      this.chargeNodes = { oscA, oscB, filter, gain };
    }
    const basePitch = { fire: 220, lightning: 329.6, water: 246.9, stone: 164.8, wind: 293.7 }[element] || 220;
    const clamped = Math.max(0, Math.min(1, progress));
    const freqA = basePitch * (1 + clamped * 0.72);
    const freqB = freqA * 1.498;
    const targetGain = ready ? 0.085 : 0.032 + clamped * 0.048;
    this.chargeNodes.oscA.frequency.setTargetAtTime(freqA, now, 0.04);
    this.chargeNodes.oscB.frequency.setTargetAtTime(freqB, now, 0.04);
    this.chargeNodes.filter.frequency.setTargetAtTime(620 + clamped * 1550, now, 0.05);
    this.chargeNodes.gain.gain.setTargetAtTime(targetGain, now, 0.045);
  }

  playGestureSfx(kind, { progress = 0, pan = 0 } = {}) {
    if (this.muted || !this.ctx || !this.sfxBus) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
      return;
    }
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const connectOut = (node) => {
      if (pan && ctx.createStereoPanner) {
        const panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), now);
        node.connect(panner);
        panner.connect(this.sfxBus);
        return panner;
      }
      node.connect(this.sfxBus);
      return node;
    };

    const tone = (freqStart, freqEnd, dur, type = 'sine', vol = 0.16, delay = 0) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now + delay);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + delay + dur);
      }
      gain.gain.setValueAtTime(0.0001, now + delay);
      gain.gain.linearRampToValueAtTime(vol, now + delay + Math.min(0.018, dur * 0.3));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
      osc.connect(gain);
      connectOut(gain);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.02);
    };

    switch (kind) {
      case 'select': // Menu highlight switch
        tone(540, 680, 0.065, 'triangle', 0.11);
        break;
      case 'hold-tick': { // Progressive pulse while holding 1.5s confirm/back
        const p = Math.max(0, Math.min(1, progress));
        tone(340 + p * 440, 380 + p * 480, 0.055, 'sine', 0.075);
        break;
      }
      case 'ok': // Crisp magical chime for 👌 confirm / next
        tone(660, 880, 0.11, 'sine', 0.15, 0);
        tone(990, 1320, 0.16, 'triangle', 0.12, 0.055);
        break;
      case 'back': // Warm low descending tone for ✊ back / cancel
        tone(380, 210, 0.14, 'triangle', 0.16, 0);
        tone(220, 155, 0.12, 'sine', 0.10, 0.05);
        break;
      case 'book-open': // Manuscript unroll shimmer
        tone(392, 523, 0.11, 'triangle', 0.12, 0);
        tone(523, 784, 0.16, 'sine', 0.12, 0.06);
        break;
      case 'book-close': // Manuscript fold back
        tone(659, 440, 0.11, 'triangle', 0.12, 0);
        tone(440, 330, 0.14, 'sine', 0.10, 0.05);
        break;
      case 'charge-fire':
        tone(220, 330, 0.13, 'sawtooth', 0.08);
        break;
      case 'charge-lightning':
        tone(680, 1180, 0.09, 'square', 0.06);
        break;
      case 'charge-water':
        tone(340, 510, 0.14, 'sine', 0.10);
        break;
      case 'charge-stone':
        tone(175, 130, 0.15, 'triangle', 0.14);
        break;
      case 'charge-wind':
        tone(520, 860, 0.08, 'sine', 0.10);
        break;
      case 'charge-ready': // Ping when reaching interrupt threshold
        tone(880, 1318, 0.12, 'sine', 0.14, 0);
        tone(1318, 1760, 0.15, 'triangle', 0.09, 0.05);
        break;
      case 'guard-raise': // Left fist shield engage
        tone(260, 420, 0.09, 'triangle', 0.13);
        break;
      case 'aim-start': // Lightning directional lock mode entered
        tone(740, 1110, 0.12, 'sine', 0.13, 0);
        tone(1110, 1480, 0.14, 'triangle', 0.11, 0.045);
        break;
      case 'aim-lock': // Aiming lane hovered
        tone(960, 1080, 0.05, 'sine', 0.09);
        break;
      case 'phase2': // Boss Phase 2 dramatic alarm
        tone(190, 140, 0.32, 'sawtooth', 0.14, 0);
        tone(285, 210, 0.36, 'triangle', 0.14, 0.09);
        break;
      default:
        tone(520, 620, 0.06, 'sine', 0.09);
        break;
    }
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
