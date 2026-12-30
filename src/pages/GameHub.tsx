import { useState } from 'react';
import {
  Play,
  Ear,
  Layers,
  Music,
  Piano as PianoIcon,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  Clock,
} from 'lucide-react';
import { pianoEngine } from '../audio/pianoEngine';
import { GAME_REGISTRY } from '../games/registry';
import type { GameDefinition, GameProgressRecord } from '../games/types';
import './GameHub.css';

interface GameHubProps {
  onSelectGame: (gameId: string) => void;
  getProgress: (gameId: string) => GameProgressRecord;
}

function renderIcon(iconName: GameDefinition['iconName']) {
  switch (iconName) {
    case 'sparkles':
      return <Sparkles size={14} />;
    case 'piano':
      return <PianoIcon size={14} />;
    case 'layers':
      return <Layers size={14} />;
    case 'ear':
      return <Ear size={14} />;
    default:
      return <Music size={14} />;
  }
}

export function GameHub({ onSelectGame, getProgress }: GameHubProps) {
  const [muted, setMuted] = useState(() => pianoEngine.isMuted());
  const seqProgress = getProgress('sequence-recall');

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    pianoEngine.setMuted(next);
  };

  return (
    <div className="app-launcher">
      {/* Slim Native App Top Bar */}
      <header className="launcher-bar">
        <div className="launcher-brand">
          <div className="launcher-icon" aria-hidden="true">
            <div className="launcher-icon-keys">
              <span />
              <span className="green" />
              <span />
              <span />
            </div>
          </div>
          <div className="launcher-title-wrap">
            <h1 className="launcher-title">Piano Brains</h1>
            <span className="launcher-sub">Acoustic Piano Memory Trainer</span>
          </div>
        </div>

        <div className="launcher-actions">
          {seqProgress.highestLevelCleared > 0 && (
            <span className="launcher-stat-pill">
              <Trophy size={13} />
              Best: Lvl {seqProgress.highestLevelCleared}
            </span>
          )}
          <button
            id="hub-mute-toggle"
            type="button"
            className={`app-btn app-btn-icon ${muted ? 'app-btn-danger' : ''}`}
            onClick={toggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            title={muted ? 'Unmute audio' : 'Mute audio'}
          >
            {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>
        </div>
      </header>

      {/* Full-Viewport Landscape Game Mode Deck */}
      <main className="launcher-deck-wrap" aria-label="Piano Brains Modes">
        <div className="launcher-deck">
          {GAME_REGISTRY.map((game) => {
            const isPlayable = game.status === 'playable';
            const isFeatured = game.id === 'sequence-recall';
            const progress = getProgress(game.id);

            const content = (
              <>
                <div className="mode-tile-top">
                  <span className="mode-category">
                    {renderIcon(game.iconName)}
                    <span>{game.category}</span>
                  </span>
                  <span className="mode-badge">{game.badgeText}</span>
                </div>

                {isFeatured && (
                  <div className="mode-mini-keys" aria-hidden="true">
                    <span className="mode-mini-key" />
                    <span className="mode-mini-key" />
                    <span className="mode-mini-key lit" />
                    <span className="mode-mini-key" />
                    <span className="mode-mini-key lit" />
                    <span className="mode-mini-key" />
                    <span className="mode-mini-key lit" />
                    <span className="mode-mini-key" />
                  </div>
                )}

                <div className="mode-tile-body">
                  <h2 className="mode-title">{game.title}</h2>
                  <p className="mode-desc">{game.subtitle}</p>
                </div>

                <div className="mode-tile-footer">
                  {isPlayable ? (
                    <>
                      <span className="mode-cta">
                        <Play size={13} fill="currentColor" />
                        <span>{isFeatured ? 'Play' : 'Open'}</span>
                      </span>
                      <span className="mode-meta">
                        {isFeatured && progress.highestLevelCleared > 0
                          ? `Cleared Lvl ${progress.highestLevelCleared}`
                          : isFeatured
                          ? 'Pick any level'
                          : '61 Keys · C2–C7'}
                      </span>
                    </>
                  ) : (
                    <span className="mode-meta" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <Clock size={12} />
                      Upcoming mode
                    </span>
                  )}
                </div>
              </>
            );

            if (isPlayable) {
              return (
                <button
                  key={game.id}
                  id={isFeatured ? 'hub-cta-sequence-recall' : `hub-cta-${game.id}`}
                  type="button"
                  className={`mode-tile is-playable ${isFeatured ? 'is-featured' : ''}`}
                  onClick={() => {
                    pianoEngine.unlock();
                    onSelectGame(game.id);
                  }}
                >
                  {content}
                </button>
              );
            }

            return (
              <div key={game.id} className="mode-tile is-upcoming" aria-disabled="true">
                {content}
              </div>
            );
          })}
        </div>
      </main>

      <footer className="launcher-footer">
        <span>Landscape full-screen piano · Touch, Keyboard (Z–M / Q–I) &amp; MIDI</span>
        <span>Tip: Add to Home Screen for standalone app mode</span>
      </footer>
    </div>
  );
}
