import { useCallback, useEffect, useState } from 'react';
import { Smartphone } from 'lucide-react';
import { pianoEngine } from './audio/pianoEngine';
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
  const [dismissRotatePrompt, setDismissRotatePrompt] = useState(false);
  const { getProgress, updateProgress } = useProgress();

  const navigateToGame = useCallback((gameId: string | null) => {
    pianoEngine.stopAll();
    setActiveGameId(gameId);

    const nextPath = gameId ? `/play/${gameId}` : '/';
    if (window.location.pathname !== nextPath) {
      window.history.pushState({ gameId }, '', nextPath);
    }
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
    document.title = activeGame ? `${activeGame.title} · Piano Brains` : 'Piano Brains';
  }, [activeGame]);

  return (
    <>
      {!dismissRotatePrompt && (
        <div className="rotate-overlay" role="dialog" aria-label="Rotate device to landscape">
          <div className="rotate-phone-glyph" aria-hidden="true">
            <Smartphone size={32} />
          </div>
          <h2>Rotate to Landscape</h2>
          <p>
            Piano Brains is built as a full-screen landscape piano app. Turn your phone sideways
            for the full keyboard.
          </p>
          <button
            type="button"
            className="app-btn"
            onClick={() => setDismissRotatePrompt(true)}
          >
            Continue in Portrait
          </button>
        </div>
      )}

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
    </>
  );
}

export default App;
