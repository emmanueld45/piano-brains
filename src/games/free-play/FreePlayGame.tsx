import { useCallback, useMemo, useState } from 'react';
import { ArrowLeft, Trash2, Music2 } from 'lucide-react';
import { CHORD_DEFINITIONS, formatNoteDisplay, getKeyInfo } from '../../audio/musicTheory';
import { pianoEngine } from '../../audio/pianoEngine';
import { Piano } from '../../components/Piano/Piano';
import { useKeyboardPiano } from '../../hooks/useKeyboardPiano';
import type { GameRuntimeProps, PianoKeyVisualState } from '../types';
import '../sequence-recall/SequenceRecall.css';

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
        return `${rootLabel}${def.symbol} · ${def.name}`;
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
  const [octaves, setOctaves] = useState<1 | 2>(2);

  const handleNoteOn = useCallback((midi: number, velocity = 0.84) => {
    pianoEngine.unlock();
    pianoEngine.noteOn(midi, velocity);
    setLastMidi(midi);
    setHeldMidis((prev) => (prev.includes(midi) ? prev : [...prev, midi]));
    setHistory((prev) => [...prev.slice(-11), midi]);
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
    <div className="game-screen">
      <header className="game-hud">
        <div className="hud-left">
          <button
            id="freeplay-exit-btn"
            type="button"
            className="app-btn app-btn-icon"
            onClick={onExit}
            aria-label="Back to Games"
            title="Back to Games"
          >
            <ArrowLeft size={16} />
          </button>

          <span className="hud-level-chip" style={{ cursor: 'default' }}>
            <Music2 size={13} />
            <span>FREE PLAY</span>
          </span>
        </div>

        <div className="hud-center">
          {detectedChord ? (
            <span className="hud-status is-success">{detectedChord}</span>
          ) : history.length > 0 ? (
            <div className="hud-slots" aria-label="Played notes">
              {history.map((midi, i) => (
                <span key={`${i}-${midi}`} className="hud-slot is-matched">
                  {formatNoteDisplay(midi)}
                </span>
              ))}
            </div>
          ) : (
            <span className="hud-status" style={{ color: 'var(--ink-secondary)' }}>
              Tap keys or press 3+ notes to detect chords
            </span>
          )}
        </div>

        <div className="hud-right">
          <div className="app-segmented" role="group" aria-label="Octave view">
            <button
              id="freeplay-oct-1"
              type="button"
              className="app-seg-item"
              aria-pressed={octaves === 1}
              onClick={() => setOctaves(1)}
            >
              1 Oct
            </button>
            <button
              id="freeplay-oct-2"
              type="button"
              className="app-seg-item"
              aria-pressed={octaves === 2}
              onClick={() => setOctaves(2)}
            >
              2 Oct
            </button>
          </div>

          <button
            id="freeplay-clear-history"
            type="button"
            className="app-btn app-btn-icon"
            disabled={history.length === 0}
            onClick={() => setHistory([])}
            aria-label="Clear note history"
            title="Clear note history"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </header>

      <Piano
        keyStates={keyStates}
        onNoteOn={handleNoteOn}
        onNoteOff={handleNoteOff}
        visibleRange={octaves === 1 ? { startMidi: 60, endMidi: 72 } : { startMidi: 48, endMidi: 72 }}
        labelMode={labelMode}
        onChangeLabelMode={onChangeLabelMode}
        lastNoteMidi={lastMidi}
        lastNoteTone="normal"
      />
    </div>
  );
}
