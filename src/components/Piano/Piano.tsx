import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FULL_PIANO_KEYS, type PianoKeyInfo } from '../../audio/musicTheory';
import { pianoEngine } from '../../audio/pianoEngine';
import type { KeyLabelMode, PianoKeyVisualState } from '../../games/types';
import './Piano.css';

export const ZOOM_PRESETS = [12, 15, 18, 21, 25] as const;

interface PianoProps {
  /** External visual states for keys ('preview', 'correct', 'wrong', 'pressed') */
  keyStates?: Record<number, PianoKeyVisualState>;
  /** Fired when user presses a key via touch, mouse, keyboard, or MIDI */
  onNoteOn: (midi: number, velocity?: number) => void;
  /** Fired when user releases a key */
  onNoteOff?: (midi: number) => void;
  /** Disable user key clicks during automated sequence preview */
  disabled?: boolean;
  /** Number of white keys visible across the screen (default 18 — ~2.5 octaves like mobile grand piano apps) */
  visibleWhiteCount?: number;
  /** Preferred starting MIDI note for the visible viewport (e.g. 60 = C4, 48 = C3) */
  focusStartMidi?: number;
  /** Increment to force re-centering the viewport onto focusStartMidi */
  focusVersion?: number;
  /** Visually soften black keys when white-keys-only mode is active */
  whiteKeysOnly?: boolean;
  /** Key label mode ('notes' | 'hotkeys' | 'none') */
  labelMode: KeyLabelMode;
}

/** Authentic acoustic black-key offsets relative to the seam between adjacent white keys */
const BLACK_KEY_OFFSETS: Record<string, number> = {
  'C#': -0.07,
  'D#': 0.07,
  'F#': -0.09,
  'G#': 0.0,
  'A#': 0.09,
};

export function Piano({
  keyStates = {},
  onNoteOn,
  onNoteOff,
  disabled = false,
  visibleWhiteCount = 18,
  focusStartMidi = 60,
  focusVersion = 0,
  whiteKeysOnly = false,
  labelMode,
}: PianoProps) {
  const { whiteKeys, blackKeys } = useMemo(() => {
    const whites: PianoKeyInfo[] = [];
    const blacks: PianoKeyInfo[] = [];
    for (const k of FULL_PIANO_KEYS) {
      if (k.isBlack) blacks.push(k);
      else whites.push(k);
    }
    return { whiteKeys: whites, blackKeys: blacks };
  }, []);

  const totalWhiteCount = whiteKeys.length; // 36 white keys (C2–C7)
  const clampedVisibleCount = Math.max(10, Math.min(totalWhiteCount, visibleWhiteCount));
  const maxStartIndex = Math.max(0, totalWhiteCount - clampedVisibleCount);

  const midiToWhiteIndex = useCallback(
    (midi: number) => {
      const idx = whiteKeys.findIndex((k) => k.midi >= midi);
      return idx === -1 ? 0 : idx;
    },
    [whiteKeys]
  );

  const [startWhiteIndex, setStartWhiteIndex] = useState<number>(() =>
    Math.max(0, Math.min(maxStartIndex, midiToWhiteIndex(focusStartMidi)))
  );
  const [isDraggingMinimap, setIsDraggingMinimap] = useState(false);
  const [localPressed, setLocalPressed] = useState<Set<number>>(() => new Set());

  const minimapRef = useRef<HTMLDivElement | null>(null);
  const activePointersRef = useRef<Map<number, number>>(new Map());

  // Re-center viewport when game requests focus change or zoom changes
  useEffect(() => {
    const target = Math.max(0, Math.min(maxStartIndex, midiToWhiteIndex(focusStartMidi)));
    setStartWhiteIndex(target);
  }, [focusStartMidi, focusVersion, maxStartIndex, midiToWhiteIndex]);

  // Keep startWhiteIndex within bounds if visibleWhiteCount increases
  useEffect(() => {
    setStartWhiteIndex((prev) => Math.max(0, Math.min(maxStartIndex, prev)));
  }, [maxStartIndex]);

  const handleKeyPointerDown = useCallback(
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

  const releaseKeyPointer = useCallback(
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

  // Interactive minimap drag-to-pan across the 61-key range
  const updatePanFromClientX = useCallback(
    (clientX: number) => {
      const el = minimapRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0) return;

      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const centeredIndex = ratio * totalWhiteCount - clampedVisibleCount / 2;
      const nextStart = Math.max(0, Math.min(maxStartIndex, centeredIndex));
      setStartWhiteIndex(nextStart);
    },
    [clampedVisibleCount, maxStartIndex, totalWhiteCount]
  );

  const handleMinimapPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    setIsDraggingMinimap(true);
    updatePanFromClientX(event.clientX);
  };

  const handleMinimapPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingMinimap) return;
    updatePanFromClientX(event.clientX);
  };

  const handleMinimapPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingMinimap) return;
    setIsDraggingMinimap(false);
    // Snap cleanly to nearest white key boundary so edges never cut a key in half
    setStartWhiteIndex((prev) => Math.max(0, Math.min(maxStartIndex, Math.round(prev))));
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const getVisualState = (midi: number): PianoKeyVisualState => {
    const external = keyStates[midi];
    if (external && external !== 'idle') return external;
    if (localPressed.has(midi)) return 'pressed';
    return 'idle';
  };

  // Geometry math for both minimap and full 61-key track
  const fullWhiteWidthPct = 100 / totalWhiteCount;
  const fullBlackWidthPct = fullWhiteWidthPct * 0.58;
  const minimapBlackWidthPct = fullWhiteWidthPct * 0.62;

  // Main track width relative to viewport: e.g. 36 / 18 = 200%
  const trackWidthPct = (totalWhiteCount / clampedVisibleCount) * 100;
  // TranslateX is relative to the track's own width
  const trackTranslatePct = -(startWhiteIndex / totalWhiteCount) * 100;

  // Minimap viewport highlight frame
  const minimapBoxLeftPct = (startWhiteIndex / totalWhiteCount) * 100;
  const minimapBoxWidthPct = (clampedVisibleCount / totalWhiteCount) * 100;

  const viewMinWhite = Math.floor(startWhiteIndex);
  const viewMaxWhite = Math.ceil(startWhiteIndex + clampedVisibleCount) - 1;

  return (
    <section className="piano-shell" aria-label="Interactive Full-Screen Landscape Piano">
      {/* Full 61-Key Interactive Minimap Overview Strip (Directly Above Keys) */}
      <div
        ref={minimapRef}
        id="piano-minimap"
        className="piano-minimap-bar"
        onPointerDown={handleMinimapPointerDown}
        onPointerMove={handleMinimapPointerMove}
        onPointerUp={handleMinimapPointerUp}
        onPointerCancel={handleMinimapPointerUp}
        role="slider"
        aria-label="Piano octave position"
        aria-valuemin={0}
        aria-valuemax={maxStartIndex}
        aria-valuenow={Math.round(startWhiteIndex)}
        title="Tap or drag to slide across octaves (C2–C7)"
      >
        <div className="minimap-white-row">
          {whiteKeys.map((key, idx) => {
            const state = getVisualState(key.midi);
            const inView = idx >= viewMinWhite && idx <= viewMaxWhite;
            return (
              <div
                key={key.midi}
                className={`minimap-white-key ${inView ? 'in-view' : ''} state-${state}`}
              />
            );
          })}
        </div>

        <div className="minimap-black-layer">
          {blackKeys.map((key) => {
            const state = getVisualState(key.midi);
            const inView = key.whiteIndex >= viewMinWhite && key.whiteIndex <= viewMaxWhite;
            const offset = BLACK_KEY_OFFSETS[key.pitchClass] ?? 0;
            const leftPct =
              (key.whiteIndex + 1) * fullWhiteWidthPct +
              offset * fullWhiteWidthPct -
              minimapBlackWidthPct / 2;

            return (
              <div
                key={key.midi}
                style={{ left: `${leftPct}%`, width: `${minimapBlackWidthPct}%` }}
                className={`minimap-black-key ${inView ? 'in-view' : ''} state-${state}`}
              />
            );
          })}
        </div>

        <div
          className="minimap-viewport-box"
          style={{
            left: `${minimapBoxLeftPct}%`,
            width: `${minimapBoxWidthPct}%`,
          }}
        />
      </div>

      {/* Main Full-Bleed Slender Playable Keybed */}
      <div className={`piano-viewport ${disabled ? 'is-locked' : ''}`}>
        <div
          className={`piano-track ${isDraggingMinimap ? 'is-dragging' : ''}`}
          style={{
            width: `${trackWidthPct}%`,
            transform: `translate3d(${trackTranslatePct}%, 0, 0)`,
          }}
        >
          {/* White Keys */}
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
                  onPointerDown={(e) => handleKeyPointerDown(e, key.midi)}
                  onPointerUp={(e) => releaseKeyPointer(e, key.midi)}
                  onPointerLeave={(e) => releaseKeyPointer(e, key.midi)}
                  onPointerCancel={(e) => releaseKeyPointer(e, key.midi)}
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

          {/* Black Keys */}
          <div className="piano-black-layer">
            {blackKeys.map((key) => {
              const state = getVisualState(key.midi);
              const offsetRatio = BLACK_KEY_OFFSETS[key.pitchClass] ?? 0;
              const seamCenterPct = (key.whiteIndex + 1) * fullWhiteWidthPct;
              const leftPct =
                seamCenterPct + offsetRatio * fullWhiteWidthPct - fullBlackWidthPct / 2;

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
                    width: `${fullBlackWidthPct}%`,
                  }}
                  className={`piano-key-black state-${state} ${
                    whiteKeysOnly ? 'is-muted-pool' : ''
                  }`}
                  onPointerDown={(e) => handleKeyPointerDown(e, key.midi)}
                  onPointerUp={(e) => releaseKeyPointer(e, key.midi)}
                  onPointerLeave={(e) => releaseKeyPointer(e, key.midi)}
                  onPointerCancel={(e) => releaseKeyPointer(e, key.midi)}
                >
                  {labelMode === 'notes' && (
                    <span className="key-label-note">
                      {key.name.replace('#', '♯')}
                    </span>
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
    </section>
  );
}
