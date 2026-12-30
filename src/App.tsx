import { useCallback, useEffect, useState } from 'react';
import { RotateCw } from 'lucide-react';
import { pianoEngine } from './audio/pianoEngine';
import { TopBar } from './components/Layout/TopBar';
import { getGameById } from './games/registry';
import type { KeyLabelMode } from './games/types';
import { useProgress } from './hooks/useProgress';
import { GameHub } from './pages/GameHub';

function parseGameIdFromPath(): string | null {
  const match = window.location.pathname.match(/^\/play\/([a-z0-9-]+)\/?$/i);
  if (!match) return null;
  const game = getGameById(match[1]);
  return game && game.status === 'playable' ? game.id : null;
}

export function App() {
  const [activeGameId, setActiveGameId] = useState<string | null>(() => parseGameIdFromPath());
  const [labelMode, setLabelMode] = useState<KeyLabelMode>('notes');
  const [dismissPortraitTip, setDismissPortraitTip] = useState(false);
  const { getProgress, updateProgress } = useProgress();

  const navigateToGame = useCallback((gameId: string | null) => {
    pianoEngine.stopAll();
    setActiveGameId(gameId);

    const nextPath = gameId ? `/play/${gameId}` : '/';
    if (window.location.pathname !== nextPath) {
      window.history.pushState({ gameId }, '', nextPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      pianoEngine.stopAll();
      setActiveGameId(parseGameIdFromPath());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const activeGame = activeGameId ? getGameById(activeGameId) : undefined;
  const ActiveComponent = activeGame?.status === 'playable' ? activeGame.component : undefined;

  useEffect(() => {
    document.title = activeGame
      ? `${activeGame.title} · Piano Brains`
      : 'Piano Brains — Musical Memory & Ear Training Piano Game';
  }, [activeGame]);

  return (
    <>
      {!dismissPortraitTip && (
        <div className="landscape-advisory" role="status">
          <div className="landscape-advisory-left">
            <RotateCw size={15} />
            <span>Rotate to landscape for the full wide acoustic piano layout.</span>
          </div>
          <button
            type="button"
            className="btn btn-sm"
            style={{ color: '#faf6ee', padding: '4px 8px' }}
            onClick={() => setDismissPortraitTip(true)}
          >
            Dismiss
          </button>
        </div>
      )}

      <TopBar activeGameId={activeGame?.id ?? null} onSelectGame={navigateToGame} />

      <main
        style={{
          flex: 1,
          width: '100%',
          padding: '24px 20px 44px',
        }}
      >
        {ActiveComponent && activeGame ? (
          <ActiveComponent
            onExit={() => navigateToGame(null)}
            labelMode={labelMode}
            onChangeLabelMode={setLabelMode}
            progress={getProgress(activeGame.id)}
            onUpdateProgress={(updater) => updateProgress(activeGame.id, updater)}
          />
        ) : (
          <GameHub onSelectGame={navigateToGame} getProgress={getProgress} />
        )}
      </main>
    </>
  );
}

export default App;
