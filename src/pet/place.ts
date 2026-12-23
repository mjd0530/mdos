/** A point on the desktop in pixels: for the pet and its things, the middle of the feet. */
export type Point = { x: number; y: number };

/** The size of a snack or ball, and the extra touch room around it (`.item` in the CSS). */
const TREAT = 20;
const TOUCH = 12;

/** Where a snack or ball lands: at `spot`, or just beside the pet if it would be under it,
 *  where the pet would take the tap or click meant for it. It keeps to its own side of the
 *  pet if there's room there. */
export function clearOf(
  spot: Point,
  pet: Point,
  size: { w: number; h: number },
  minX: number,
  maxX: number,
): Point {
  const gap = size.w / 2 + TREAT / 2 + TOUCH + 2;
  const under =
    Math.abs(spot.x - pet.x) < gap &&
    spot.y + TOUCH > pet.y - size.h &&
    spot.y - TREAT - TOUCH < pet.y;
  if (!under) return spot;
  const left = pet.x - gap;
  const right = pet.x + gap;
  const sides = spot.x < pet.x ? [left, right] : [right, left];
  const x = sides.find((side) => side >= minX && side <= maxX);
  return x === undefined ? spot : { ...spot, x };
}
