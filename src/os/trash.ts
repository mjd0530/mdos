import { create } from 'zustand';
import { eggNode, isEggIcon } from '../pet/desktop';
import { usePet } from '../pet/store';
import { findNode, type AppNode, type VNode } from '../vfs';
import { DESKTOP_ID, isMine } from '../vfs/myFiles';
import { announce } from './announce';
import { TRASH_ID, useDesktop } from './desktopStore';
import {
  deleteItems,
  isTrashed,
  moveItem,
  parentOfItem,
  useItemDialog,
} from './myItems';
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
 *  OS.tsx). It does throw away the pet's egg (a new one turns up later) and, once the
 *  visitor says yes, the files and folders they made (D-044). */
export const useEmptyTrashAlert = create<{
  open: 'refused' | 'empty' | null;
}>(() => ({ open: null }));

export function emptyTrash() {
  if (useDesktop.getState().trashed.some(isMine)) {
    useItemDialog.setState({ open: 'empty', id: null });
    return;
  }
  const egg = usePet.getState().eggTrashed;
  if (egg) usePet.getState().throwAwayEgg();
  const others = useDesktop.getState().trashed.length > 0;
  if (!egg || others) {
    useEmptyTrashAlert.setState({ open: others ? 'refused' : 'empty' });
    return;
  }
  playSound('trash');
  announce('The Trash is empty. A new egg will turn up soon.');
}

/** The visitor said yes: their own trashed items go for good, and the egg with them. */
export function emptyMine() {
  const mine = useDesktop.getState().trashed.filter(isMine);
  deleteItems(mine);
  if (usePet.getState().eggTrashed) usePet.getState().throwAwayEgg();
  playSound('trash');
  announce(
    mine.length === 1 ? '1 item deleted' : `${mine.length} items deleted`,
  );
}

/** The egg, if it's the selected desktop icon (it isn't in the content tree). */
export const selectedEgg = (id: string | null) =>
  isEggIcon(id) && !usePet.getState().pet ? eggNode() : undefined;

/** Take something out of the Trash: back to its old spot, to `at` on the desktop, or (the
 *  visitor's own items) into the folder it was dropped on. */
export function putAway(
  node: VNode,
  at?: { x: number; y: number },
  folderId?: string,
) {
  if (!isEggIcon(node.id)) {
    putItemAway(node, at, folderId);
    return;
  }
  usePet.getState().putEggAway();
  useDesktop.getState().putAway(node.id, at);
  useDesktop.getState().select(node.id);
  playSound('putAway');
  announce(`${node.name} put back on the desktop`);
}

/** The visitor's items and Mike's icons go back to whichever folder they were in. */
function putItemAway(
  node: VNode,
  at?: { x: number; y: number },
  folderId?: string,
) {
  useDesktop.getState().putAway(node.id);
  const home = parentOfItem(node.id);
  // Its old folder may be in the Trash itself by now: the desktop is always there.
  const to =
    folderId ??
    (at || (home !== DESKTOP_ID && isTrashed(home)) ? DESKTOP_ID : home);
  if (to !== home || at) moveItem(node.id, to, at);
  if (to === DESKTOP_ID) useDesktop.getState().select(node.id);
  if (to !== home) return; // the move made its own sound and announcement
  playSound('putAway');
  announce(
    to === DESKTOP_ID
      ? `${node.name} put back on the desktop`
      : `${node.name} put back in ${findNode(to)?.name ?? 'its folder'}`,
  );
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
