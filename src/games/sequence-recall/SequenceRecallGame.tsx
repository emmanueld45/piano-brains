import { useEffect } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Play,
  RotateCcw,
  RefreshCw,
  SlidersHorizontal,
  Check,
  AlertCircle,
  Trophy,
  Volume2,
  Minus,
  Plus,
} from 'lucide-react';
import { formatNoteDisplay } from '../../audio/musicTheory';
import { Piano } from '../../components/Piano/Piano';
import { useKeyboardPiano } from '../../hooks/useKeyboardPiano';
import type { GameRuntimeProps } from '../types';
import {
  TEMPO_CONFIG,
  getSpanBounds,
  type KeyPoolMode,
  type SpanMode,
  type TempoMode,
} from './sequenceGenerator';
import { useSequenceRecall } from './useSequenceRecall';
import './SequenceRecall.css';

const QUICK_LEVELS = Array.from({ length: 16 }, (_, idx) => idx + 1);

export function SequenceRecallGame({
  onExit,
  labelMode,
  onChangeLabelMode,
  progress,
  onUpdateProgress,
}: GameRuntimeProps) {
  const {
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
  } = useSequenceRecall({ onUpdateProgress });

  useKeyboardPiano({
    enabled: state.phase !== 'preview' && state.phase !== 'setup',
    onNoteOn: handleNoteOn,
    onNoteOff: handleNoteOff,
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'Space' || event.repeat) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'BUTTON' || target.tagName === 'INPUT')) return;
      if (state.phase === 'playing' || state.phase === 'mistake') {
        event.preventDefault();
        replayCurrentSequence();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [replayCurrentSequence, state.phase]);

  const spanBounds = getSpanBounds(state.settings.span);

  const renderHudStatus = () => {
    switch (state.phase) {
      case 'setup':
        return <span className="hud-status">Sequence Recall · Choose a level to begin</span>;
      case 'preview':
        return (
          <span className="hud-status is-preview">
            <Volume2 size={15} />
            Watch green keys · {Math.max(1, state.previewStepIndex + 1)}/{state.sequence.length}
          </span>
        );
      case 'playing':
        return (
          <span className="hud-status">
            Your turn · Note {state.playerInputIndex + 1} of {state.sequence.length}
          </span>
        );
      case 'mistake':
        return (
          <span className="hud-status is-mistake">
            <AlertCircle size={15} />
            Wrong ({state.wrongMidi !== null ? formatNoteDisplay(state.wrongMidi) : 'miss'}) — try again from note 1
          </span>
        );
      case 'success':
        return (
          <span className="hud-status is-success">
            <Trophy size={15} />
            Level {state.currentLevel} Cleared!
          </span>
        );
    }
  };

  return (
    <div className="game-screen">
      {/* Slim Native App Top HUD */}
      <header className={`game-hud phase-${state.phase}`}>
        <div className="hud-left">
          <button
            id="seq-back-btn"
            type="button"
            className="app-btn app-btn-icon"
            onClick={onExit}
            aria-label="Back to Games"
            title="Back to Games"
          >
            <ArrowLeft size={16} />
          </button>

          <button
            id="seq-change-level-btn"
            type="button"
            className="hud-level-chip"
            onClick={openLevelPicker}
            title="Change level or settings"
          >
            <SlidersHorizontal size={13} />
            <span>
              LVL {state.phase === 'setup' ? state.selectedStartLevel : state.currentLevel}
            </span>
          </button>
        </div>

        <div className="hud-center">
          {renderHudStatus()}

          {state.phase !== 'setup' && state.sequence.length > 0 && (
            <div className="hud-slots" aria-label="Sequence progress">
              {state.sequence.map((midi, idx) => {
                const isPreviewing = state.phase === 'preview' && state.previewStepIndex === idx;
                const isMatched =
                  state.phase === 'success' ||
                  (state.phase === 'playing' && idx < state.playerInputIndex);
                const isNext = state.phase === 'playing' && idx === state.playerInputIndex;
                const isMistakeStart = state.phase === 'mistake' && idx === 0;

                let cls = 'hud-slot';
                if (isPreviewing) cls += ' is-previewing';
                else if (isMatched) cls += ' is-matched';
                else if (isMistakeStart) cls += ' is-mistake-cursor';
                else if (isNext) cls += ' is-next';

                return (
                  <span key={`${idx}-${midi}`} className={cls}>
                    {isMatched || state.phase === 'success' ? formatNoteDisplay(midi) : idx + 1}
                  </span>
                );
              })}
            </div>
          )}
        </div>

        <div className="hud-right">
          {state.phase === 'success' ? (
            <>
              <button
                id="seq-replay-same-level-btn"
                type="button"
                className="app-btn"
                onClick={retrySameLevelFresh}
                title="Try this level again"
              >
                <RefreshCw size={14} />
                <span className="hud-btn-label">Replay Lvl</span>
              </button>
              <button
                id="seq-next-level-btn"
                type="button"
                className="app-btn app-btn-emerald"
                onClick={nextLevel}
              >
                <span>Lvl {state.currentLevel + 1}</span>
                <ArrowRight size={15} />
              </button>
            </>
          ) : state.phase !== 'setup' ? (
            <>
              <button
                id="seq-replay-preview-btn"
                type="button"
                className="app-btn app-btn-brass"
                disabled={state.phase === 'preview'}
                onClick={replayCurrentSequence}
                title="Replay sequence preview (Space)"
              >
                <Play size={13} fill="currentColor" />
                <span className="hud-btn-label">Replay</span>
              </button>

              <button
                id="seq-try-same-level-btn"
                type="button"
                className="app-btn"
                disabled={state.phase === 'preview'}
                onClick={retrySameLevelFresh}
                title="Try same level with a new sequence"
              >
                <RefreshCw size={14} />
                <span className="hud-btn-label">Same Lvl</span>
              </button>

              <button
                id="seq-start-over-btn"
                type="button"
                className={`app-btn ${state.phase === 'mistake' ? 'app-btn-danger' : ''}`}
                disabled={state.phase === 'preview'}
                onClick={restartFromLevelOne}
                title="Start over from Level 1"
              >
                <RotateCcw size={14} />
                <span className="hud-btn-label">Lvl 1</span>
              </button>
            </>
          ) : null}
        </div>
      </header>

      {/* Non-blocking Level Cleared Floating Banner */}
      {state.phase === 'success' && (
        <div className="success-toast" role="status">
          <span className="success-toast-text">
            <Trophy size={16} color="#4ade80" />
            Level {state.currentLevel} matched!
          </span>
          <button
            type="button"
            className="app-btn app-btn-emerald"
            onClick={nextLevel}
          >
            <span>Next · Level {state.currentLevel + 1}</span>
            <ArrowRight size={15} />
          </button>
        </div>
      )}

      {/* Full-Screen Edge-to-Edge Landscape Piano */}
      <Piano
        keyStates={state.keyStates}
        onNoteOn={handleNoteOn}
        onNoteOff={handleNoteOff}
        disabled={state.phase === 'preview' || state.phase === 'setup'}
        visibleRange={{ startMidi: spanBounds.minMidi, endMidi: spanBounds.maxMidi }}
        whiteKeysOnly={state.settings.keyPool === 'white'}
        labelMode={labelMode}
        onChangeLabelMode={onChangeLabelMode}
        lastNoteMidi={state.lastPlayedMidi}
        lastNoteTone={state.lastNoteTone}
      />

      {/* Floating Pre-Game Level Selection Sheet (Appears before playing or when tapping LVL) */}
      {state.phase === 'setup' && (
        <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-label="Select Level">
          <div className="level-sheet">
            <div className="sheet-header">
              <div className="sheet-title-wrap">
                <button
                  type="button"
                  className="app-btn app-btn-icon"
                  onClick={onExit}
                  aria-label="Back to Games"
                >
                  <ArrowLeft size={16} />
                </button>
                <div>
                  <h1 className="sheet-title">Sequence Recall</h1>
                  <p className="sheet-subtitle">
                    Green keys play the melody — recreate it cleanly to clear the level.
                  </p>
                </div>
              </div>

              {progress.highestLevelCleared > 0 && (
                <span className="sheet-best-pill">
                  <Trophy size={13} />
                  Best: Lvl {progress.highestLevelCleared}
                </span>
              )}
            </div>

            <div className="sheet-level-bar">
              <span className="sheet-label">Select Level (Level N = N Notes)</span>
              <div className="sheet-stepper">
                <button
                  id="seq-level-dec"
                  type="button"
                  className="stepper-btn"
                  disabled={state.selectedStartLevel <= 1}
                  onClick={() => setSelectedStartLevel((l) => Math.max(1, l - 1))}
                  aria-label="Decrease level"
                >
                  <Minus size={13} />
                </button>
                <span className="stepper-val">Lvl {state.selectedStartLevel}</span>
                <button
                  id="seq-level-inc"
                  type="button"
                  className="stepper-btn"
                  disabled={state.selectedStartLevel >= 50}
                  onClick={() => setSelectedStartLevel((l) => Math.min(50, l + 1))}
                  aria-label="Increase level"
                >
                  <Plus size={13} />
                </button>
              </div>
            </div>

            <div className="sheet-level-grid" role="radiogroup" aria-label="Choose starting level">
              {QUICK_LEVELS.map((lvl) => {
                const isSelected = state.selectedStartLevel === lvl;
                const isCleared = lvl <= progress.highestLevelCleared;

                return (
                  <button
                    key={lvl}
                    id={`seq-select-level-${lvl}`}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    className={`level-tile ${isSelected ? 'is-selected' : ''} ${
                      isCleared ? 'is-cleared' : ''
                    }`}
                    onClick={() => setSelectedStartLevel(lvl)}
                  >
                    {isCleared && (
                      <span className="level-tile-check">
                        <Check size={11} strokeWidth={3} />
                      </span>
                    )}
                    <span className="level-tile-num">{lvl}</span>
                    <span className="level-tile-sub">
                      {lvl === 1 ? '1 note' : `${lvl} notes`}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="sheet-footer">
              <div className="sheet-controls">
                <div className="sheet-control-group">
                  <span className="sheet-label">Keys</span>
                  <div className="app-segmented">
                    {(['white', 'chromatic'] as KeyPoolMode[]).map((mode) => (
                      <button
                        key={mode}
                        id={`seq-pool-${mode}`}
                        type="button"
                        className="app-seg-item"
                        aria-pressed={state.settings.keyPool === mode}
                        onClick={() => updateSettings({ keyPool: mode })}
                      >
                        {mode === 'white' ? 'White' : 'All (♯/♭)'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="sheet-control-group">
                  <span className="sheet-label">Piano</span>
                  <div className="app-segmented">
                    {(['one-octave', 'two-octaves'] as SpanMode[]).map((span) => (
                      <button
                        key={span}
                        id={`seq-span-${span}`}
                        type="button"
                        className="app-seg-item"
                        aria-pressed={state.settings.span === span}
                        onClick={() => updateSettings({ span })}
                      >
                        {span === 'one-octave' ? '1 Oct' : '2 Oct'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="sheet-control-group">
                  <span className="sheet-label">Tempo</span>
                  <div className="app-segmented">
                    {(['relaxed', 'standard', 'brisk'] as TempoMode[]).map((tempo) => (
                      <button
                        key={tempo}
                        id={`seq-tempo-${tempo}`}
                        type="button"
                        className="app-seg-item"
                        aria-pressed={state.settings.tempo === tempo}
                        onClick={() => updateSettings({ tempo })}
                      >
                        {TEMPO_CONFIG[tempo].label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <button
                id="seq-start-button"
                type="button"
                className="app-btn app-btn-emerald app-btn-lg"
                onClick={() => startLevel(state.selectedStartLevel)}
              >
                <Play size={16} fill="currentColor" />
                <span>Play Level {state.selectedStartLevel}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
