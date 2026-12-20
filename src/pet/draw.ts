import { useCallback, useSyncExternalStore } from 'react';
import {
  colorize,
  creature,
  fatten,
  type Mood,
  type Species,
} from '../assets/pet/art';
import { useDisplay } from '../os/display';

/** Draw a creature in the current look (1-bit or colour), rounder if it's been overfed. */
export function useDrawing() {
  const color = useDisplay() === 'color';
  return useCallback(
    (species: Species, mood: Mood, wave = false, fat = false) => {
      const rows = creature(species, mood, { wave });
      const drawn = color ? colorize(species, rows, mood) : rows;
      return fat ? fatten(species, drawn) : drawn;
    },
    [color],
  );
}

const REDUCED = '(prefers-reduced-motion: reduce)';

/** Whether the visitor asked for less motion; follows changes while open. */
export function useReducedMotion() {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(REDUCED);
      query.addEventListener('change', onChange);
      return () => query.removeEventListener('change', onChange);
    },
    () => window.matchMedia(REDUCED).matches,
  );
}
