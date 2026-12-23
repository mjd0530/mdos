import { describe, expect, it } from 'vitest';
import { clearOf } from './place';

describe('where a snack or ball lands', () => {
  const size = { w: 48, h: 48 };
  const pet = { x: 200, y: 500 };
  const land = (x: number, y = 500, at = pet) =>
    clearOf({ x, y }, at, size, 32, 380);

  it('stays where it is when it is clear of the pet', () => {
    expect(land(100)).toEqual({ x: 100, y: 500 });
    expect(land(200, 300)).toEqual({ x: 200, y: 300 });
    expect(land(200, 600)).toEqual({ x: 200, y: 600 });
  });

  it('moves beside the pet, on the side it was on', () => {
    expect(land(190)).toEqual({ x: 152, y: 500 });
    expect(land(210)).toEqual({ x: 248, y: 500 });
  });

  it('takes the other side at the edge of the screen', () => {
    expect(land(35, 500, { x: 40, y: 500 }).x).toBe(88);
    expect(land(378, 500, { x: 370, y: 500 }).x).toBe(322);
  });
});
