import { describe, expect, it } from 'vitest';
import { parsePixels } from '../../ui/pixels';
import {
  colorize,
  crackedEgg,
  creature,
  egg,
  EGG_VARIANTS,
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
