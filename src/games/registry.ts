import type { GameDefinition } from './types';
import { sequenceRecallGame } from './sequence-recall';
import { freePlayGame } from './free-play';

/**
 * Central Piano Brains Game Registry.
 *
 * Adding a new game to Piano Brains:
 * 1. Create a folder under `src/games/<your-game-id>/`
 * 2. Build your game component implementing `GameRuntimeProps`
 * 3. Export a `GameDefinition` object from `index.ts`
 * 4. Import and append it to `GAME_REGISTRY` below
 *
 * Routing, navigation, keyboard/MIDI integration, progress storage,
 * and the realistic Piano component work automatically.
 */
export const GAME_REGISTRY: GameDefinition[] = [
  sequenceRecallGame,
  freePlayGame,
  {
    id: 'chord-architect',
    title: 'Chord Architect',
    subtitle: 'Build major, minor & seventh chords from memory',
    description:
      'Prompted with a chord symbol (e.g. D minor 7), construct its exact voicings and inversions on the keyboard to lock chord shapes into muscle memory.',
    category: 'Chords',
    status: 'coming-soon',
    badgeText: 'Coming Soon',
    iconName: 'layers',
  },
  {
    id: 'interval-ear',
    title: 'Interval Ear Sprint',
    subtitle: 'Hear two notes and recognize their musical distance',
    description:
      'Sharpen relative pitch by identifying thirds, fifths, octaves, and chromatic intervals purely by ear and confirming them on the keys.',
    category: 'Ear Training',
    status: 'coming-soon',
    badgeText: 'Coming Soon',
    iconName: 'ear',
  },
];

export function getGameById(id: string): GameDefinition | undefined {
  return GAME_REGISTRY.find((game) => game.id === id);
}
