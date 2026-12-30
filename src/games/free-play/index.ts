import type { GameDefinition } from '../types';
import { FreePlayGame } from './FreePlayGame';

export const freePlayGame: GameDefinition = {
  id: 'free-play',
  title: 'Free Play Studio',
  subtitle: 'Explore the grand piano with live chord detection',
  description:
    'Warm up your fingers, test scales, and play triads or seventh chords with real-time note and chord identification across two full octaves.',
  category: 'Practice',
  status: 'playable',
  badgeText: 'Open Sandbox',
  iconName: 'piano',
  component: FreePlayGame,
};
