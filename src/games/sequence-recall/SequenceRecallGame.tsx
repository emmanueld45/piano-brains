import { useEffect } from 'react';
import {
  Play,
  RotateCcw,
  RefreshCw,
  ArrowRight,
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

  // Connect computer keyboard & MIDI keyboard to the game
  useKeyboardPiano({
    enabled: state.phase !== 'preview',
    onNoteOn: handleNoteOn,
    onNoteOff: handleNoteOff,
  });

  // Convenient Spacebar shortcut to replay sequence preview during play or after a mistake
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
  const activePool = {
    minMidi: spanBounds.minMidi,
    maxMidi: spanBounds.maxMidi,
    whiteOnly: state.settings.keyPool === 'white',
  };

  const renderStatusMessage = () => {
    switch (state.phase) {
      case 'preview':
        return (
          <span className="seq-status-text is-preview">
            <Volume2 size={17} />
            Watch &amp; listen — note {Math.max(1, state.previewStepIndex + 1)} of {state.sequence.length}
          </span>
        );
      case 'playing':
        return (
          <span className="seq-status-text">
            Your turn — play note {state.playerInputIndex + 1} of {state.sequence.length}
          </span>
        );
      case 'mistake':
        return (
          <span className="seq-status-text is-mistake">
            <AlertCircle size={17} />
            Wrong note ({state.wrongMidi !== null ? formatNoteDisplay(state.wrongMidi) : 'missed'}) — keep trying from note 1, replay, or restart
          </span>
        );
      case 'success':
        return (
          <span className="seq-status-text is-success">
            <Trophy size={17} />
            Level {state.currentLevel} cleared! Exact {state.sequence.length}-note sequence matched.
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="seq-game">
      {state.phase === 'setup' ? (
        <section className="seq-setup-panel" aria-label="Sequence Recall Level Selection">
          <div className="seq-setup-header">
            <div className="seq-setup-title-group">
              <span className="seq-setup-eyebrow">Game 01 · Musical Memory</span>
              <h1 className="seq-setup-title">Sequence Recall</h1>
              <p className="seq-setup-desc">
                Watch and listen as a sequence plays in <strong>green</strong>, then recreate the exact same notes on the piano.
                Level 1 starts with 1 note, Level 2 plays 2 notes, and each level adds one more note to master.
              </p>
            </div>

            {progress.highestLevelCleared > 0 && (
              <div className="seq-best-badge">
                <Trophy size={15} color="#a67b37" />
                <span>
                  Best cleared: <strong>Level {progress.highestLevelCleared}</strong>
                </span>
              </div>
            )}
          </div>

          {/* Select Starting Level Before Playing */}
          <div className="seq-level-section">
            <div className="seq-section-row">
              <span className="seq-section-label">Choose Starting Level</span>

              <div className="seq-custom-level">
                <span>Custom:</span>
                <button
                  id="seq-level-dec"
                  type="button"
                  className="seq-stepper-btn"
                  disabled={state.selectedStartLevel <= 1}
                  onClick={() => setSelectedStartLevel((l) => Math.max(1, l - 1))}
                  aria-label="Decrease level"
                >
                  <Minus size={14} />
                </button>
                <span className="seq-stepper-value">Lvl {state.selectedStartLevel}</span>
                <button
                  id="seq-level-inc"
                  type="button"
                  className="seq-stepper-btn"
                  disabled={state.selectedStartLevel >= 50}
                  onClick={() => setSelectedStartLevel((l) => Math.min(50, l + 1))}
                  aria-label="Increase level"
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>

            <div className="seq-level-grid" role="radiogroup" aria-label="Select level">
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
                    className={`seq-level-tile ${isSelected ? 'is-selected' : ''} ${
                      isCleared ? 'is-cleared' : ''
                    }`}
                    onClick={() => setSelectedStartLevel(lvl)}
                  >
                    {isCleared && (
                      <span className="seq-level-check" title="Cleared">
                        <Check size={12} strokeWidth={2.8} />
                      </span>
                    )}
                    <span className="seq-level-num">{lvl}</span>
                    <span className="seq-level-notes">
                      {lvl === 1 ? '1 note' : `${lvl} notes`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Range, Note Pool & Tempo Settings + Start CTA */}
          <div className="seq-options-footer">
            <div className="seq-options-groups">
              <div className="seq-option-group">
                <span className="seq-option-label">Keys</span>
                <div className="segmented" role="group" aria-label="Key pool">
                  {(['white', 'chromatic'] as KeyPoolMode[]).map((mode) => (
                    <button
                      key={mode}
                      id={`seq-pool-${mode}`}
                      type="button"
                      className="segmented-option"
                      aria-pressed={state.settings.keyPool === mode}
                      onClick={() => updateSettings({ keyPool: mode })}
                    >
                      {mode === 'white' ? 'White Keys' : 'All Keys (♯/♭)'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="seq-option-group">
                <span className="seq-option-label">Range</span>
                <div className="segmented" role="group" aria-label="Octave range">
                  {(['one-octave', 'two-octaves'] as SpanMode[]).map((span) => (
                    <button
                      key={span}
                      id={`seq-span-${span}`}
                      type="button"
                      className="segmented-option"
                      aria-pressed={state.settings.span === span}
                      onClick={() => updateSettings({ span })}
                    >
                      {span === 'one-octave' ? '1 Octave (C4–C5)' : '2 Octaves (C3–C5)'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="seq-option-group">
                <span className="seq-option-label">Tempo</span>
                <div className="segmented" role="group" aria-label="Playback tempo">
                  {(['relaxed', 'standard', 'brisk'] as TempoMode[]).map((tempo) => (
                    <button
                      key={tempo}
                      id={`seq-tempo-${tempo}`}
                      type="button"
                      className="segmented-option"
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
              className="btn btn-emerald btn-lg"
              onClick={() => startLevel(state.selectedStartLevel)}
            >
              <Play size={17} fill="currentColor" />
              <span>
                Start Level {state.selectedStartLevel} ({state.selectedStartLevel}{' '}
                {state.selectedStartLevel === 1 ? 'Note' : 'Notes'})
              </span>
            </button>
          </div>
        </section>
      ) : (
        <section
          className={`seq-stage-bar phase-${state.phase}`}
          aria-label="Active Sequence Recall Round"
        >
          <div className="seq-stage-top">
            <div className="seq-stage-meta">
              <div className="seq-level-pill">
                LVL {state.currentLevel}
                <span>
                  {state.sequence.length} {state.sequence.length === 1 ? 'note' : 'notes'}
                </span>
              </div>
              {renderStatusMessage()}
            </div>

            <div className="seq-stage-actions">
              {state.phase === 'success' ? (
                <>
                  <button
                    id="seq-next-level-btn"
                    type="button"
                    className="btn btn-emerald"
                    onClick={nextLevel}
                  >
                    <span>Next: Level {state.currentLevel + 1}</span>
                    <ArrowRight size={16} />
                  </button>
                  <button
                    id="seq-replay-same-level-btn"
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={retrySameLevelFresh}
                  >
                    <RefreshCw size={14} />
                    <span>New Lvl {state.currentLevel}</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    id="seq-replay-preview-btn"
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={state.phase === 'preview'}
                    onClick={replayCurrentSequence}
                    title="Hear and watch the exact sequence again (Space)"
                  >
                    <Play size={14} fill="currentColor" />
                    <span>Replay Sequence</span>
                  </button>

                  <button
                    id="seq-try-same-level-btn"
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={state.phase === 'preview'}
                    onClick={retrySameLevelFresh}
                    title="Generate a fresh sequence for this same level"
                  >
                    <RefreshCw size={14} />
                    <span>Try Same Level</span>
                  </button>

                  <button
                    id="seq-start-over-btn"
                    type="button"
                    className={`btn btn-sm ${
                      state.phase === 'mistake' ? 'btn-danger-soft' : 'btn-secondary'
                    }`}
                    disabled={state.phase === 'preview'}
                    onClick={restartFromLevelOne}
                    title="Reset back to Level 1"
                  >
                    <RotateCcw size={14} />
                    <span>Start Over (Lvl 1)</span>
                  </button>
                </>
              )}

              <button
                id="seq-change-level-btn"
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={openLevelPicker}
              >
                <SlidersHorizontal size={14} />
                <span>Levels</span>
              </button>
            </div>
          </div>

          {/* Sequence Slots Progress Strip */}
          <div className="seq-slots-row" aria-label="Sequence progress">
            {state.sequence.map((midi, idx) => {
              const isPreviewing = state.phase === 'preview' && state.previewStepIndex === idx;
              const isMatched =
                state.phase === 'success' ||
                (state.phase === 'playing' && idx < state.playerInputIndex);
              const isNext = state.phase === 'playing' && idx === state.playerInputIndex;
              const isMistakeStart = state.phase === 'mistake' && idx === 0;

              let slotClass = 'seq-slot';
              if (isPreviewing) slotClass += ' is-previewing';
              else if (isMatched) slotClass += ' is-matched';
              else if (isMistakeStart) slotClass += ' is-mistake-cursor';
              else if (isNext) slotClass += ' is-next';

              const showNoteName = isMatched || state.phase === 'success';

              return (
                <div
                  key={`${idx}-${midi}`}
                  className={slotClass}
                  aria-label={`Step ${idx + 1}`}
                >
                  {showNoteName ? formatNoteDisplay(midi) : idx + 1}
                </div>
              );
            })}
          </div>

          {/* Contextual Hint & Stats Row */}
          <div className="seq-feedback-strip">
            <span>
              {state.phase === 'preview' &&
                'Follow the green keys closely — the piano unlocks as soon as the sequence finishes.'}
              {state.phase === 'playing' &&
                'Press the keys in order to pass this level. Press Space anytime to replay the preview.'}
              {state.phase === 'mistake' &&
                'No pressure — start playing from note 1 right away, replay the preview, try a fresh sequence on this level, or start over.'}
              {state.phase === 'success' &&
                `Perfect recall! You can warm up on the piano below or continue straight to Level ${
                  state.currentLevel + 1
                }.`}
            </span>

            <div className="seq-feedback-stats">
              <span>Attempt #{state.attemptsOnLevel}</span>
              <span>Streak: {state.sessionStreak}</span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={onExit}
                style={{ padding: '2px 8px', fontSize: '0.76rem' }}
              >
                Leave Game
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Realistic Landscape Piano */}
      <Piano
        keyStates={state.keyStates}
        onNoteOn={handleNoteOn}
        onNoteOff={handleNoteOff}
        disabled={state.phase === 'preview'}
        labelMode={labelMode}
        onChangeLabelMode={onChangeLabelMode}
        activePool={activePool}
        lastNoteMidi={state.lastPlayedMidi}
        lastNoteTone={state.lastNoteTone}
        showFeedbackLegend
      />
    </div>
  );
}
