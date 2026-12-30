import { midiToFrequency } from './musicTheory';

interface ActiveVoice {
  stop: (fadeTime?: number) => void;
  cleanupTimeout?: number;
}

export interface PlayNoteOptions {
  /** Strike velocity 0.1 - 1.0 (default 0.78) */
  velocity?: number;
  /** Automatic note-off duration in seconds (omit for manual noteOff) */
  duration?: number;
}

/**
 * Physically-inspired additive acoustic grand piano engine using Web Audio API.
 *
 * Models:
 * - Pitch-dependent string inharmonicity (steel string stiffness)
 * - Unison string slight detuning for natural acoustic beating/shimmer
 * - Felt hammer impact transient + wooden soundboard thump
 * - Two-stage string energy decay (prompt sound + singing aftersound)
 * - Velocity-sensitive brightness filter envelope
 * - Stereo bench positioning (bass left -> treble right)
 * - Procedural warm wooden recital-hall convolution reverb
 */
class AcousticPianoEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private activeVoices = new Map<number, ActiveVoice[]>();
  private muted = false;
  private volume = 0.85;
  private sustainPedal = false;
  private sustainedNotes = new Set<number>();

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;

      this.ctx = new AudioCtx();

      // Master chain: Warmth EQ -> Presence EQ -> Compressor -> Master Gain -> Destination
      const lowShelf = this.ctx.createBiquadFilter();
      lowShelf.type = 'lowshelf';
      lowShelf.frequency.value = 185;
      lowShelf.gain.value = 2.2;

      const presencePeak = this.ctx.createBiquadFilter();
      presencePeak.type = 'peaking';
      presencePeak.frequency.value = 2100;
      presencePeak.Q.value = 1.1;
      presencePeak.gain.value = 1.4;

      const airRoll = this.ctx.createBiquadFilter();
      airRoll.type = 'lowpass';
      airRoll.frequency.value = 11500;
      airRoll.Q.value = 0.6;

      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 18;
      compressor.ratio.value = 3.2;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.16;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;

      this.dryGain = this.ctx.createGain();
      this.dryGain.gain.value = 0.88;

      this.wetGain = this.ctx.createGain();
      this.wetGain.gain.value = 0.22;

      this.reverbNode = this.ctx.createConvolver();
      this.reverbNode.buffer = this.createRecitalHallImpulse(this.ctx, 1.45, 2.8);

      this.dryGain.connect(lowShelf);
      this.wetGain.connect(this.reverbNode);
      this.reverbNode.connect(lowShelf);

      lowShelf.connect(presencePeak);
      presencePeak.connect(airRoll);
      airRoll.connect(compressor);
      compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.noiseBuffer = this.createNoiseBuffer(this.ctx, 0.12);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      // Envelope-shaped white noise for felt hammer attack
      const env = Math.pow(1 - i / length, 2.2);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    return buffer;
  }

  private createRecitalHallImpulse(ctx: AudioContext, durationSec: number, decay: number): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * durationSec);
    const impulse = ctx.createBuffer(2, length, sampleRate);

    // Deterministic PRNG for consistent acoustic warmth
    let seed = 42197;
    const nextRand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed / 2147483647) * 2 - 1;
    };

    for (let ch = 0; ch < 2; ch++) {
      const channelData = impulse.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const raw = nextRand();
        // Progressive low-pass damping simulating wooden acoustic walls
        const coeff = 0.25 + 0.65 * t;
        lp = lp * coeff + raw * (1 - coeff);

        // Subtle early reflections
        const earlyBoost = i < sampleRate * 0.045 ? 1.25 : 1.0;
        channelData[i] = lp * Math.pow(1 - t, decay) * earlyBoost * 0.65;
      }
    }

    return impulse;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.volume, this.ctx.currentTime, 0.015);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.015);
    }
  }

  public getVolume(): number {
    return this.volume;
  }

  public setSustain(enabled: boolean): void {
    this.sustainPedal = enabled;
    if (!enabled) {
      for (const midi of this.sustainedNotes) {
        this.releaseNote(midi, 0.22);
      }
      this.sustainedNotes.clear();
    }
  }

  public isSustainEnabled(): boolean {
    return this.sustainPedal;
  }

  /**
   * Plays a piano note for a fixed duration (ideal for sequence preview playback).
   */
  public playNote(midi: number, options: PlayNoteOptions = {}): void {
    const velocity = options.velocity ?? 0.78;
    const duration = options.duration ?? 0.72;
    this.noteOn(midi, velocity, duration);
  }

  /**
   * Triggers a piano note press. If `autoReleaseSec` is omitted, call `noteOff(midi)` on key release.
   */
  public noteOn(midi: number, velocity = 0.8, autoReleaseSec?: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.dryGain || !this.wetGain) return;

    const now = ctx.currentTime;
    const vel = Math.max(0.15, Math.min(1, velocity));
    const baseFreq = midiToFrequency(midi);

    // Register normalization across 61-key range: 0 at C2 (36), 1 at C7 (96)
    const registerNorm = Math.max(0, Math.min(1, (midi - 36) / 60));

    // Gently damp oldest voice on same key if re-struck rapidly (keeps polyphony lush without mud)
    const existing = this.activeVoices.get(midi) ?? [];
    if (existing.length >= 2) {
      const oldest = existing.shift();
      oldest?.stop(0.06);
    }

    // Voice output bus with stereo bench panning
    const voiceBus = ctx.createGain();
    voiceBus.gain.setValueAtTime(0.0001, now);
    voiceBus.gain.linearRampToValueAtTime(0.42 * vel, now + 0.0045);

    // Dynamic brightness low-pass filter (bright hammer attack -> warm wooden sustain)
    const toneFilter = ctx.createBiquadFilter();
    toneFilter.type = 'lowpass';
    const peakCutoff = Math.min(9500, baseFreq * (8.5 + vel * 6.5));
    const sustainCutoff = Math.min(4200, baseFreq * (3.2 + (1 - registerNorm) * 1.4));
    toneFilter.frequency.setValueAtTime(peakCutoff, now);
    toneFilter.frequency.exponentialRampToValueAtTime(Math.max(450, sustainCutoff), now + 0.55);
    toneFilter.Q.value = 0.7;

    // Stereo panning across the keyboard bench
    const panner = ctx.createStereoPanner();
    panner.pan.value = -0.34 + registerNorm * 0.68;

    voiceBus.connect(toneFilter);
    toneFilter.connect(panner);
    panner.connect(this.dryGain);
    panner.connect(this.wetGain);

    // Natural decay time depends on pitch: bass rings longer (~3.6s), treble shorter (~1.75s)
    const baseDecay = 3.55 - registerNorm * 1.75;

    // Real steel-string inharmonicity coefficient B
    const inharmonicityB = 0.00012 + registerNorm * 0.00038;

    // Harmonic amplitude weights modeled on an acoustic grand piano
    const partials: Array<{ n: number; amp: number; decayMul: number; detuneCents?: number }> = [
      { n: 1, amp: 1.0, decayMul: 1.0, detuneCents: -0.7 },
      // Second unison string slightly detuned for authentic grand-piano acoustic chorus
      { n: 1, amp: 0.62, decayMul: 0.94, detuneCents: 1.15 },
      { n: 2, amp: 0.48 - registerNorm * 0.14, decayMul: 0.68, detuneCents: 0.4 },
      { n: 3, amp: 0.24 - registerNorm * 0.09, decayMul: 0.48 },
      { n: 4, amp: 0.13 - registerNorm * 0.05, decayMul: 0.34 },
      { n: 5, amp: 0.075 - registerNorm * 0.03, decayMul: 0.24 },
      { n: 6, amp: 0.042 - registerNorm * 0.018, decayMul: 0.17 },
      { n: 7, amp: 0.022 * (1 - registerNorm * 0.5), decayMul: 0.12 },
    ];

    const oscillators: OscillatorNode[] = [];
    const gainNodes: GainNode[] = [];

    for (const p of partials) {
      if (p.amp <= 0.005) continue;
      const freq = p.n * baseFreq * Math.sqrt(1 + inharmonicityB * p.n * p.n);
      if (freq > ctx.sampleRate * 0.44) continue;

      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      if (p.detuneCents) {
        osc.detune.setValueAtTime(p.detuneCents, now);
      }

      const pGain = ctx.createGain();
      const peakAmp = p.amp * 0.38;
      const partialDecay = Math.max(0.18, baseDecay * p.decayMul);
      // Prompt sound drop followed by smooth singing tail
      pGain.gain.setValueAtTime(0.0001, now);
      pGain.gain.linearRampToValueAtTime(peakAmp, now + 0.003 + p.n * 0.0005);
      pGain.gain.exponentialRampToValueAtTime(peakAmp * 0.52, now + Math.min(0.24, partialDecay * 0.22));
      pGain.gain.exponentialRampToValueAtTime(0.00015, now + partialDecay);

      osc.connect(pGain);
      pGain.connect(voiceBus);

      osc.start(now);
      osc.stop(now + partialDecay + 0.12);

      oscillators.push(osc);
      gainNodes.push(pGain);
    }

    // Felt hammer strike noise transient
    let noiseSource: AudioBufferSourceNode | null = null;
    if (this.noiseBuffer) {
      noiseSource = ctx.createBufferSource();
      noiseSource.buffer = this.noiseBuffer;

      const hammerFilter = ctx.createBiquadFilter();
      hammerFilter.type = 'bandpass';
      hammerFilter.frequency.value = Math.min(4800, 900 + baseFreq * 2.1);
      hammerFilter.Q.value = 1.4;

      const hammerGain = ctx.createGain();
      hammerGain.gain.setValueAtTime(0.16 * vel * vel, now);
      hammerGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.042);

      noiseSource.connect(hammerFilter);
      hammerFilter.connect(hammerGain);
      hammerGain.connect(panner);

      noiseSource.start(now);
      noiseSource.stop(now + 0.055);
    }

    // Subtle wooden soundboard thump on strike
    const thumpOsc = ctx.createOscillator();
    thumpOsc.type = 'triangle';
    const thumpFreq = 110 + registerNorm * 75;
    thumpOsc.frequency.setValueAtTime(thumpFreq * 1.35, now);
    thumpOsc.frequency.exponentialRampToValueAtTime(thumpFreq * 0.72, now + 0.032);

    const thumpGain = ctx.createGain();
    thumpGain.gain.setValueAtTime(0.08 * vel, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.036);

    thumpOsc.connect(thumpGain);
    thumpGain.connect(panner);
    thumpOsc.start(now);
    thumpOsc.stop(now + 0.045);

    let stopped = false;
    const stop = (fadeTime = 0.24) => {
      if (stopped || !this.ctx) return;
      stopped = true;
      const t = this.ctx.currentTime;
      try {
        voiceBus.gain.cancelScheduledValues(t);
        const currentVal = Math.max(0.0002, voiceBus.gain.value);
        voiceBus.gain.setValueAtTime(currentVal, t);
        voiceBus.gain.exponentialRampToValueAtTime(0.0001, t + fadeTime);
      } catch {
        // Ignore if context closed
      }
      window.setTimeout(() => {
        for (const osc of oscillators) {
          try {
            osc.stop();
            osc.disconnect();
          } catch {
            // Already stopped
          }
        }
        for (const gn of gainNodes) {
          gn.disconnect();
        }
        voiceBus.disconnect();
        toneFilter.disconnect();
        panner.disconnect();
      }, (fadeTime + 0.08) * 1000);
    };

    const voice: ActiveVoice = { stop };

    if (autoReleaseSec !== undefined) {
      voice.cleanupTimeout = window.setTimeout(() => {
        stop(0.28);
        this.removeVoice(midi, voice);
      }, autoReleaseSec * 1000);
    } else {
      // Safety cleanup after natural full decay
      voice.cleanupTimeout = window.setTimeout(() => {
        stop(0.2);
        this.removeVoice(midi, voice);
      }, (baseDecay + 0.4) * 1000);
    }

    existing.push(voice);
    this.activeVoices.set(midi, existing);
  }

  public noteOff(midi: number): void {
    if (this.sustainPedal) {
      this.sustainedNotes.add(midi);
      return;
    }
    this.releaseNote(midi, 0.24);
  }

  private releaseNote(midi: number, fadeTime: number): void {
    const voices = this.activeVoices.get(midi);
    if (!voices || voices.length === 0) return;

    for (const v of voices) {
      if (v.cleanupTimeout) window.clearTimeout(v.cleanupTimeout);
      v.stop(fadeTime);
    }
    this.activeVoices.delete(midi);
  }

  private removeVoice(midi: number, voice: ActiveVoice): void {
    const list = this.activeVoices.get(midi);
    if (!list) return;
    const idx = list.indexOf(voice);
    if (idx !== -1) list.splice(idx, 1);
    if (list.length === 0) this.activeVoices.delete(midi);
  }

  /**
   * Plays a gentle warm ascending triad when a level is cleared.
   */
  public playSuccessCadence(): void {
    const notes = [60, 64, 67, 72];
    notes.forEach((midi, idx) => {
      window.setTimeout(() => {
        this.playNote(midi, { velocity: 0.52 + idx * 0.05, duration: 0.85 });
      }, idx * 75);
    });
  }

  public stopAll(): void {
    for (const [, voices] of this.activeVoices) {
      for (const v of voices) {
        if (v.cleanupTimeout) window.clearTimeout(v.cleanupTimeout);
        v.stop(0.08);
      }
    }
    this.activeVoices.clear();
    this.sustainedNotes.clear();
  }
}

export const pianoEngine = new AcousticPianoEngine();
