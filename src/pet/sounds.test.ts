import { describe, expect, it } from 'vitest';
import { SPECIES } from '../assets/pet/art';
import { notesFor, type PetSound } from './sounds';

const SOUNDS: PetSound[] = [
  'hatch',
  'feed',
  'pet',
  'play',
  'sleep',
  'low',
  'ranAway',
  'goodbye',
  'chirp',
];

describe('pet sounds', () => {
  it('every sound is short and audible in every voice', () => {
    for (const species of SPECIES) {
      for (const sound of SOUNDS) {
        const notes = notesFor(sound, species);
        expect(notes.length).toBeGreaterThan(0);
        const end = Math.max(...notes.map(([, start, d]) => start + d));
        expect(end).toBeLessThan(1.2);
        for (const [frequency] of notes) {
          expect(frequency).toBeGreaterThan(80);
          expect(frequency).toBeLessThan(5000);
        }
      }
    }
  });

  it('each creature has its own voice', () => {
    const voices = new Set(
      SPECIES.map((species) => JSON.stringify(notesFor('feed', species))),
    );
    expect(voices.size).toBe(SPECIES.length);
  });
});
