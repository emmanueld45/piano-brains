import { useCallback, useMemo, useRef, useState } from 'react';
import { Volume2, VolumeX, Tag, Waves } from 'lucide-react';
import {
  buildPianoKeys,
  formatNoteDisplay,
  getKeyInfo,
  type PianoKeyInfo,
} from '../../audio/musicTheory';
import { pianoEngine } from '../../audio/pianoEngine';
import type { KeyLabelMode, PianoKeyVisualState } from '../../games/types';
import './Piano.css';

export interface PianoVisibleRange {
  startMidi: number;
  endMidi: number;
}

interface PianoProps {
  /** External visual states for keys ('preview', 'correct', 'wrong', 'pressed') */
  keyStates?: Record<number, PianoKeyVisualState>;
  /** Fired when user presses a key via touch, mouse, keyboard, or MIDI */
  onNoteOn: (midi: number, velocity?: number) => void;
  /** Fired when user releases a key */
  onNoteOff?: (midi: number) => void;
  /** Disable user key clicks during automated sequence preview */
  disabled?: boolean;
  /** Visible piano range filling 100% of the landscape width (e.g. C4–C5 or C3–C5) */
  visibleRange?: PianoVisibleRange;
  /** Visually soften black keys when white-keys-only mode is selected */
  whiteKeysOnly?: boolean;
  /** Key label mode */
  labelMode: KeyLabelMode;
  onChangeLabelMode: (mode: KeyLabelMode) => void;
  /** Last note shown in the fallboard readout */
  lastNoteMidi?: number | null;
  lastNoteTone?: 'normal' | 'correct' | 'wrong';
  /** Optional extra control slot on the right side of the piano rail (e.g. 1 Oct / 2 Oct toggle) */
  railExtra?: React.ReactNode;
}

/** Authentic acoustic piano black-key offset ratios relative to white-key seams */
const BLACK_KEY_OFFSETS: Record<string, number> = {
  'C#': -0.075,
  'D#': 0.075,
  'F#': -0.095,
  'G#': 0.0,
  'A#': 0.095,
};

const DEFAULT_RANGE: PianoVisibleRange = { startMidi: 48, endMidi: 72 };

export function Piano({
  keyStates = {},
  onNoteOn,
  onNoteOff,
  disabled = false,
  visibleRange = DEFAULT_RANGE,
  whiteKeysOnly = false,
  labelMode,
  onChangeLabelMode,
  lastNoteMidi = null,
  lastNoteTone = 'normal',
  railExtra,
}: PianoProps) {
  const [localPressed, setLocalPressed] = useState<Set<number>>(() => new Set());
  const [muted, setMuted] = useState(() => pianoEngine.isMuted());
  const [sustain, setSustain] = useState(() => pianoEngine.isSustainEnabled());
  const activePointersRef = useRef<Map<number, number>>(new Map());

  const { whiteKeys, blackKeys } = useMemo(() => {
    const keys = buildPianoKeys(visibleRange.startMidi, visibleRange.endMidi);
    const whites: PianoKeyInfo[] = [];
    const blacks: PianoKeyInfo[] = [];
    for (const k of keys) {
      if (k.isBlack) blacks.push(k);
      else whites.push(k);
    }
    return { whiteKeys: whites, blackKeys: blacks };
  }, [visibleRange.endMidi, visibleRange.startMidi]);

  const whiteCount = whiteKeys.length;
  const whiteWidthPct = 100 / whiteCount;
  const blackWidthPct = whiteWidthPct * 0.61;

  const handlePointerDown = useCallback(
    (event: React.PointerEvent<HTMLButtonElement>, midi: number) => {
      event.preventDefault();
      if (disabled) return;

      pianoEngine.unlock();
      activePointersRef.current.set(event.pointerId, midi);

      setLocalPressed((prev) => {
        if (prev.has(midi)) return prev;
        const next = new Set(prev);
        next.add(midi);
        return next;
      });

      onNoteOn(midi, 0.84);
    },
    [disabled, onNoteOn]
  );

  const releasePointer = useCallback(
    (event: React.PointerEvent<HTMLButtonElement>, midi: number) => {
      const tracked = activePointersRef.current.get(event.pointerId);
      if (tracked !== midi) return;
      activePointersRef.current.delete(event.pointerId);

      setLocalPressed((prev) => {
        if (!prev.has(midi)) return prev;
        const next = new Set(prev);
        next.delete(midi);
        return next;
      });

      onNoteOff?.(midi);
    },
    [onNoteOff]
  );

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

  const getVisualState = (midi: number): PianoKeyVisualState => {
    const external = keyStates[midi];
    if (external && external !== 'idle') return external;
    if (localPressed.has(midi)) return 'pressed';
    return 'idle';
  };

  const lastNoteInfo = lastNoteMidi !== null ? getKeyInfo(lastNoteMidi) : undefined;
  const labelText =
    labelMode === 'notes' ? 'Notes' : labelMode === 'hotkeys' ? 'Keys' : 'Off';

  return (
    <section className="piano-fullscreen" aria-label="Interactive Landscape Acoustic Piano">
      {/* Slim Satin Walnut Fallboard Rail */}
      <div className="piano-rail">
        <div className="piano-rail-left">
          <div
            className={`piano-readout ${
              lastNoteInfo
                ? lastNoteTone === 'wrong'
                  ? 'is-wrong'
                  : 'is-active'
                : ''
            }`}
            aria-live="polite"
          >
            <span className="piano-readout-dot" />
            <span>{lastNoteInfo ? formatNoteDisplay(lastNoteInfo.midi) : 'Ready'}</span>
            {lastNoteInfo && (
              <span className="piano-readout-hz">{Math.round(lastNoteInfo.frequency)} Hz</span>
            )}
          </div>
          {railExtra}
        </div>

        <span className="piano-rail-brand">Piano Brains</span>

        <div className="piano-rail-controls">
          <button
            id="piano-toggle-labels"
            type="button"
            className={`rail-chip ${labelMode !== 'none' ? 'is-on' : ''}`}
            onClick={cycleLabelMode}
            title="Cycle key labels: Notes / Keyboard Keys / Off"
          >
            <Tag size={12} />
            <span>{labelText}</span>
          </button>

          <button
            id="piano-toggle-sustain"
            type="button"
            className={`rail-chip ${sustain ? 'is-on' : ''}`}
            onClick={toggleSustain}
            aria-pressed={sustain}
            title="Toggle acoustic sustain pedal"
          >
            <Waves size={12} />
            <span>Sustain</span>
          </button>

          <button
            id="piano-toggle-mute"
            type="button"
            className={`rail-chip ${muted ? 'is-muted' : ''}`}
            onClick={toggleMute}
            aria-pressed={muted}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          >
            {muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
          </button>
        </div>
      </div>

      {/* Classic Crimson Felt Damper Strip */}
      <div className="piano-felt-strip" aria-hidden="true" />

      {/* Full-Bleed Sculpted Keybed */}
      <div className={`piano-keybed-full ${disabled ? 'is-locked' : ''}`}>
        <div className="piano-white-row">
          {whiteKeys.map((key) => {
            const state = getVisualState(key.midi);
            const isMiddleC = key.midi === 60;

            return (
              <button
                key={key.midi}
                id={`piano-key-${key.midi}`}
                type="button"
                data-midi={key.midi}
                data-note={key.name}
                data-state={state}
                aria-label={`Piano key ${key.name}`}
                className={`piano-key-white state-${state}`}
                onPointerDown={(e) => handlePointerDown(e, key.midi)}
                onPointerUp={(e) => releasePointer(e, key.midi)}
                onPointerLeave={(e) => releasePointer(e, key.midi)}
                onPointerCancel={(e) => releasePointer(e, key.midi)}
              >
                {isMiddleC && <span className="middle-c-dot" title="Middle C (C4)" />}
                {labelMode === 'notes' && <span className="key-label-note">{key.name}</span>}
                {labelMode === 'hotkeys' && key.hotkey && (
                  <span className="key-label-hotkey">{key.hotkey}</span>
                )}
              </button>
            );
          })}
        </div>

        <div className="piano-black-layer">
          {blackKeys.map((key) => {
            const state = getVisualState(key.midi);
            const offsetRatio = BLACK_KEY_OFFSETS[key.pitchClass] ?? 0;
            const seamCenterPct = (key.whiteIndex + 1) * whiteWidthPct;
            const leftPct = seamCenterPct + offsetRatio * whiteWidthPct - blackWidthPct / 2;

            return (
              <button
                key={key.midi}
                id={`piano-key-${key.midi}`}
                type="button"
                data-midi={key.midi}
                data-note={key.name}
                data-state={state}
                aria-label={`Piano key ${key.name}`}
                style={{
                  left: `${leftPct}%`,
                  width: `${blackWidthPct}%`,
                }}
                className={`piano-key-black state-${state} ${
                  whiteKeysOnly ? 'is-muted-pool' : ''
                }`}
                onPointerDown={(e) => handlePointerDown(e, key.midi)}
                onPointerUp={(e) => releasePointer(e, key.midi)}
                onPointerLeave={(e) => releasePointer(e, key.midi)}
                onPointerCancel={(e) => releasePointer(e, key.midi)}
              >
                {labelMode === 'notes' && (
                  <span className="key-label-note">{key.pitchClass.replace('#', '♯')}</span>
                )}
                {labelMode === 'hotkeys' && key.hotkey && (
                  <span className="key-label-hotkey">{key.hotkey}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
