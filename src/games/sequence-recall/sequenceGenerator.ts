import { PIANO_KEYS } from '../../audio/musicTheory';

export type KeyPoolMode = 'white' | 'chromatic';
export type SpanMode = 'one-octave' | 'two-octaves';
export type TempoMode = 'relaxed' | 'standard' | 'brisk';

export interface SequenceSettings {
  keyPool: KeyPoolMode;
  span: SpanMode;
  tempo: TempoMode;
}

export const TEMPO_CONFIG: Record<
  TempoMode,
  { label: string; stepMs: number; noteDurationSec: number; holdVisualMs: number }
> = {
  relaxed: { label: 'Relaxed', stepMs: 760, noteDurationSec: 0.68, holdVisualMs: 560 },
  standard: { label: 'Standard', stepMs: 560, noteDurationSec: 0.52, holdVisualMs: 420 },
  brisk: { label: 'Brisk', stepMs: 400, noteDurationSec: 0.38, holdVisualMs: 290 },
};

export function getSpanBounds(span: SpanMode): { minMidi: number; maxMidi: number } {
  return span === 'one-octave' ? { minMidi: 60, maxMidi: 72 } : { minMidi: 48, maxMidi: 72 };
}

export function getEligibleMidiNotes(settings: SequenceSettings): number[] {
  const { minMidi, maxMidi } = getSpanBounds(settings.span);
  return PIANO_KEYS.filter((k) => {
    if (k.midi < minMidi || k.midi > maxMidi) return false;
    if (settings.keyPool === 'white' && k.isBlack) return false;
    return true;
  }).map((k) => k.midi);
}

/**
 * Generates a musical sequence of exact length `level`.
 * Favors singable melodic motion (steps, thirds, fifths) mixed with occasional leaps
 * so memorizing sequences genuinely builds musical intuition.
 */
export function generateMusicalSequence(level: number, settings: SequenceSettings): number[] {
  const length = Math.max(1, Math.floor(level));
  const pool = getEligibleMidiNotes(settings);
  if (pool.length === 0) return [60];

  const sequence: number[] = [];

  // Start near the comfortable middle of the selected pool
  const startIdx = Math.floor(Math.random() * pool.length);
  let currentIdx = startIdx;
  sequence.push(pool[currentIdx]);

  for (let i = 1; i < length; i++) {
    const prevMidi = sequence[i - 1];
    const prevPrevMidi = i >= 2 ? sequence[i - 2] : null;

    // 78% melodic intervals within ±4 pool steps; 22% broader leaps across the pool
    let nextIdx: number;
    if (Math.random() < 0.78) {
      const maxJump = Math.min(4, Math.max(2, Math.floor(pool.length / 2)));
      const delta = Math.floor(Math.random() * (maxJump * 2 + 1)) - maxJump;
      nextIdx = Math.max(0, Math.min(pool.length - 1, currentIdx + delta));
    } else {
      nextIdx = Math.floor(Math.random() * pool.length);
    }

    // Avoid 3 identical notes in a row and reduce immediate repeats on very short levels
    if (
      (pool[nextIdx] === prevMidi && prevPrevMidi === prevMidi) ||
      (length <= 3 && pool[nextIdx] === prevMidi && pool.length > 1)
    ) {
      const direction = nextIdx + 1 < pool.length ? 1 : -1;
      nextIdx = nextIdx + direction;
    }

    currentIdx = nextIdx;
    sequence.push(pool[currentIdx]);
  }

  return sequence;
}
