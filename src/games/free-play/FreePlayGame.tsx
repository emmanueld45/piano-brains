import { useCallback, useMemo, useState } from 'react';
import { Trash2, Music2 } from 'lucide-react';
import { CHORD_DEFINITIONS, formatNoteDisplay, getKeyInfo } from '../../audio/musicTheory';
import { pianoEngine } from '../../audio/pianoEngine';
import { Piano } from '../../components/Piano/Piano';
import { useKeyboardPiano } from '../../hooks/useKeyboardPiano';
import type { GameRuntimeProps, PianoKeyVisualState } from '../types';

function detectChordName(heldMidis: number[]): string | null {
  if (heldMidis.length < 3) return null;
  const sorted = [...new Set(heldMidis)].sort((a, b) => a - b);
  const pitchClasses = [...new Set(sorted.map((m) => m % 12))];
  if (pitchClasses.length < 3) return null;

  for (const rootPc of pitchClasses) {
    const intervals = pitchClasses
      .map((pc) => (pc - rootPc + 12) % 12)
      .sort((a, b) => a - b);

    for (const def of CHORD_DEFINITIONS) {
      if (
        def.intervals.length === intervals.length &&
        def.intervals.every((val, i) => val === intervals[i])
      ) {
        const rootKey = getKeyInfo(60 + rootPc);
        const rootLabel = (rootKey?.pitchClass ?? 'C').replace('#', '♯');
        return `${rootLabel}${def.symbol} (${def.name})`;
      }
    }
  }
  return null;
}

export function FreePlayGame({
  onExit,
  labelMode,
  onChangeLabelMode,
}: GameRuntimeProps) {
  const [heldMidis, setHeldMidis] = useState<number[]>([]);
  const [history, setHistory] = useState<number[]>([]);
  const [lastMidi, setLastMidi] = useState<number | null>(null);

  const handleNoteOn = useCallback((midi: number, velocity = 0.82) => {
    pianoEngine.unlock();
    pianoEngine.noteOn(midi, velocity);
    setLastMidi(midi);
    setHeldMidis((prev) => (prev.includes(midi) ? prev : [...prev, midi]));
    setHistory((prev) => [...prev.slice(-15), midi]);
  }, []);

  const handleNoteOff = useCallback((midi: number) => {
    pianoEngine.noteOff(midi);
    setHeldMidis((prev) => prev.filter((m) => m !== midi));
  }, []);

  useKeyboardPiano({
    enabled: true,
    onNoteOn: handleNoteOn,
    onNoteOff: handleNoteOff,
  });

  const keyStates = useMemo(() => {
    const map: Record<number, PianoKeyVisualState> = {};
    for (const midi of heldMidis) {
      map[midi] = 'pressed';
    }
    return map;
  }, [heldMidis]);

  const detectedChord = useMemo(() => detectChordName(heldMidis), [heldMidis]);

  return (
    <div className="seq-game">
      <section className="seq-stage-bar" aria-label="Free Play Studio">
        <div className="seq-stage-top">
          <div className="seq-stage-meta">
            <div className="seq-level-pill">
              STUDIO
              <span>Free Play</span>
            </div>
            <span className="seq-status-text">
              <Music2 size={17} color="#a67b37" />
              {detectedChord
                ? `Chord detected: ${detectedChord}`
                : 'Play freely — press 3+ notes together to identify chords live'}
            </span>
          </div>

          <div className="seq-stage-actions">
            <button
              id="freeplay-clear-history"
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={history.length === 0}
              onClick={() => setHistory([])}
            >
              <Trash2 size={14} />
              <span>Clear Notes</span>
            </button>
            <button
              id="freeplay-exit-btn"
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onExit}
            >
              Back to Games
            </button>
          </div>
        </div>

        <div className="seq-slots-row" aria-label="Recently played notes">
          {history.length === 0 ? (
            <span style={{ fontSize: '0.86rem', color: 'var(--ink-muted)' }}>
              Recent notes will appear here as you play on the piano, computer keyboard (Z–M / Q–I), or MIDI controller.
            </span>
          ) : (
            history.map((midi, i) => (
              <div key={`${i}-${midi}`} className="seq-slot is-matched">
                {formatNoteDisplay(midi)}
              </div>
            ))
          )}
        </div>
      </section>

      <Piano
        keyStates={keyStates}
        onNoteOn={handleNoteOn}
        onNoteOff={handleNoteOff}
        labelMode={labelMode}
        onChangeLabelMode={onChangeLabelMode}
        lastNoteMidi={lastMidi}
        lastNoteTone="normal"
        showFeedbackLegend={false}
      />
    </div>
  );
}
