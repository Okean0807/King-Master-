import type { AmbienceLayerLevels } from './audioConfig';

interface NoiseLayer {
  readonly src: AudioBufferSourceNode;
  readonly filter: BiquadFilterNode;
  readonly gain: GainNode;
}

export class AmbienceSynth {
  private initialized = false;
  private layers: {
    rain: NoiseLayer | null;
    blizzard: NoiseLayer | null;
    fire: NoiseLayer | null;
    water: NoiseLayer | null;
  } = {
    rain: null,
    blizzard: null,
    fire: null,
    water: null,
  };
  private currentLevels: AmbienceLayerLevels = {
    rain: 0,
    storm: 0,
    blizzard: 0,
    fire: 0,
    birds: 0,
    crickets: 0,
    water: 0,
  };
  private eventTimer: number | null = null;
  private ctx: AudioContext | null = null;
  private ambienceBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  public update(
    ctx: AudioContext,
    ambienceBus: GainNode,
    noiseBuffer: AudioBuffer,
    levels: AmbienceLayerLevels,
  ): void {
    this.ctx = ctx;
    this.ambienceBus = ambienceBus;
    this.noiseBuffer = noiseBuffer;
    this.currentLevels = levels;

    if (!this.initialized) {
      this.initLayers(ctx, ambienceBus, noiseBuffer);
      this.initialized = true;
    }

    const now = ctx.currentTime;
    this.rampLayer(this.layers.rain, levels.rain * 0.18, now);
    this.rampLayer(this.layers.blizzard, levels.blizzard * 0.16, now);
    this.rampLayer(this.layers.fire, levels.fire * 0.15, now);
    this.rampLayer(this.layers.water, levels.water * 0.12, now);

    if (this.eventTimer === null) {
      this.eventTimer = window.setInterval(() => {
        this.tickEvents();
      }, 1400);
    }
  }

  private initLayers(
    ctx: AudioContext,
    ambienceBus: GainNode,
    noiseBuffer: AudioBuffer,
  ): void {
    this.layers.rain = this.createNoiseLayer(ctx, ambienceBus, noiseBuffer, 'bandpass', 1400, 0.8);
    this.layers.blizzard = this.createNoiseLayer(ctx, ambienceBus, noiseBuffer, 'bandpass', 520, 2.8);
    this.layers.fire = this.createNoiseLayer(ctx, ambienceBus, noiseBuffer, 'highpass', 1800, 0.7);
    this.layers.water = this.createNoiseLayer(ctx, ambienceBus, noiseBuffer, 'lowpass', 620, 0.9);
  }

  private createNoiseLayer(
    ctx: AudioContext,
    ambienceBus: GainNode,
    noiseBuffer: AudioBuffer,
    type: BiquadFilterType,
    freq: number,
    q: number,
  ): NoiseLayer {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;

    const gain = ctx.createGain();
    gain.gain.value = 0.0001;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ambienceBus);
    src.start();
    return { src, filter, gain };
  }

  private rampLayer(layer: NoiseLayer | null, target: number, now: number): void {
    if (!layer) return;
    const safeTarget = Math.max(0.0001, target);
    layer.gain.gain.cancelScheduledValues(now);
    layer.gain.gain.setTargetAtTime(safeTarget, now, 0.45);
  }

  private tickEvents(): void {
    const ctx = this.ctx;
    const bus = this.ambienceBus;
    if (!ctx || !bus || ctx.state !== 'running') return;

    const lv = this.currentLevels;
    if (lv.storm > 0.1 && Math.random() < 0.28 && this.noiseBuffer) {
      this.playThunder(ctx, bus, this.noiseBuffer, lv.storm);
    }
    if (lv.birds > 0.1 && Math.random() < 0.45) {
      this.playBirdChirp(ctx, bus, lv.birds);
    }
    if (lv.crickets > 0.1 && Math.random() < 0.55) {
      this.playCricketPulse(ctx, bus, lv.crickets);
    }
    if (lv.fire > 0.1 && Math.random() < 0.5 && this.noiseBuffer) {
      this.playFireCrackle(ctx, bus, this.noiseBuffer, lv.fire);
    }
  }

  private playThunder(
    ctx: AudioContext,
    bus: GainNode,
    noiseBuffer: AudioBuffer,
    level: number,
  ): void {
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(140, now);
    lp.frequency.exponentialRampToValueAtTime(55, now + 1.6);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.18 * level, now + 0.18);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.8);

    src.connect(lp);
    lp.connect(g);
    g.connect(bus);
    src.start(now);
    src.stop(now + 1.85);
  }

  private playBirdChirp(ctx: AudioContext, bus: GainNode, level: number): void {
    const now = ctx.currentTime;
    const base = 1900 + Math.random() * 900;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.25, now + 0.06);
    osc.frequency.exponentialRampToValueAtTime(base * 0.92, now + 0.12);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.04 * level, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    osc.connect(g);
    g.connect(bus);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  private playCricketPulse(ctx: AudioContext, bus: GainNode, level: number): void {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(3600 + Math.random() * 220, now);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.025 * level, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);

    osc.connect(g);
    g.connect(bus);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  private playFireCrackle(
    ctx: AudioContext,
    bus: GainNode,
    noiseBuffer: AudioBuffer,
    level: number,
  ): void {
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 3200 + Math.random() * 1200;
    bp.Q.value = 3.0;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.06 * level, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);

    src.connect(bp);
    bp.connect(g);
    g.connect(bus);
    src.start(now);
    src.stop(now + 0.06);
  }

  public dispose(): void {
    if (this.eventTimer !== null) {
      window.clearInterval(this.eventTimer);
      this.eventTimer = null;
    }
    const all = [this.layers.rain, this.layers.blizzard, this.layers.fire, this.layers.water];
    for (const layer of all) {
      if (!layer) continue;
      try {
        layer.src.stop();
      } catch {
        /* ignore */
      }
      layer.gain.disconnect();
    }
    this.layers = { rain: null, blizzard: null, fire: null, water: null };
    this.initialized = false;
  }
}
