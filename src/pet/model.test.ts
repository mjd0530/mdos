import { describe, expect, it } from 'vitest';
import {
  act,
  advance,
  ageText,
  cleanName,
  cleanUp,
  describeMeter,
  hatch,
  MINUTE,
  moodOf,
  rollEgg,
  sanitizePet,
  type Pet,
} from './model';

const HOUR = 60 * MINUTE;
const T0 = Date.UTC(2026, 11, 1);

const newPet = (over: Partial<Pet> = {}): Pet => ({
  ...hatch({ variant: 0, species: 'blob' }, T0, () => 0),
  ...over,
});

/** Hours until it runs away if nobody visits. */
function hoursUntilRunAway(pet: Pet): number {
  for (let h = 1; h < 24 * 30; h++) {
    if (advance(pet, T0 + h * HOUR).ranAway) return h;
  }
  return Infinity;
}

describe('rollEgg and hatch', () => {
  it('picks a colour and a creature from the random source', () => {
    expect(rollEgg(() => 0)).toEqual({ variant: 0, species: 'alien' });
    expect(rollEgg(() => 0.99)).toEqual({ variant: 5, species: 'dino' });
  });

  it('hatches full, with a name for its kind', () => {
    const pet = hatch({ variant: 2, species: 'dino' }, T0, () => 0);
    expect(pet).toMatchObject({
      species: 'dino',
      name: 'Pebble',
      egg: 2,
      hunger: 100,
      happiness: 100,
      energy: 100,
      health: 100,
      napping: false,
    });
  });
});

describe('advance', () => {
  it('drains slowly: an hour-long visit barely moves anything', () => {
    const { pet, ranAway } = advance(newPet(), T0 + HOUR);
    expect(ranAway).toBe(false);
    expect(pet.hunger).toBeCloseTo(96);
    expect(pet.happiness).toBeCloseTo(97);
    expect(pet.energy).toBeCloseTo(97);
    expect(pet.health).toBe(100);
  });

  it('keeps going while the tab is closed (from the saved timestamp)', () => {
    const { pet } = advance(newPet(), T0 + 10 * HOUR);
    expect(pet.hunger).toBeCloseTo(60);
    expect(pet.updated).toBe(T0 + 10 * HOUR);
  });

  it('runs away only after about three days with no visits', () => {
    const hours = hoursUntilRunAway(newPet());
    expect(hours).toBeGreaterThan(60);
    expect(hours).toBeLessThan(80);
  });

  it('a quick daily visit to top it up keeps it healthy for weeks', () => {
    let pet = newPet();
    for (let day = 1; day <= 28; day++) {
      const next = advance(pet, T0 + day * 24 * HOUR);
      expect(next.ranAway).toBe(false);
      pet = next.pet;
      pet = cleanUp(pet);
      for (let i = 0; i < 5 && !act(pet, 'feed').refused; i++) {
        pet = act(pet, 'feed').pet;
      }
      while (pet.happiness < 90) pet = act(pet, 'pet').pet;
    }
    expect(pet.health).toBeGreaterThan(80);
  });

  it('naps on its own when Energy runs out, and wakes refreshed', () => {
    const tired = newPet({ energy: 1, hunger: 100, happiness: 100 });
    const asleep = advance(tired, T0 + HOUR).pet;
    expect(asleep.napping).toBe(true);
    expect(moodOf(asleep)).toBe('asleep');
    const awake = advance(asleep, T0 + 6 * HOUR).pet;
    expect(awake.napping).toBe(false);
    expect(awake.energy).toBeGreaterThan(90);
  });

  it('tiredness alone never hurts its health', () => {
    const pet = newPet({ energy: 0, napping: false });
    expect(advance(pet, T0 + 2 * HOUR).pet.health).toBe(100);
  });

  it('heals while it is well looked after', () => {
    const pet = newPet({ health: 50 });
    expect(advance(pet, T0 + 2 * HOUR).pet.health).toBeCloseTo(54);
  });

  it('ignores clocks that went backwards and caps very long absences', () => {
    expect(advance(newPet(), T0 - HOUR).pet.hunger).toBe(100);
    expect(advance(newPet(), T0 + 365 * 24 * HOUR).ranAway).toBe(true);
  });
});

describe('poops and hygiene', () => {
  it('poops soon after hatching, then every few hours, sooner after a meal', () => {
    expect(advance(newPet(), T0 + 5 * MINUTE).pet.poops).toBe(0);
    expect(advance(newPet(), T0 + 15 * MINUTE).pet.poops).toBe(1);
    expect(advance(newPet(), T0 + 4 * HOUR).pet.poops).toBe(2);
    expect(advance(newPet(), T0 + 2 * 24 * HOUR).pet.poops).toBe(4);
    const fed = act(newPet({ hunger: 40, digest: 2 }), 'feed').pet;
    expect(advance(fed, T0 + 20 * MINUTE).pet.poops).toBe(1);
  });

  it('a mess wears Hygiene down; cleaning up brings it back', () => {
    const messy = advance(newPet({ poops: 2, digest: 3 }), T0 + 2 * HOUR).pet;
    expect(messy.hygiene).toBeCloseTo(92);
    const clean = cleanUp(messy);
    expect(clean).toMatchObject({ poops: 0 });
    expect(clean.hygiene).toBeCloseTo(100);
    expect(cleanUp(newPet({ poops: 3, hygiene: 10 }), 1)).toMatchObject({
      poops: 2,
      hygiene: 30,
    });
    expect(
      advance(newPet({ hygiene: 50, digest: 3 }), T0 + 2 * HOUR).pet.hygiene,
    ).toBeCloseTo(70);
  });

  it('a mess left for a day makes it a little unwell', () => {
    const pet = newPet({ poops: 4, hygiene: 0, digest: 3 });
    const later = advance(pet, T0 + 10 * HOUR).pet;
    expect(later.health).toBeCloseTo(97.5);
  });

  it('an older saved pet without hygiene starts clean', () => {
    const { hygiene: _h, poops: _p, digest: _d, ...old } = newPet();
    expect(sanitizePet(old)).toMatchObject({ hygiene: 100, poops: 0 });
  });
});

describe('act', () => {
  it('feeds, pets, plays and sleeps with clear effects', () => {
    const pet = newPet({ hunger: 50, happiness: 50, energy: 50, health: 80 });
    expect(act(pet, 'feed').pet).toMatchObject({ hunger: 80, health: 83 });
    expect(act(pet, 'pet').pet.happiness).toBe(65);
    expect(act(pet, 'play').pet).toMatchObject({
      happiness: 75,
      energy: 35,
      hunger: 45,
    });
    expect(act(pet, 'sleep').pet).toMatchObject({ energy: 90, happiness: 55 });
  });

  it('says no when an action would not help', () => {
    expect(act(newPet(), 'feed').refused).toBe('full');
    expect(act(newPet({ energy: 10 }), 'play').refused).toBe('tired');
    expect(act(newPet(), 'sleep').refused).toBe('rested');
    expect(act(newPet({ napping: true }), 'feed').refused).toBe('napping');
    expect(act(newPet({ napping: true }), 'pet').refused).toBeUndefined();
  });

  it('never goes past 0 or 100', () => {
    expect(act(newPet({ hunger: 85 }), 'feed').pet.hunger).toBe(100);
    expect(act(newPet({ energy: 20, hunger: 2 }), 'play').pet.hunger).toBe(0);
  });
});

describe('moodOf', () => {
  it('shows the most urgent need first', () => {
    expect(moodOf(newPet())).toBe('happy');
    expect(moodOf(newPet({ health: 20, hunger: 10 }))).toBe('sick');
    expect(moodOf(newPet({ hunger: 10, energy: 10 }))).toBe('hungry');
    expect(moodOf(newPet({ energy: 10 }))).toBe('sleepy');
    expect(moodOf(newPet({ happiness: 20 }))).toBe('bored');
    expect(moodOf(newPet({ happiness: 50 }))).toBe('okay');
  });
});

describe('text', () => {
  it('describes meters and age in words', () => {
    expect(describeMeter('hunger', 82.4)).toBe('82 of 100, well fed');
    expect(describeMeter('energy', 10)).toBe('10 of 100, exhausted');
    expect(ageText(newPet(), T0 + HOUR)).toBe('Hatched today');
    expect(ageText(newPet(), T0 + 30 * HOUR)).toBe('1 day old');
    expect(ageText(newPet(), T0 + 80 * HOUR)).toBe('3 days old');
  });

  it('cleans names', () => {
    expect(cleanName('  Big   Zib  ')).toBe('Big Zib');
    expect(cleanName('x'.repeat(40))).toHaveLength(16);
  });
});

describe('sanitizePet', () => {
  it('keeps a good saved pet and clamps its meters', () => {
    const saved = { ...newPet(), hunger: 140 };
    expect(sanitizePet(JSON.parse(JSON.stringify(saved)))?.hunger).toBe(100);
  });

  it('drops anything malformed', () => {
    expect(sanitizePet(null)).toBeNull();
    expect(sanitizePet({ ...newPet(), species: 'dragon' })).toBeNull();
    expect(sanitizePet({ ...newPet(), egg: 9 })).toBeNull();
    expect(sanitizePet({ ...newPet(), health: 'lots' })).toBeNull();
    expect(sanitizePet({ ...newPet(), name: '   ' })).toBeNull();
  });
});
