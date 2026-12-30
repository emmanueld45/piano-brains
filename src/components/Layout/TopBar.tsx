import { ArrowLeft, LayoutGrid } from 'lucide-react';
import { GAME_REGISTRY } from '../../games/registry';
import './TopBar.css';

interface TopBarProps {
  activeGameId: string | null;
  onSelectGame: (gameId: string | null) => void;
}

export function TopBar({ activeGameId, onSelectGame }: TopBarProps) {
  const playableGames = GAME_REGISTRY.filter((g) => g.status === 'playable');

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <button
          id="nav-home-brand"
          type="button"
          className="topbar-brand"
          onClick={() => onSelectGame(null)}
          aria-label="Return to Piano Brains Hub"
        >
          <span className="topbar-mark" aria-hidden="true">
            <span className="topbar-mark-keys">
              <span />
              <span className="accent" />
              <span />
              <span />
            </span>
          </span>
          <span className="topbar-brand-text">
            <span className="topbar-brand-name">Piano Brains</span>
            <span className="topbar-brand-tag">Musical Memory Studio</span>
          </span>
        </button>

        <nav className="topbar-nav" aria-label="Primary navigation">
          {activeGameId ? (
            <button
              id="nav-back-to-hub"
              type="button"
              className="topbar-nav-btn"
              onClick={() => onSelectGame(null)}
            >
              <ArrowLeft size={15} />
              <span>All Games</span>
            </button>
          ) : (
            <button
              type="button"
              className="topbar-nav-btn is-active"
              onClick={() => onSelectGame(null)}
            >
              <LayoutGrid size={15} />
              <span>Games</span>
            </button>
          )}

          {playableGames.map((game) => (
            <button
              key={game.id}
              id={`nav-game-${game.id}`}
              type="button"
              className={`topbar-nav-btn ${activeGameId === game.id ? 'is-active' : ''}`}
              onClick={() => onSelectGame(game.id)}
            >
              <span>{game.title}</span>
            </button>
          ))}
        </nav>
      </div>
    </header>
  );
}
