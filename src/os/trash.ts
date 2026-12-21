import { create } from 'zustand';
import { eggNode, isEggIcon } from '../pet/desktop';
import { usePet } from '../pet/store';
import type { AppNode, VNode } from '../vfs';
import { announce } from './announce';
import { TRASH_ID, useDesktop } from './desktopStore';
import { playSound } from './sounds';

// The Trash (D-036): a desktop icon, not a content item. Opening it launches the trash app.
export const TRASH: AppNode = {
  id: TRASH_ID,
  kind: 'app',
  appId: 'trash',
  name: 'Trash',
};
export const TRASH_FULL: AppNode = { ...TRASH, icon: 'trashFull' };

/** Move a desktop item to the Trash, with the sound and an announcement. */
export function moveToTrash(node: VNode) {
  if (node.id === TRASH_ID) return;
  // The pet's egg isn't a content item: the pet store keeps it.
  if (isEggIcon(node.id)) usePet.getState().trashEgg();
  else useDesktop.getState().trash(node.id);
  playSound('trash');
  announce(`${node.name} moved to Trash`);
}

/** Empty Trash never empties Mike's things: it opens an error alert (shown by the shell,
 *  OS.tsx). The pet's egg is the one thing it does throw away; a new egg turns up later. */
export const useEmptyTrashAlert = create<{ open: boolean }>(() => ({
  open: false,
}));

export function emptyTrash() {
  const egg = usePet.getState().eggTrashed;
  if (egg) usePet.getState().throwAwayEgg();
  if (!egg || useDesktop.getState().trashed.length > 0) {
    useEmptyTrashAlert.setState({ open: true });
    return;
  }
  playSound('trash');
  announce('The Trash is empty. A new egg will turn up soon.');
}

/** The egg, if it's the selected desktop icon (it isn't in the content tree). */
export const selectedEgg = (id: string | null) =>
  isEggIcon(id) && !usePet.getState().pet ? eggNode() : undefined;

/** Take something out of the Trash, back to its old spot or to `at` on the desktop. */
export function putAway(node: VNode, at?: { x: number; y: number }) {
  if (isEggIcon(node.id)) usePet.getState().putEggAway();
  useDesktop.getState().putAway(node.id, at);
  useDesktop.getState().select(node.id);
  playSound('putAway');
  announce(`${node.name} put back on the desktop`);
}

/**
 * A free-standing window (the music player, D-037) being dragged over the Trash: its id,
 * or null. The Trash icon highlights; dropping it there closes the window.
 */
export const useTrashHover = create<{ windowId: string | null }>(() => ({
  windowId: null,
}));

/** Whether a point is over the Trash icon on the desktop. */
export function isOverTrash(x: number, y: number): boolean {
  const icon = document.querySelector(`[role="option"][data-id="${TRASH_ID}"]`);
  const r = icon?.getBoundingClientRect();
  return !!r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
}
