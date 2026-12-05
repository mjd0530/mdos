import { STORAGE_PREFIX } from '../../os/persist';

/**
 * The player's body colour (D-037). A new one each time it opens, never the same as
 * last time, like the desktop pattern each visit (D-033). Colours are tokens in
 * tokens.css (`--player-finish-<name>`); the 1-bit display ignores them.
 */
export const FINISHES = [
  'white',
  'silver',
  'blue',
  'pink',
  'green',
  'gold',
] as const;

export type Finish = (typeof FINISHES)[number];

const LAST_FINISH_KEY = `${STORAGE_PREFIX}lastFinish`;

/** Pick any finish except `last`. `random` returns [0, 1), like Math.random. */
export function pickFinish(
  last: string | null,
  random: () => number = Math.random,
): Finish {
  const choices = FINISHES.filter((name) => name !== last);
  return choices[Math.floor(random() * choices.length)] ?? 'white';
}

/** A finish for this opening of the player: any but the one shown last time. Pure, so
 *  React may call it more than once; `rememberFinish` stores the one actually shown. */
export function pickForThisOpening(): Finish {
  let last: string | null = null;
  try {
    last = window.localStorage.getItem(LAST_FINISH_KEY);
  } catch {
    /* blocked storage: any finish will do */
  }
  return pickFinish(last);
}

/** Remember the finish on screen, so the next opening picks a different one. */
export function rememberFinish(finish: Finish) {
  try {
    window.localStorage.setItem(LAST_FINISH_KEY, finish);
  } catch {
    /* blocked storage: repeats just become possible */
  }
}
