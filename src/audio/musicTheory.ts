export type NoteLetter = 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B';

export interface PianoKeyInfo {
  /** Standard MIDI note number (e.g. 60 = C4) */
  midi: number;
  /** Sharp spelling (e.g. "C#4") */
  name: string;
  /** Flat spelling if accidental (e.g. "Db4") */
  flatName?: string;
  /** Pitch class without octave (e.g. "C", "C#") */
  pitchClass: string;
  /** Flat pitch class if accidental (e.g. "Db") */
  flatPitchClass?: string;
  /** Solfege syllable (Do, Re, Mi...) */
  solfege: string;
  /** Octave number (e.g. 2..7) */
  octave: number;
  /** True for black keys (sharps/flats) */
  isBlack: boolean;
  /** Concert pitch frequency in Hz (A4 = 440Hz) */
  frequency: number;
  /** Optional computer keyboard shortcut character */
  hotkey?: string;
  /** White-key index within the built range */
  whiteIndex: number;
}

export interface ChordDefinition {
  id: string;
  name: string;
  symbol: string;
  intervals: number[];
}

const PITCH_CLASSES = [
  { sharp: 'C', solfege: 'Do', isBlack: false },
  { sharp: 'C#', flat: 'D♭', solfege: 'Di', isBlack: true },
  { sharp: 'D', solfege: 'Re', isBlack: false },
  { sharp: 'D#', flat: 'E♭', solfege: 'Ri', isBlack: true },
  { sharp: 'E', solfege: 'Mi', isBlack: false },
  { sharp: 'F', solfege: 'Fa', isBlack: false },
  { sharp: 'F#', flat: 'G♭', solfege: 'Fi', isBlack: true },
  { sharp: 'G', solfege: 'Sol', isBlack: false },
  { sharp: 'G#', flat: 'A♭', solfege: 'Si', isBlack: true },
  { sharp: 'A', solfege: 'La', isBlack: false },
  { sharp: 'A#', flat: 'B♭', solfege: 'Li', isBlack: true },
  { sharp: 'B', solfege: 'Ti', isBlack: false },
] as const;

/**
 * Ergonomic two-octave computer keyboard layout centered on C3–C5:
 * Lower octave (C3–B3): Z X C V B N M (white), S D G H J (black)
 * Upper octave (C4–C5): Q W E R T Y U I (white), 2 3 5 6 7 (black)
 */
export const MIDI_TO_HOTKEY: Record<number, string> = {
  48: 'Z',
  49: 'S',
  50: 'X',
  51: 'D',
  52: 'C',
  53: 'V',
  54: 'G',
  55: 'B',
  56: 'H',
  57: 'N',
  58: 'J',
  59: 'M',
  60: 'Q',
  61: '2',
  62: 'W',
  63: '3',
  64: 'E',
  65: 'R',
  66: '5',
  67: 'T',
  68: '6',
  69: 'Y',
  70: '7',
  71: 'U',
  72: 'I',
};

export const HOTKEY_TO_MIDI: Record<string, number> = Object.fromEntries(
  Object.entries(MIDI_TO_HOTKEY).map(([midi, key]) => [key.toLowerCase(), Number(midi)])
);

export function midiToFrequency(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function buildPianoKeys(startMidi = 36, endMidi = 96): PianoKeyInfo[] {
  const keys: PianoKeyInfo[] = [];
  let whiteCount = 0;

  for (let midi = startMidi; midi <= endMidi; midi++) {
    const semitone = ((midi % 12) + 12) % 12;
    const octave = Math.floor(midi / 12) - 1;
    const info = PITCH_CLASSES[semitone];
    const isBlack = info.isBlack;

    const whiteIndex = isBlack ? whiteCount - 1 : whiteCount;
    if (!isBlack) {
      whiteCount += 1;
    }

    keys.push({
      midi,
      name: `${info.sharp}${octave}`,
      flatName: 'flat' in info ? `${info.flat}${octave}` : undefined,
      pitchClass: info.sharp,
      flatPitchClass: 'flat' in info ? info.flat : undefined,
      solfege: info.solfege,
      octave,
      isBlack,
      frequency: midiToFrequency(midi),
      hotkey: MIDI_TO_HOTKEY[midi],
      whiteIndex,
    });
  }

  return keys;
}

/** Full 61-key concert keyboard range (C2 = MIDI 36 to C7 = MIDI 96; 36 white keys, 25 black keys) */
export const FULL_PIANO_KEYS: PianoKeyInfo[] = buildPianoKeys(36, 96);

/** Alias for compatibility across games */
export const PIANO_KEYS: PianoKeyInfo[] = FULL_PIANO_KEYS;

export const MIDI_TO_KEY: Record<number, PianoKeyInfo> = Object.fromEntries(
  FULL_PIANO_KEYS.map((key) => [key.midi, key])
);

export function getKeyInfo(midi: number): PianoKeyInfo | undefined {
  return MIDI_TO_KEY[midi];
}

export function formatNoteDisplay(midi: number): string {
  const info = MIDI_TO_KEY[midi];
  if (!info) return `MIDI ${midi}`;
  return info.name.replace('#', '♯');
}

export const CHORD_DEFINITIONS: ChordDefinition[] = [
  { id: 'major', name: 'Major Triad', symbol: '', intervals: [0, 4, 7] },
  { id: 'minor', name: 'Minor Triad', symbol: 'm', intervals: [0, 3, 7] },
  { id: 'diminished', name: 'Diminished', symbol: '°', intervals: [0, 3, 6] },
  { id: 'augmented', name: 'Augmented', symbol: '+', intervals: [0, 4, 8] },
  { id: 'maj7', name: 'Major 7th', symbol: 'maj7', intervals: [0, 4, 7, 11] },
  { id: 'min7', name: 'Minor 7th', symbol: 'm7', intervals: [0, 3, 7, 10] },
  { id: 'dom7', name: 'Dominant 7th', symbol: '7', intervals: [0, 4, 7, 10] },
  { id: 'sus2', name: 'Suspended 2nd', symbol: 'sus2', intervals: [0, 2, 7] },
  { id: 'sus4', name: 'Suspended 4th', symbol: 'sus4', intervals: [0, 5, 7] },
];

export const INTERVAL_NAMES: Record<number, string> = {
  0: 'Unison',
  1: 'Minor 2nd',
  2: 'Major 2nd',
  3: 'Minor 3rd',
  4: 'Major 3rd',
  5: 'Perfect 4th',
  6: 'Tritone',
  7: 'Perfect 5th',
  8: 'Minor 6th',
  9: 'Major 6th',
  10: 'Minor 7th',
  11: 'Major 7th',
  12: 'Octave',
};
