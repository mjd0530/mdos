import { defineApp } from '../types';

/** The player's size: the device is exactly its window (D-035). */
export const PLAYER_SIZE = { w: 272, h: 476 } as const;

export default defineApp({
  id: 'player',
  // TODO(mike): the player's name.
  name: 'Music',
  icon: 'player',
  instances: 'single',
  inMarkMenu: true,
  // Free-standing (D-035): it draws its own device, with no window frame.
  // Right of centre, so it doesn't land on the windows opening on the left (D-045).
  window: { size: PLAYER_SIZE, frame: 'none', place: 'right' },
  load: () => import('./PlayerApp'),
});
