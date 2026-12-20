import { describe, expect, it } from 'vitest';
import { parsePixels } from '../../ui/pixels';
import {
  colorize,
  crackedEgg,
  creature,
  egg,
  EGG_VARIANTS,
  fatten,
  hatchingEgg,
  nudge,
  SPECIES,
  type EggVariant,
  type Mood,
} from './art';

const MOODS: Mood[] = [
  'happy',
  'okay',
  'bored',
  'hungry',
  'sleepy',
  'sick',
  'asleep',
];

describe('creatures', () => {
  for (const species of SPECIES) {
    it.each(MOODS)(`${species} %s is 16x16 in both looks`, (mood) => {
      for (const wave of [false, true]) {
        const rows = creature(species, mood, { wave });
        for (const drawing of [rows, colorize(species, rows, mood)]) {
          const art = parsePixels(drawing);
          expect([art.width, art.height]).toEqual([16, 16]);
        }
      }
    });
  }

  it('looks different in each mood that matters', () => {
    for (const species of SPECIES) {
      const drawings = new Set(
        MOODS.map((mood) => creature(species, mood).join('\n')),
      );
      expect(drawings.size).toBeGreaterThanOrEqual(5);
    }
  });
});

describe('eggs', () => {
  it.each(EGG_VARIANTS.map((_, i) => i as EggVariant))(
    'egg %i draws in 1-bit and colour, cracks and hatches',
    (variant) => {
      for (const color of [false, true]) {
        const shell = egg(variant, color);
        for (const frame of [
          shell,
          nudge(shell, -1),
          nudge(shell, 1),
          crackedEgg(shell),
          hatchingEgg(shell, creature('alien', 'happy')),
        ]) {
          const art = parsePixels(frame);
          expect([art.width, art.height]).toEqual([32, 32]);
        }
      }
    },
  );

  it('the 1-bit eggs differ by pattern', () => {
    const patterns = new Set(
      [0, 1, 2].map((v) => egg(v as EggVariant, false).join('')),
    );
    expect(patterns.size).toBe(3);
  });
});

/** Body pixels ('o' or a colour) that touch the outside: the outline has a gap. */
function leaks(rows: readonly string[]): number {
  const at = (x: number, y: number) => rows[y]?.[x] ?? ' ';
  let count = 0;
  rows.forEach((row, y) =>
    [...row].forEach((c, x) => {
      if (c === ' ' || c === '#') return;
      const near = [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)];
      if (near.includes(' ')) count++;
    }),
  );
  return count;
}

describe('fatten', () => {
  for (const species of SPECIES) {
    it.each(MOODS)(`a round ${species} %s is 18x17 and still shut`, (mood) => {
      for (const wave of [false, true]) {
        const rows = creature(species, mood, { wave });
        for (const drawing of [rows, colorize(species, rows, mood)]) {
          const fat = fatten(species, drawing);
          const art = parsePixels(fat);
          expect([art.width, art.height]).toEqual([18, 17]);
          expect(new Set(fat.map((row) => row.length))).toEqual(new Set([18]));
          // The dinosaur's belly is open between its legs, and that gap widens with it.
          expect(leaks(fat)).toBe(
            leaks(drawing) + (species === 'dino' ? 2 : 0),
          );
        }
      }
    });
  }

  it('keeps its face', () => {
    // The eyes and mouth (rows 9-12 of the alien and blob) are all still there.
    for (const species of ['alien', 'blob'] as const) {
      const fat = fatten(species, creature(species, 'happy'));
      const count = (rows: readonly string[]) =>
        rows.join('').split('#').length;
      expect(count(fat.slice(9, 13))).toBeGreaterThanOrEqual(
        count(creature(species, 'happy').slice(9, 13)),
      );
    }
  });
});
