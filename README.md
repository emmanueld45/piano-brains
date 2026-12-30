# Piano Brains

**Piano Brains** is a musical memory and ear-training web game built around a realistic two-octave landscape acoustic piano (C3–C5), designed to help you remember notes, chords, and sequences more effectively.

## Features

- **Realistic Acoustic Grand Piano Engine (`src/audio/pianoEngine.ts`)**: Pure Web Audio API synthesis featuring pitch-dependent steel-string inharmonicity, unison string detuning, felt hammer strike transients, stereo bench panning, sustain pedal control, and recital-hall convolution reverb.
- **Landscape Concert Piano UI (`src/components/Piano/`)**: Tactile 25-key (C3–C5) landscape keyboard with authentic black-key geometry, walnut fallboard controls, crimson keybed felt, mouse/touch/computer-keyboard (`Z–M` & `Q–I`), and Web MIDI hardware keyboard support.
- **Game 1 — Sequence Recall (`src/games/sequence-recall/`)**:
  - Pick any starting level before playing (Level 1 = 1 note, Level 2 = 2 notes, Level 3 = 3 notes, and onward).
  - Preview plays the sequence while illuminating each active key in **green**.
  - Recreate the exact sequence on the piano: matching notes light **green**, wrong notes flash **red**.
  - Never locked out on a mistake — keep retrying freely, replay the preview (`Space`), try a fresh sequence on the same level, or start over from Level 1 at any time. A level passes only when recreated accurately.
- **Free Play Studio (`src/games/free-play/`)**: Play freely across two octaves with live chord detection (major, minor, diminished, augmented, 7th, and suspended chords).
- **Extensible Multi-Game Architecture (`src/games/registry.ts`)**: Purpose-built for adding new piano brain games cleanly.

## Adding New Games

Every game plugs into the central registry (`src/games/registry.ts`) and automatically receives the realistic `<Piano />` component, keyboard/MIDI input hook, navigation, routing, and per-game `localStorage` progress tracking:

1. Create a folder under `src/games/<your-game-id>/`.
2. Build your game component accepting `GameRuntimeProps` (see `src/games/types.ts`).
3. Export a `GameDefinition` object from `src/games/<your-game-id>/index.ts`.
4. Add it to `GAME_REGISTRY` in `src/games/registry.ts`.

## Local Development

```bash
npm install
npm run dev
```

## Deploying on Netlify

This repository includes a preconfigured [`netlify.toml`](./netlify.toml):

1. Open Netlify and click **Add new site → Import an existing project → GitHub**.
2. Select **`emmanueld45/piano-brains`**.
3. Netlify automatically detects `npm run build` and `dist` from `netlify.toml` — click **Deploy site**.
4. Every subsequent push to `main` automatically rebuilds and updates your live site.
