import type { GameDefinition } from '../types';
import { SequenceRecallGame } from './SequenceRecallGame';

export const sequenceRecallGame: GameDefinition = {
  id: 'sequence-recall',
  title: 'Sequence Recall',
  subtitle: 'Echo expanding melodies note for note',
  description:
    'Listen and watch a sequence light up in green, then recreate it on the piano. Level 1 begins with a single note and grows one note per level—retry freely until you nail it.',
  category: 'Memory',
  status: 'playable',
  badgeText: 'Levels 1 → ∞',
  iconName: 'sparkles',
  component: SequenceRecallGame,
};
