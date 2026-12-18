import { useCallback, useSyncExternalStore } from 'react';
import { colorize, creature, type Mood, type Species } from '../assets/pet/art';
import { useDisplay } from '../os/display';

/** Draw a creature in the current look (1-bit or colour). */
export function useDrawing() {
  const color = useDisplay() === 'color';
  return useCallback(
    (species: Species, mood: Mood, wave = false) => {
      const rows = creature(species, mood, { wave });
      return color ? colorize(species, rows, mood) : rows;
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
