import type { SfxId } from './audioConfig';

function jitter(base: number, pct = 0.05): number {
  return base * (1 + (Math.random() * 2 - 1) * pct);
}

function tone(
  ctx: AudioContext,
  dest: AudioNode,
  t: number,
  freq: number,
  dur: number,
  gainPeak: number,
  type: OscillatorType = 'triangle',
  freqEnd?: number,
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  const f0 = jitter(freq);
  osc.frequency.setValueAtTime(f0, t);
  if (freqEnd !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, jitter(freqEnd)), t + dur);
  }
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(gainPeak, t + Math.min(0.015, dur * 0.2));
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain);
  gain.connect(dest);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noiseBurst(
  ctx: AudioContext,
  dest: AudioNode,
  noiseBuf: AudioBuffer | null,
  t: number,
  dur: number,
  filterFreq: number,
  gainPeak: number,
  filterType: BiquadFilterType = 'bandpass',
): void {
  if (!noiseBuf) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(jitter(filterFreq), t);
  filter.Q.value = 1.6;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(gainPeak, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(dest);
  src.start(t);
  src.stop(t + dur + 0.02);
}

export function playProceduralSfx(
  ctx: AudioContext,
  dest: AudioNode,
  noiseBuf: AudioBuffer | null,
  id: SfxId,
): void {
  const t = ctx.currentTime + 0.005;
  switch (id) {
    case 'ui_click_wood':
      tone(ctx, dest, t, 310, 0.045, 0.14, 'triangle', 170);
      break;
    case 'ui_tab_iron':
      tone(ctx, dest, t, 720, 0.06, 0.12, 'triangle', 540);
      noiseBurst(ctx, dest, noiseBuf, t, 0.03, 2400, 0.06);
      break;
    case 'ui_parchment':
      noiseBurst(ctx, dest, noiseBuf, t, 0.14, 1700, 0.12);
      break;
    case 'ui_seal':
      tone(ctx, dest, t, 220, 0.09, 0.18, 'sine', 120);
      tone(ctx, dest, t + 0.04, 440, 0.12, 0.12, 'triangle');
      break;
    case 'ui_error':
      tone(ctx, dest, t, 185, 0.12, 0.16, 'sawtooth', 135);
      break;
    case 'build_place':
      tone(ctx, dest, t, 145, 0.09, 0.24, 'triangle', 75);
      noiseBurst(ctx, dest, noiseBuf, t, 0.06, 520, 0.12, 'lowpass');
      break;
    case 'build_complete':
      tone(ctx, dest, t, 392, 0.14, 0.18, 'triangle');
      tone(ctx, dest, t + 0.08, 493.88, 0.16, 0.18, 'triangle');
      tone(ctx, dest, t + 0.17, 587.33, 0.26, 0.20, 'triangle');
      break;
    case 'coin_trade':
      tone(ctx, dest, t, 1480, 0.08, 0.14, 'sine');
      tone(ctx, dest, t + 0.06, 1975, 0.12, 0.16, 'sine');
      break;
    case 'forge_anvil':
      tone(ctx, dest, t, 1180, 0.24, 0.16, 'triangle');
      tone(ctx, dest, t, 1760, 0.18, 0.10, 'sine');
      break;
    case 'wood_chop':
      tone(ctx, dest, t, 190, 0.07, 0.22, 'triangle', 90);
      noiseBurst(ctx, dest, noiseBuf, t, 0.05, 850, 0.14);
      break;
    case 'decree_enact':
      tone(ctx, dest, t, 329.63, 0.18, 0.16, 'triangle');
      tone(ctx, dest, t + 0.12, 440, 0.28, 0.18, 'triangle');
      break;
    case 'war_horn':
      tone(ctx, dest, t, 146.83, 0.36, 0.22, 'sawtooth', 164.81);
      tone(ctx, dest, t + 0.22, 220, 0.44, 0.20, 'triangle');
      break;
    case 'sword_clash':
      noiseBurst(ctx, dest, noiseBuf, t, 0.09, 3200, 0.18, 'highpass');
      tone(ctx, dest, t, 1420, 0.11, 0.12, 'triangle', 980);
      break;
    case 'shield_block':
      tone(ctx, dest, t, 165, 0.11, 0.24, 'triangle', 92);
      noiseBurst(ctx, dest, noiseBuf, t, 0.06, 750, 0.15, 'lowpass');
      break;
    case 'arrow_volley':
      noiseBurst(ctx, dest, noiseBuf, t, 0.14, 2400, 0.14);
      noiseBurst(ctx, dest, noiseBuf, t + 0.06, 0.14, 2100, 0.12);
      break;
    case 'cavalry_charge':
      for (let i = 0; i < 4; i += 1) tone(ctx, dest, t + i * 0.07, 110, 0.06, 0.22, 'sine', 65);
      break;
    case 'war_cry':
      tone(ctx, dest, t, 220, 0.24, 0.16, 'sawtooth', 293.66);
      break;
    case 'retreat_horn':
      tone(ctx, dest, t, 246.94, 0.24, 0.18, 'triangle', 164.81);
      break;
    case 'victory_fanfare':
      tone(ctx, dest, t, 392, 0.14, 0.18, 'triangle');
      tone(ctx, dest, t + 0.11, 493.88, 0.14, 0.18, 'triangle');
      tone(ctx, dest, t + 0.22, 587.33, 0.34, 0.22, 'triangle');
      break;
    case 'defeat_toll':
      tone(ctx, dest, t, 196, 0.36, 0.20, 'sine', 146.83);
      tone(ctx, dest, t + 0.24, 146.83, 0.45, 0.18, 'sine');
      break;
    case 'church_bell':
      tone(ctx, dest, t, 523.25, 0.55, 0.16, 'sine');
      tone(ctx, dest, t, 783.99, 0.40, 0.08, 'sine');
      break;
    case 'pagan_drum':
      tone(ctx, dest, t, 98, 0.18, 0.26, 'sine', 58);
      tone(ctx, dest, t + 0.14, 98, 0.18, 0.22, 'sine', 58);
      break;
    case 'disaster_alarm':
      tone(ctx, dest, t, 349.23, 0.16, 0.18, 'triangle');
      tone(ctx, dest, t + 0.18, 293.66, 0.22, 0.18, 'triangle');
      break;
    case 'spy_caught':
      tone(ctx, dest, t, 277.18, 0.15, 0.16, 'triangle', 196);
      break;
    case 'achievement_unlock':
      tone(ctx, dest, t, 440, 0.14, 0.16, 'sine');
      tone(ctx, dest, t + 0.10, 554.37, 0.14, 0.16, 'sine');
      tone(ctx, dest, t + 0.20, 659.25, 0.32, 0.20, 'sine');
      break;
    case 'livestock_call':
      tone(ctx, dest, t, 260, 0.18, 0.14, 'triangle', 210);
      break;
  }
}
