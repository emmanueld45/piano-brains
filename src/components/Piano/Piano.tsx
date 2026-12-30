import { useCallback, useMemo, useRef, useState } from 'react';
import { Volume2, VolumeX, Tag, Waves } from 'lucide-react';
import { PIANO_KEYS, formatNoteDisplay, getKeyInfo, type PianoKeyInfo } from '../../audio/musicTheory';
import { pianoEngine } from '../../audio/pianoEngine';
import type { KeyLabelMode, PianoKeyVisualState } from '../../games/types';
import './Piano.css';

export interface ActivePoolHint {
  minMidi: number;
  maxMidi: number;
  whiteOnly?: boolean;
}

interface PianoProps {
  /** External visual states for keys (e.g. 'preview', 'correct', 'wrong', 'pressed') */
  keyStates?: Record<number, PianoKeyVisualState>;
  /** Fired when user presses a key via mouse, touch, keyboard, or MIDI */
  onNoteOn: (midi: number, velocity?: number) => void;
  /** Fired when user releases a key */
  onNoteOff?: (midi: number) => void;
  /** Disable user interaction (e.g. during automated sequence preview) */
  disabled?: boolean;
  /** Current key label display mode */
  labelMode: KeyLabelMode;
  onChangeLabelMode: (mode: KeyLabelMode) => void;
  /** Optional range hint gently shading keys outside the active note pool */
  activePool?: ActivePoolHint;
  /** Optional last note displayed on the fallboard readout */
  lastNoteMidi?: number | null;
  lastNoteTone?: 'normal' | 'correct' | 'wrong';
  /** Optional legend toggle in cabinet footer */
  showFeedbackLegend?: boolean;
}

/**
 * True acoustic black-key horizontal offset ratios relative to the seam
 * between adjacent white keys (in fractions of a white-key width).
 */
const BLACK_KEY_OFFSETS: Record<string, number> = {
  'C#': -0.075,
  'D#': 0.075,
  'F#': -0.095,
  'G#': 0.0,
  'A#': 0.095,
};

export function Piano({
  keyStates = {},
  onNoteOn,
  onNoteOff,
  disabled = false,
  labelMode,
  onChangeLabelMode,
  activePool,
  lastNoteMidi = null,
  lastNoteTone = 'normal',
  showFeedbackLegend = true,
}: PianoProps) {
  const [localPressed, setLocalPressed] = useState<Set<number>>(() => new Set());
  const [muted, setMuted] = useState(() => pianoEngine.isMuted());
  const [sustain, setSustain] = useState(() => pianoEngine.isSustainEnabled());
  const activePointersRef = useRef<Map<number, number>>(new Map());

  const { whiteKeys, blackKeys } = useMemo(() => {
    const whites: PianoKeyInfo[] = [];
    const blacks: PianoKeyInfo[] = [];
    for (const k of PIANO_KEYS) {
      if (k.isBlack) blacks.push(k);
      else whites.push(k);
    }
    return { whiteKeys: whites, blackKeys: blacks };
  }, []);

  const whiteCount = whiteKeys.length;
  const whiteWidthPct = 100 / whiteCount;
  const blackWidthPct = whiteWidthPct * 0.62;

  const isOutOfRange = useCallback(
    (key: PianoKeyInfo) => {
      if (!activePool) return false;
      if (key.midi < activePool.minMidi || key.midi > activePool.maxMidi) return true;
      if (activePool.whiteOnly && key.isBlack) return true;
      return false;
    },
    [activePool]
  );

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

      onNoteOn(midi, 0.82);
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
    const idx = order.indexOf(labelMode);
    onChangeLabelMode(order[(idx + 1) % order.length]);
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

  const labelButtonText =
    labelMode === 'notes' ? 'Labels: Notes' : labelMode === 'hotkeys' ? 'Labels: Keys' : 'Labels: Off';

  return (
    <section className="piano-stage" aria-label="Interactive Acoustic Piano">
      <div className="piano-cabinet">
        {/* Walnut Fallboard & Instrument Controls */}
        <div className="piano-fallboard">
          <div className="piano-fallboard-left">
            <div
              className={`piano-note-readout ${
                lastNoteInfo
                  ? lastNoteTone === 'wrong'
                    ? 'is-wrong'
                    : 'is-active'
                  : ''
              }`}
              aria-live="polite"
            >
              <span className="piano-note-readout-dot" />
              <span>{lastNoteInfo ? formatNoteDisplay(lastNoteInfo.midi) : 'Ready'}</span>
              {lastNoteInfo && (
                <span className="piano-note-readout-freq">
                  {Math.round(lastNoteInfo.frequency)} Hz
                </span>
              )}
            </div>
          </div>

          <div className="piano-brand-emblem">
            <span className="piano-brand-title">Piano Brains</span>
            <span className="piano-brand-sub">Concert 25 · C3 – C5</span>
          </div>

          <div className="piano-fallboard-controls">
            <button
              id="piano-toggle-labels"
              type="button"
              className={`fallboard-btn ${labelMode !== 'none' ? 'is-on' : ''}`}
              onClick={cycleLabelMode}
              title="Switch key labels between Note names, Computer keyboard keys, or Hidden"
            >
              <Tag size={13} />
              <span>{labelButtonText}</span>
            </button>

            <button
              id="piano-toggle-sustain"
              type="button"
              className={`fallboard-btn ${sustain ? 'is-on' : ''}`}
              onClick={toggleSustain}
              aria-pressed={sustain}
              title="Toggle acoustic sustain damper pedal"
            >
              <Waves size={13} />
              <span>Sustain</span>
            </button>

            <button
              id="piano-toggle-mute"
              type="button"
              className={`fallboard-btn ${muted ? 'is-muted' : ''}`}
              onClick={toggleMute}
              aria-pressed={muted}
              title={muted ? 'Unmute piano audio' : 'Mute piano audio'}
            >
              {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
            </button>
          </div>
        </div>

        {/* Classic Crimson Keybed Felt Strip */}
        <div className="piano-felt-strip" aria-hidden="true" />

        {/* Playable Keybed */}
        <div className="piano-keybed-wrap">
          <div className={`piano-keybed ${disabled ? 'is-locked' : ''}`}>
            {/* White Keys */}
            <div className="piano-white-keys">
              {whiteKeys.map((key) => {
                const state = getVisualState(key.midi);
                const outOfRange = isOutOfRange(key);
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
                    className={`piano-key-white state-${state} ${outOfRange ? 'is-out-of-range' : ''}`}
                    onPointerDown={(e) => handlePointerDown(e, key.midi)}
                    onPointerUp={(e) => releasePointer(e, key.midi)}
                    onPointerLeave={(e) => releasePointer(e, key.midi)}
                    onPointerCancel={(e) => releasePointer(e, key.midi)}
                  >
                    {isMiddleC && <span className="middle-c-dot" title="Middle C (C4)" />}
                    {labelMode === 'notes' && (
                      <span className="key-label-note">{key.name}</span>
                    )}
                    {labelMode === 'hotkeys' && key.hotkey && (
                      <span className="key-label-hotkey">{key.hotkey}</span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Black Keys (Positioned with true acoustic piano geometry) */}
            <div className="piano-black-keys">
              {blackKeys.map((key) => {
                const state = getVisualState(key.midi);
                const outOfRange = isOutOfRange(key);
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
                    className={`piano-key-black state-${state} ${outOfRange ? 'is-out-of-range' : ''}`}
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
        </div>

        {/* Instrument Footer Bar */}
        <div className="piano-cabinet-footer">
          <span>Click, tap, play with keyboard (Z–M / Q–I), or connect a MIDI keyboard</span>
          {showFeedbackLegend && (
            <div className="piano-legend">
              <span className="piano-legend-item">
                <span className="legend-swatch green" /> Preview / Correct
              </span>
              <span className="piano-legend-item">
                <span className="legend-swatch red" /> Wrong Note
              </span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
