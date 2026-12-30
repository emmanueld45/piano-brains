import { ArrowRight, Ear, Layers, Music, Piano as PianoIcon, Sparkles, Clock } from 'lucide-react';
import { GAME_REGISTRY } from '../games/registry';
import type { GameDefinition, GameProgressRecord } from '../games/types';
import './GameHub.css';

interface GameHubProps {
  onSelectGame: (gameId: string) => void;
  getProgress: (gameId: string) => GameProgressRecord;
}

function renderGameIcon(iconName: GameDefinition['iconName']) {
  switch (iconName) {
    case 'sparkles':
      return <Sparkles size={15} />;
    case 'piano':
      return <PianoIcon size={15} />;
    case 'layers':
      return <Layers size={15} />;
    case 'ear':
      return <Ear size={15} />;
    default:
      return <Music size={15} />;
  }
}

export function GameHub({ onSelectGame, getProgress }: GameHubProps) {
  const playableGames = GAME_REGISTRY.filter((g) => g.status === 'playable');
  const upcomingGames = GAME_REGISTRY.filter((g) => g.status === 'coming-soon');

  return (
    <div className="hub">
      <section className="hub-hero">
        <div className="hub-hero-copy">
          <span className="hub-hero-kicker">Acoustic Piano Brain Training</span>
          <h1 className="hub-hero-title">Train your musical memory at the keys.</h1>
          <p className="hub-hero-subtitle">
            Build razor-sharp note recall, chord intuition, and melodic focus on a realistic
            two-octave landscape grand piano—designed to expand with new brain games as you grow.
          </p>
        </div>

        <div className="hub-hero-actions">
          <button
            id="hub-cta-sequence-recall"
            type="button"
            className="btn btn-emerald btn-lg"
            onClick={() => onSelectGame('sequence-recall')}
          >
            <span>Play Sequence Recall</span>
            <ArrowRight size={17} />
          </button>
          <button
            id="hub-cta-free-play"
            type="button"
            className="btn btn-secondary btn-lg"
            onClick={() => onSelectGame('free-play')}
          >
            <span>Open Free Play</span>
          </button>
        </div>
      </section>

      <section className="hub-section" aria-label="Available Piano Games">
        <div className="hub-section-header">
          <h2 className="hub-section-title">Training Modes</h2>
          <span className="hub-section-meta">
            {playableGames.length} playable · {upcomingGames.length} planned
          </span>
        </div>

        <div className="hub-grid">
          {GAME_REGISTRY.map((game) => {
            const isPlayable = game.status === 'playable';
            const isFeatured = game.id === 'sequence-recall';
            const progress = getProgress(game.id);

            return (
              <article
                key={game.id}
                className={`game-card ${isPlayable ? 'is-playable' : 'is-upcoming'} ${
                  isFeatured ? 'is-featured' : ''
                }`}
              >
                <div className="game-card-top">
                  <span className="game-card-category">
                    {renderGameIcon(game.iconName)}
                    <span>{game.category}</span>
                  </span>
                  <span className="game-card-badge">{game.badgeText}</span>
                </div>

                <div className="game-card-body">
                  <h3 className="game-card-title">{game.title}</h3>
                  <p className="game-card-desc">{game.description}</p>
                </div>

                <div className="game-card-footer">
                  {isPlayable ? (
                    <>
                      <span className="game-card-stat">
                        {game.id === 'sequence-recall' ? (
                          progress.highestLevelCleared > 0 ? (
                            <>
                              Highest cleared: <strong>Level {progress.highestLevelCleared}</strong>
                            </>
                          ) : (
                            'Start at any level'
                          )
                        ) : (
                          '25 keys · Live chord finder'
                        )}
                      </span>
                      <button
                        id={`hub-launch-${game.id}`}
                        type="button"
                        className={`btn btn-sm ${isFeatured ? 'btn-primary' : 'btn-secondary'}`}
                        onClick={() => onSelectGame(game.id)}
                      >
                        <span>{isFeatured ? 'Play Game' : 'Open Studio'}</span>
                        <ArrowRight size={14} />
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="game-card-stat">Modular game slot ready</span>
                      <span
                        className="btn btn-sm btn-ghost"
                        style={{ pointerEvents: 'none', opacity: 0.65 }}
                      >
                        <Clock size={14} />
                        <span>Planned</span>
                      </span>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="hub-notes-bar" aria-label="Piano Brains Highlights">
        <div className="hub-note-item">
          <h3 className="hub-note-title">Realistic Acoustic Synthesis</h3>
          <p className="hub-note-text">
            Multi-harmonic steel string physics, felt hammer attack transients, stereo bench
            panning, and recital-hall warmth rendered live via Web Audio.
          </p>
        </div>
        <div className="hub-note-item">
          <h3 className="hub-note-title">Clear Color Feedback</h3>
          <p className="hub-note-text">
            Preview melodies glow vivid emerald green on the keys as they sound; wrong notes
            flash crimson red while letting you retry freely until you master the level.
          </p>
        </div>
        <div className="hub-note-item">
          <h3 className="hub-note-title">Built to Grow</h3>
          <p className="hub-note-text">
            Every game plugs into a shared piano, MIDI/keyboard controller, and progress system—making
            it effortless to add chord, scale, and ear games next.
          </p>
        </div>
      </section>
    </div>
  );
}
