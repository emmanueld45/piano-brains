import { useEffect, useRef } from 'react';
import { HOTKEY_TO_MIDI, MIDI_TO_KEY } from '../audio/musicTheory';

interface UseKeyboardPianoOptions {
  enabled: boolean;
  onNoteOn: (midi: number, velocity?: number) => void;
  onNoteOff?: (midi: number) => void;
}

/**
 * Connects both computer keyboard hotkeys (2 full octaves C3–C5) and
 * physical Web MIDI keyboards to any Piano Brains game.
 */
export function useKeyboardPiano({ enabled, onNoteOn, onNoteOff }: UseKeyboardPianoOptions) {
  const heldKeysRef = useRef<Set<string>>(new Set());
  const callbacksRef = useRef({ onNoteOn, onNoteOff });
  callbacksRef.current = { onNoteOn, onNoteOff };

  // Computer keyboard bindings
  useEffect(() => {
    if (!enabled) {
      heldKeysRef.current.clear();
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }

      const key = event.key.toLowerCase();
      const midi = HOTKEY_TO_MIDI[key];
      if (midi === undefined) return;

      if (heldKeysRef.current.has(key)) return;
      heldKeysRef.current.add(key);
      event.preventDefault();
      callbacksRef.current.onNoteOn(midi, 0.8);
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      const midi = HOTKEY_TO_MIDI[key];
      if (midi === undefined) return;

      if (heldKeysRef.current.delete(key)) {
        callbacksRef.current.onNoteOff?.(midi);
      }
    };

    const handleBlur = () => {
      for (const key of heldKeysRef.current) {
        const midi = HOTKEY_TO_MIDI[key];
        if (midi !== undefined) {
          callbacksRef.current.onNoteOff?.(midi);
        }
      }
      heldKeysRef.current.clear();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [enabled]);

  // Optional Web MIDI API support for real MIDI piano keyboards
  useEffect(() => {
    if (!enabled || typeof navigator === 'undefined' || !('requestMIDIAccess' in navigator)) {
      return;
    }

    let midiAccess: MIDIAccess | null = null;
    let active = true;

    const handleMidiMessage = (event: MIDIMessageEvent) => {
      const data = event.data;
      if (!data || data.length < 3) return;
      const [status, note, velocity] = data;
      const command = status & 0xf0;

      if (!MIDI_TO_KEY[note]) return;

      if (command === 0x90 && velocity > 0) {
        callbacksRef.current.onNoteOn(note, Math.max(0.25, velocity / 127));
      } else if (command === 0x80 || (command === 0x90 && velocity === 0)) {
        callbacksRef.current.onNoteOff?.(note);
      }
    };

    const bindInputs = (access: MIDIAccess) => {
      access.inputs.forEach((input) => {
        input.onmidimessage = handleMidiMessage;
      });
    };

    navigator
      .requestMIDIAccess()
      .then((access) => {
        if (!active) return;
        midiAccess = access;
        bindInputs(access);
        access.onstatechange = () => bindInputs(access);
      })
      .catch(() => {
        // MIDI access is optional; ignore if unsupported or denied
      });

    return () => {
      active = false;
      if (midiAccess) {
        midiAccess.inputs.forEach((input) => {
          input.onmidimessage = null;
        });
      }
    };
  }, [enabled]);
}
