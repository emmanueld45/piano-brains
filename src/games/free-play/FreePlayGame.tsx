import { useCallback, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Trash2,
  Music2,
  ZoomIn,
  ZoomOut,
  Tag,
  Waves,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CHORD_DEFINITIONS, formatNoteDisplay, getKeyInfo } from '../../audio/musicTheory';
import { pianoEngine } from '../../audio/pianoEngine';
import { Piano, ZOOM_PRESETS } from '../../components/Piano/Piano';
import { useKeyboardPiano } from '../../hooks/useKeyboardPiano';
import type { KeyLabelMode, GameRuntimeProps, PianoKeyVisualState } from '../types';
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
  const [zoomIdx, setZoomIdx] = useState<number>(2); // 18 white keys (C4–F6 default)
  const [muted, setMuted] = useState(() => pianoEngine.isMuted());
  const [sustain, setSustain] = useState(() => pianoEngine.isSustainEnabled());

  const handleNoteOn = useCallback((midi: number, velocity = 0.84) => {
    pianoEngine.unlock();
    pianoEngine.noteOn(midi, velocity);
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

  const cycleLabelMode = () => {
    const order: KeyLabelMode[] = ['notes', 'hotkeys', 'none'];
    onChangeLabelMode(order[(order.indexOf(labelMode) + 1) % order.length]);
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    pianoEngine.setMuted(next);
  };

  const toggleSustain = () => {
    const next = !sustain;
    setSustain(next);
    pianoEngine.setSustain(next);
  };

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
            <span>Grand Piano</span>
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
              Drag the minimap to slide octaves (C2–C7)
            </span>
          )}
        </div>

        <div className="hud-right">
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

          <span className="hud-divider" aria-hidden="true" />

          <button
            id="piano-zoom-in"
            type="button"
            className="app-btn app-btn-icon"
            disabled={zoomIdx <= 0}
            onClick={() => setZoomIdx((i) => Math.max(0, i - 1))}
            aria-label="Larger keys"
            title="Larger keys"
          >
            <ZoomIn size={15} />
          </button>

          <button
            id="piano-zoom-out"
            type="button"
            className="app-btn app-btn-icon"
            disabled={zoomIdx >= ZOOM_PRESETS.length - 1}
            onClick={() => setZoomIdx((i) => Math.min(ZOOM_PRESETS.length - 1, i + 1))}
            aria-label="Show more keys"
            title="Show more keys"
          >
            <ZoomOut size={15} />
          </button>

          <button
            id="piano-toggle-labels"
            type="button"
            className={`app-btn app-btn-icon ${labelMode !== 'none' ? 'app-btn-brass' : ''}`}
            onClick={cycleLabelMode}
            aria-label={`Key labels: ${labelMode}`}
            title={`Key labels: ${labelMode}`}
          >
            <Tag size={14} />
          </button>

          <button
            id="piano-toggle-sustain"
            type="button"
            className={`app-btn app-btn-icon ${sustain ? 'app-btn-brass' : ''}`}
            onClick={toggleSustain}
            aria-pressed={sustain}
            aria-label="Toggle sustain pedal"
            title="Sustain pedal"
          >
            <Waves size={14} />
          </button>

          <button
            id="piano-toggle-mute"
            type="button"
            className={`app-btn app-btn-icon ${muted ? 'app-btn-danger' : ''}`}
            onClick={toggleMute}
            aria-pressed={muted}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            title={muted ? 'Unmute' : 'Mute'}
          >
            {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
          </button>
        </div>
      </header>

      <Piano
        keyStates={keyStates}
        onNoteOn={handleNoteOn}
        onNoteOff={handleNoteOff}
        visibleWhiteCount={ZOOM_PRESETS[zoomIdx]}
        focusStartMidi={60}
        labelMode={labelMode}
      />
    </div>
  );
}
