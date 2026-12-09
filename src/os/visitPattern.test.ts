import { describe, expect, it } from 'vitest';
import { PATTERNS } from '../assets/patterns';
import { nextPattern, pickPattern, useDesktopPattern } from './visitPattern';

const names = Object.keys(PATTERNS);

describe('pickPattern', () => {
  it('never repeats the last pattern', () => {
    for (const last of names) {
      for (const r of [0, 0.25, 0.5, 0.75, 0.999]) {
        const picked = pickPattern(last, () => r);
        expect(picked).not.toBe(last);
        expect(names).toContain(picked);
      }
    }
  });

  it('can pick every pattern on a first visit', () => {
    const picks = new Set(
      names.map((_, i) => pickPattern(null, () => i / names.length)),
    );
    expect(picks.size).toBe(names.length);
  });

  it('ignores an unknown last pattern', () => {
    expect(names).toContain(pickPattern('plaid', () => 0.5));
  });
});

describe('useDesktopPattern', () => {
  it('starts on a pattern; a choice lasts until reset', () => {
    const start = useDesktopPattern.getState().pattern;
    expect(names).toContain(start);
    const other = start === 'weave' ? 'bricks' : 'weave';
    useDesktopPattern.getState().choose(other);
    expect(useDesktopPattern.getState().pattern).toBe(other);
    useDesktopPattern.getState().reset();
    expect(useDesktopPattern.getState().pattern).toBe(start);
  });

  it('steps to the next pattern', () => {
    const start = useDesktopPattern.getState().pattern;
    useDesktopPattern.getState().next();
    expect(useDesktopPattern.getState().pattern).toBe(nextPattern(start));
    expect(useDesktopPattern.getState().pattern).not.toBe(start);
    useDesktopPattern.getState().reset();
  });
});

describe('nextPattern', () => {
  it('visits every pattern and wraps round', () => {
    const first = names[0] as keyof typeof PATTERNS;
    let current = first;
    const seen = new Set<string>();
    for (let i = 0; i < names.length; i++) {
      seen.add(current);
      current = nextPattern(current);
    }
    expect(seen.size).toBe(names.length);
    expect(current).toBe(first);
  });
});
