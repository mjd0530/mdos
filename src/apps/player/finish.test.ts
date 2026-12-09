import { describe, expect, it } from 'vitest';
import { FINISHES, pickFinish } from './finish';

describe('pickFinish', () => {
  it('never repeats the last finish', () => {
    for (const last of FINISHES) {
      for (let r = 0; r < 1; r += 0.05) {
        expect(pickFinish(last, () => r)).not.toBe(last);
      }
    }
  });

  it('can pick every finish', () => {
    const seen = new Set(
      Array.from({ length: 20 }, (_, i) => pickFinish(null, () => i / 20)),
    );
    expect(seen.size).toBe(FINISHES.length);
  });
});
