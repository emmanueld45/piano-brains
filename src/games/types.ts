import type { ComponentType } from 'react';

export type PianoKeyVisualState = 'idle' | 'pressed' | 'preview' | 'correct' | 'wrong';

export type KeyLabelMode = 'notes' | 'hotkeys' | 'none';

export type GameCategory = 'Memory' | 'Chords' | 'Ear Training' | 'Sight Reading' | 'Practice';

export type GameStatus = 'playable' | 'coming-soon';

export interface GameProgressRecord {
  highestLevelCleared: number;
  sessionsPlayed: number;
  totalNotesMatched: number;
  bestStreak: number;
  lastPlayedAt?: string;
}

export interface GameRuntimeProps {
  onExit: () => void;
  labelMode: KeyLabelMode;
  onChangeLabelMode: (mode: KeyLabelMode) => void;
  progress: GameProgressRecord;
  onUpdateProgress: (updater: (prev: GameProgressRecord) => GameProgressRecord) => void;
}

/**
 * Contract for every game registered in Piano Brains.
 *
 * To add a new game:
 * 1. Create a folder in `src/games/<your-game-id>/`
 * 2. Export a `GameDefinition` object referencing your game component
 * 3. Add it to `GAME_REGISTRY` in `src/games/registry.ts`
 */
export interface GameDefinition {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  category: GameCategory;
  status: GameStatus;
  badgeText: string;
  iconName: 'sparkles' | 'piano' | 'layers' | 'ear' | 'music';
  component?: ComponentType<GameRuntimeProps>;
}
