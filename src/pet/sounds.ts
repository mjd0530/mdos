import type { Species } from '../assets/pet/art';
import { playNotes, type Note } from '../os/sounds';
import { usePet } from './store';

// Pet sounds (D-040): tiny chiptune phrases synthesized like the system sounds, no files.
// Every creature plays the same phrases in its own voice: the alien beeps high with a
// warble, the blob squishes (soft triangle notes that slide up), the dinosaur stomps low.
// They follow Control Panel → Sound and the pet window's own Sound checkbox, and only ever
// follow a visitor's action (the chirp waits until the page has been used).

export type PetSound =
  | 'hatch'
  | 'feed'
  | 'pet'
  | 'play'
  | 'sleep'
  | 'clean'
  | 'low'
  | 'ranAway'
  | 'goodbye'
  | 'chirp';

/** [semitones from the creature's base note, start s, duration s]. */
type Step = [number, number, number];

const PHRASES: Record<Exclude<PetSound, 'chirp'>, Step[]> = {
  // Crack, crack, then a little "ta-da".
  hatch: [
    [-12, 0, 0.04],
    [-12, 0.18, 0.04],
    [0, 0.4, 0.08],
    [4, 0.48, 0.08],
    [7, 0.56, 0.08],
    [12, 0.64, 0.18],
  ],
  // Three nibbles.
  feed: [
    [7, 0, 0.05],
    [7, 0.12, 0.05],
    [9, 0.24, 0.07],
  ],
  // A happy trill.
  pet: [
    [4, 0, 0.06],
    [7, 0.07, 0.06],
    [4, 0.14, 0.06],
    [7, 0.21, 0.1],
  ],
  // Two hops.
  play: [
    [0, 0, 0.1],
    [12, 0.1, 0.08],
    [0, 0.3, 0.1],
    [12, 0.4, 0.12],
  ],
  // A falling lullaby.
  sleep: [
    [7, 0, 0.2],
    [4, 0.22, 0.2],
    [0, 0.44, 0.35],
  ],
  // Swoosh into the Trash.
  clean: [
    [12, 0, 0.05],
    [7, 0.05, 0.05],
    [0, 0.1, 0.05],
    [-5, 0.15, 0.1],
  ],
  // A gentle "boop-boop", not an alarm.
  low: [
    [0, 0, 0.1],
    [-5, 0.14, 0.14],
  ],
  // Off to explore: soft and descending.
  ranAway: [
    [7, 0, 0.15],
    [5, 0.16, 0.15],
    [4, 0.32, 0.15],
    [0, 0.48, 0.3],
  ],
  // Floating away: a slow rising arpeggio.
  goodbye: [
    [0, 0, 0.14],
    [4, 0.16, 0.14],
    [7, 0.32, 0.14],
    [12, 0.48, 0.14],
    [16, 0.64, 0.3],
  ],
};

/** Each creature's chirp is its own. */
const CHIRPS: Record<Species, Step[]> = {
  alien: [
    [19, 0, 0.05],
    [24, 0.06, 0.05],
    [19, 0.12, 0.05],
  ],
  blob: [[5, 0, 0.16]],
  dino: [
    [-5, 0, 0.08],
    [0, 0.1, 0.12],
  ],
};

const VOICE: Record<
  Species,
  { base: number; type: OscillatorType; slide: number; level: number }
> = {
  // C6 square with a small upward warble.
  alien: { base: 1046.5, type: 'square', slide: 1.03, level: 0.7 },
  // C5 triangle that slides up a third: squishy.
  blob: { base: 523.25, type: 'triangle', slide: 1.26, level: 1.6 },
  // G3 square, short and thumpy.
  dino: { base: 196, type: 'square', slide: 0.94, level: 0.9 },
};

/** The notes for a sound in a creature's voice (exported for tests). */
export function notesFor(sound: PetSound, species: Species): Note[] {
  const voice = VOICE[species];
  const steps = sound === 'chirp' ? CHIRPS[species] : PHRASES[sound];
  return steps.map(([semitones, start, duration]) => {
    const frequency = voice.base * 2 ** (semitones / 12);
    return [frequency, start, duration, voice.type, frequency * voice.slide];
  });
}

export function playPetSound(sound: PetSound, species: Species) {
  if (!usePet.getState().sound) return;
  playNotes(notesFor(sound, species), VOICE[species].level * 0.8);
}

/** Has the visitor used the page yet? Browsers keep audio silent until they have. */
export const userActive = () => navigator.userActivation?.hasBeenActive ?? true;

/** A note from a pet that ran off, in its own words. */
export const NOTE: Record<Species, string> = {
  alien: 'Thanks for the snacks! Off to see the stars.',
  blob: 'Thanks for the snacks! Off to find a nice puddle.',
  dino: 'Thanks for the snacks! Off to stomp around somewhere new.',
};

/** A new egg turning up: a soft two-note pop. The same for every egg, so it gives nothing
 *  away about what's inside. */
export function playEggSound() {
  if (!usePet.getState().sound) return;
  playNotes(
    [
      [784, 0, 0.05, 'triangle', 1046.5],
      [1046.5, 0.08, 0.12, 'triangle', 1318.5],
    ],
    1.4,
  );
}
