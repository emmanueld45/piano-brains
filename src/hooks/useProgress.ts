import { useCallback, useState } from 'react';
import type { GameProgressRecord } from '../games/types';

const STORAGE_KEY = 'piano-brains-progress-v1';

export const DEFAULT_PROGRESS: GameProgressRecord = {
  highestLevelCleared: 0,
  sessionsPlayed: 0,
  totalNotesMatched: 0,
  bestStreak: 0,
};

type ProgressStore = Record<string, GameProgressRecord>;

function loadStore(): ProgressStore {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as ProgressStore;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveStore(store: ProgressStore): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota / private mode failures
  }
}

export function useProgress() {
  const [store, setStore] = useState<ProgressStore>(() => loadStore());

  const getProgress = useCallback(
    (gameId: string): GameProgressRecord => {
      return store[gameId] ?? DEFAULT_PROGRESS;
    },
    [store]
  );

  const updateProgress = useCallback(
    (gameId: string, updater: (prev: GameProgressRecord) => GameProgressRecord) => {
      setStore((prevStore) => {
        const current = prevStore[gameId] ?? DEFAULT_PROGRESS;
        const nextRecord = updater(current);
        const nextStore = { ...prevStore, [gameId]: nextRecord };
        saveStore(nextStore);
        return nextStore;
      });
    },
    []
  );

  return { getProgress, updateProgress };
}
