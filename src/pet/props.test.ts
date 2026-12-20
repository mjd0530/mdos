import { describe, expect, it } from 'vitest';
import { parsePixels } from '../ui/pixels';
import { METERS } from './model';
import { METER_ICONS } from './props';

describe('meter icons', () => {
  it('has a 7x7 icon for every meter', () => {
    for (const meter of METERS) {
      const art = parsePixels(METER_ICONS[meter].rows);
      expect([art.width, art.height]).toEqual([7, 7]);
    }
  });

  it('draws each meter differently, and Health is a red cross', () => {
    const shapes = METERS.map((meter) => METER_ICONS[meter].rows.join('/'));
    expect(new Set(shapes).size).toBe(METERS.length);
    expect(METER_ICONS.health.color).toBe('#dd2222');
    expect(METER_ICONS.health.rows).toEqual([
      '  ###  ',
      '  ###  ',
      '#######',
      '#######',
      '#######',
      '  ###  ',
      '  ###  ',
    ]);
  });
});
