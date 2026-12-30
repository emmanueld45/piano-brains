import { useCallback, useEffect, useRef, useState } from 'react';
import { pianoEngine } from '../../audio/pianoEngine';
import type { GameProgressRecord, PianoKeyVisualState } from '../types';
import {
  TEMPO_CONFIG,
  generateMusicalSequence,
  type SequenceSettings,
} from './sequenceGenerator';

export type SequencePhase =
  | 'setup'     // Choosing starting level & settings before playing
  | 'preview'   // Automated playback lighting keys green
  | 'playing'   // Player's turn to recreate the sequence
  | 'mistake'   // Player hit a wrong note; still unlocked so they can keep trying or restart
  | 'success';  // Player matched the entire level sequence accurately

export interface SequenceRecallState {
  phase: SequencePhase;
  selectedStartLevel: number;
  currentLevel: number;
  sequence: number[];
  previewStepIndex: number;
  playerInputIndex: number;
  attemptsOnLevel: number;
  mistakesOnLevel: number;
  sessionStreak: number;
  lastPlayedMidi: number | null;
  lastNoteTone: 'normal' | 'correct' | 'wrong';
  wrongMidi: number | null;
  keyStates: Record<number, PianoKeyVisualState>;
  settings: SequenceSettings;
}

const DEFAULT_SETTINGS: SequenceSettings = {
  keyPool: 'chromatic',
  span: 'one-octave',
  tempo: 'standard',
};

interface UseSequenceRecallArgs {
  onUpdateProgress: (updater: (prev: GameProgressRecord) => GameProgressRecord) => void;
}

export function useSequenceRecall({ onUpdateProgress }: UseSequenceRecallArgs) {
  const [phase, setPhase] = useState<SequencePhase>('setup');
  const [selectedStartLevel, setSelectedStartLevel] = useState<number>(1);
  const [currentLevel, setCurrentLevel] = useState<number>(1);
  const [sequence, setSequence] = useState<number[]>([]);
  const [previewStepIndex, setPreviewStepIndex] = useState<number>(-1);
  const [playerInputIndex, setPlayerInputIndex] = useState<number>(0);
  const [attemptsOnLevel, setAttemptsOnLevel] = useState<number>(1);
  const [mistakesOnLevel, setMistakesOnLevel] = useState<number>(0);
  const [sessionStreak, setSessionStreak] = useState<number>(0);
  const [lastPlayedMidi, setLastPlayedMidi] = useState<number | null>(null);
  const [lastNoteTone, setLastNoteTone] = useState<'normal' | 'correct' | 'wrong'>('normal');
  const [wrongMidi, setWrongMidi] = useState<number | null>(null);
  const [keyStates, setKeyStates] = useState<Record<number, PianoKeyVisualState>>({});
  const [settings, setSettings] = useState<SequenceSettings>(DEFAULT_SETTINGS);

  const timersRef = useRef<number[]>([]);
  const playbackRunIdRef = useRef<number>(0);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  const scheduleTimer = useCallback((fn: () => void, delayMs: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, delayMs);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => {
    return () => {
      playbackRunIdRef.current += 1;
      clearTimers();
      pianoEngine.stopAll();
    };
  }, [clearTimers]);

  const playPreviewSequence = useCallback(
    (seq: number[], tempoSettings: SequenceSettings) => {
      playbackRunIdRef.current += 1;
      const runId = playbackRunIdRef.current;
      clearTimers();
      pianoEngine.unlock();

      const tempo = TEMPO_CONFIG[tempoSettings.tempo];
      setPhase('preview');
      setPreviewStepIndex(-1);
      setPlayerInputIndex(0);
      setWrongMidi(null);
      setKeyStates({});

      const initialLeadInMs = 340;

      seq.forEach((midi, idx) => {
        const startMs = initialLeadInMs + idx * tempo.stepMs;

        scheduleTimer(() => {
          if (playbackRunIdRef.current !== runId) return;
          setPreviewStepIndex(idx);
          setLastPlayedMidi(midi);
          setLastNoteTone('correct');
          setKeyStates({ [midi]: 'preview' });
          pianoEngine.playNote(midi, {
            velocity: 0.8,
            duration: tempo.noteDurationSec,
          });
        }, startMs);

        scheduleTimer(() => {
          if (playbackRunIdRef.current !== runId) return;
          setKeyStates({});
        }, startMs + tempo.holdVisualMs);
      });

      const totalEndMs = initialLeadInMs + seq.length * tempo.stepMs + 140;
      scheduleTimer(() => {
        if (playbackRunIdRef.current !== runId) return;
        setPreviewStepIndex(-1);
        setKeyStates({});
        setPhase('playing');
      }, totalEndMs);
    },
    [clearTimers, scheduleTimer]
  );

  /** Start playing at a specific level (with a freshly generated musical sequence) */
  const startLevel = useCallback(
    (level: number, overrideSettings?: SequenceSettings) => {
      const activeSettings = overrideSettings ?? settings;
      const safeLevel = Math.max(1, Math.floor(level));
      const newSeq = generateMusicalSequence(safeLevel, activeSettings);

      setCurrentLevel(safeLevel);
      setSelectedStartLevel(safeLevel);
      setSequence(newSeq);
      setAttemptsOnLevel(1);
      setMistakesOnLevel(0);
      setPlayerInputIndex(0);
      setWrongMidi(null);

      onUpdateProgress((prev) => ({
        ...prev,
        sessionsPlayed: prev.sessionsPlayed + 1,
        lastPlayedAt: new Date().toISOString(),
      }));

      playPreviewSequence(newSeq, activeSettings);
    },
    [onUpdateProgress, playPreviewSequence, settings]
  );

  /** Replay the exact current sequence preview (green notes) */
  const replayCurrentSequence = useCallback(() => {
    if (sequence.length === 0) return;
    setWrongMidi(null);
    playPreviewSequence(sequence, settings);
  }, [playPreviewSequence, sequence, settings]);

  /** Try the same level again with a fresh sequence */
  const retrySameLevelFresh = useCallback(() => {
    startLevel(currentLevel);
  }, [currentLevel, startLevel]);

  /** Restart from Level 1 */
  const restartFromLevelOne = useCallback(() => {
    setSessionStreak(0);
    startLevel(1);
  }, [startLevel]);

  /** Return to the pre-game Level Picker */
  const openLevelPicker = useCallback(() => {
    playbackRunIdRef.current += 1;
    clearTimers();
    pianoEngine.stopAll();
    setKeyStates({});
    setPreviewStepIndex(-1);
    setWrongMidi(null);
    setPhase('setup');
  }, [clearTimers]);

  /** Advance to Level N + 1 */
  const nextLevel = useCallback(() => {
    startLevel(currentLevel + 1);
  }, [currentLevel, startLevel]);

  const updateSettings = useCallback((partial: Partial<SequenceSettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
  }, []);

  const flashKeyState = useCallback(
    (midi: number, state: PianoKeyVisualState, durationMs: number) => {
      setKeyStates((prev) => ({ ...prev, [midi]: state }));
      scheduleTimer(() => {
        setKeyStates((prev) => {
          if (prev[midi] !== state) return prev;
          const next = { ...prev };
          delete next[midi];
          return next;
        });
      }, durationMs);
    },
    [scheduleTimer]
  );

  /** Handle user pressing a piano key */
  const handleNoteOn = useCallback(
    (midi: number, velocity = 0.82) => {
      pianoEngine.unlock();

      // Block clicks during automated preview so user sees the sequence cleanly
      if (phase === 'preview') return;

      // Always sound the realistic piano note they pressed
      pianoEngine.noteOn(midi, velocity);
      setLastPlayedMidi(midi);

      // In setup or after passing a level, let them freely warm up / explore on the piano
      if (phase === 'setup' || phase === 'success') {
        setLastNoteTone('normal');
        flashKeyState(midi, 'pressed', 260);
        return;
      }

      // Active gameplay ('playing' or recovering from 'mistake' — piano stays unlocked!)
      const activeCursor = phase === 'mistake' ? 0 : playerInputIndex;
      const expectedMidi = sequence[activeCursor];

      if (midi === expectedMidi) {
        // Correct note!
        setWrongMidi(null);
        setLastNoteTone('correct');
        flashKeyState(midi, 'correct', 360);

        const nextCursor = activeCursor + 1;
        setPlayerInputIndex(nextCursor);
        if (phase === 'mistake') {
          setPhase('playing');
        }

        // Did they recreate the entire sequence?
        if (nextCursor >= sequence.length) {
          setPhase('success');
          const nextStreak = sessionStreak + 1;
          setSessionStreak(nextStreak);

          onUpdateProgress((prev) => ({
            ...prev,
            highestLevelCleared: Math.max(prev.highestLevelCleared, currentLevel),
            totalNotesMatched: prev.totalNotesMatched + sequence.length,
            bestStreak: Math.max(prev.bestStreak, nextStreak),
            lastPlayedAt: new Date().toISOString(),
          }));

          scheduleTimer(() => {
            pianoEngine.playSuccessCadence();
          }, 260);
        }
      } else {
        // Wrong note! Highlight key red, reset cursor to 0 so they can keep trying immediately
        setWrongMidi(midi);
        setLastNoteTone('wrong');
        setMistakesOnLevel((m) => m + 1);
        setAttemptsOnLevel((a) => a + 1);
        setPlayerInputIndex(0);
        setSessionStreak(0);
        setPhase('mistake');
        flashKeyState(midi, 'wrong', 620);
      }
    },
    [
      currentLevel,
      flashKeyState,
      onUpdateProgress,
      phase,
      playerInputIndex,
      scheduleTimer,
      sequence,
      sessionStreak,
    ]
  );

  const handleNoteOff = useCallback((midi: number) => {
    pianoEngine.noteOff(midi);
  }, []);

  const state: SequenceRecallState = {
    phase,
    selectedStartLevel,
    currentLevel,
    sequence,
    previewStepIndex,
    playerInputIndex,
    attemptsOnLevel,
    mistakesOnLevel,
    sessionStreak,
    lastPlayedMidi,
    lastNoteTone,
    wrongMidi,
    keyStates,
    settings,
  };

  return {
    state,
    setSelectedStartLevel,
    updateSettings,
    startLevel,
    replayCurrentSequence,
    retrySameLevelFresh,
    restartFromLevelOne,
    openLevelPicker,
    nextLevel,
    handleNoteOn,
    handleNoteOff,
  };
}
