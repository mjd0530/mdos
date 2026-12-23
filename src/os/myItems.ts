import { create } from 'zustand';
import {
  childrenOf,
  desktop,
  findNode,
  pathTo,
  type FolderNode,
  type VNode,
} from '../vfs';
import {
  cleanName,
  DESKTOP_ID,
  isMine,
  uniqueName,
  useMyFiles,
  withContents,
} from '../vfs/myFiles';
import { announce } from './announce';
import {
  clampPosition,
  defaultPosition,
  ICON_CELL,
  useDesktop,
  type Point,
} from './desktopStore';
import { playSound } from './sounds';
import { useWindows } from './windows/store';

// Making, renaming and moving the visitor's own files and folders (D-044): each action keeps
// the file store, the icon's place on the desktop and the announcements in step.

type Bounds = { w: number; h: number };

/** Alerts about the visitor's items, shown by MyItemDialogs. */
export const useItemDialog = create<{
  open: 'full' | 'empty' | 'move' | null;
  /** What Move To… is moving. */
  id: string | null;
}>(() => ({ open: null, id: null }));

/** The desktop icon whose name is being edited, if any. */
export const useDesktopRename = create<{ id: string | null }>(() => ({
  id: null,
}));

/** Where one of the visitor's items sits on the desktop until it's dragged somewhere. */
export const slotPosition = (slot: number, bounds: Bounds): Point =>
  defaultPosition(desktop.children.length + slot, bounds);

/** The first place after Mike's icons that no other icon is using. */
function freeSlot(): number {
  const { bounds } = useWindows.getState();
  const { positions } = useDesktop.getState();
  const mine = useMyFiles
    .getState()
    .items.filter((item) => item.parent === DESKTOP_ID);
  const taken = new Set(
    mine.filter((item) => !positions[item.id]).map((item) => item.slot),
  );
  const placed = Object.values(positions).map((p) => clampPosition(p, bounds));
  const covered = (at: Point) =>
    placed.some(
      (p) =>
        Math.abs(p.x - at.x) < ICON_CELL.w &&
        Math.abs(p.y - at.y) < ICON_CELL.h,
    );
  let slot = 0;
  // Enough tries to pass every item; a completely covered desktop just reuses one.
  while (slot < 200 && (taken.has(slot) || covered(slotPosition(slot, bounds))))
    slot++;
  return slot;
}

const namesIn = (folderId: string, except?: string) => {
  const folder = findNode(folderId);
  return folder?.kind === 'folder'
    ? childrenOf(folder)
        .filter((node) => node.id !== except)
        .map((node) => node.name)
    : [];
};

/** Make a folder or text file, on the desktop (at `at`, if given) or in a folder. Returns its
 *  id, or null with an alert if there's no room for more. */
export function createItem(
  kind: 'folder' | 'text',
  parent: string = DESKTOP_ID,
  at?: Point,
): string | null {
  const name = uniqueName(
    kind === 'folder' ? 'untitled folder' : 'untitled',
    namesIn(parent),
  );
  const id = useMyFiles
    .getState()
    .add({ kind, name, parent, slot: freeSlot() });
  if (!id) {
    useItemDialog.setState({ open: 'full' });
    return null;
  }
  if (parent === DESKTOP_ID) {
    if (at) useDesktop.getState().place(id, at);
    useDesktop.getState().select(id);
  }
  announce(`${name} created`);
  return id;
}

/** Give an item a new name; an empty or unchanged one is ignored. A name already used beside
 *  it gets a number, so two icons never look the same. */
export function renameItem(id: string, typed: string) {
  const node = findNode(id);
  const item = useMyFiles.getState().items.find((other) => other.id === id);
  const wanted = cleanName(typed);
  if (!node || !item || !wanted || wanted === node.name) return;
  const name = uniqueName(wanted, namesIn(item.parent, id));
  useMyFiles.getState().rename(id, name);
  announce(`Renamed to ${name}`);
}

/** Is it in the Trash, or inside a folder that is? */
export const isTrashed = (id: string) => {
  const { trashed } = useDesktop.getState();
  return pathTo(id).some((node) => trashed.includes(node.id));
};

/** Can this icon be put in folders? The visitor's own items, and Mike's desktop icons
 *  (D-046), though not what's inside his folders, the pet's egg or the Trash. */
export const canMove = (id: string) =>
  isMine(id) || desktop.children.some((node) => node.id === id);

/** Can this item go in this folder? Only into the visitor's own folders (or the desktop),
 *  and never into itself or the Trash. */
export function canMoveTo(id: string, folderId: string): boolean {
  if (!canMove(id)) return false;
  if (folderId === DESKTOP_ID) return true;
  if (findNode(folderId)?.kind !== 'folder' || !isMine(folderId)) return false;
  const { items } = useMyFiles.getState();
  return !withContents(items, [id]).has(folderId) && !isTrashed(folderId);
}

/** Move an item into a folder, or onto the desktop (at `at`, if given). */
export function moveItem(id: string, folderId: string, at?: Point) {
  const node = findNode(id);
  if (!node || !canMoveTo(id, folderId)) return;
  const desk = useDesktop.getState();
  if (parentOfItem(id) !== folderId) {
    // Mike's names stay as they are; the visitor's get a number if theirs is taken.
    const name = isMine(id)
      ? uniqueName(node.name, namesIn(folderId, id))
      : node.name;
    // Its old place on the desktop means nothing anywhere else.
    desk.forget(id);
    if (isMine(id)) {
      useMyFiles.getState().move(id, folderId, freeSlot());
      if (name !== node.name) useMyFiles.getState().rename(id, name);
    } else {
      useMyFiles.getState().file(id, folderId === DESKTOP_ID ? null : folderId);
    }
    playSound('putAway');
    announce(`${name} moved to ${findNode(folderId)?.name ?? 'the folder'}`);
  }
  if (folderId === DESKTOP_ID && at) desk.place(id, at);
}

/** Every folder an item could move to, the desktop first, with how deep each one is. */
export function moveTargets(
  id: string,
): { folder: FolderNode; depth: number }[] {
  const targets = [{ folder: desktop, depth: 0 }];
  const visit = (folder: FolderNode, depth: number) => {
    for (const child of childrenOf(folder)) {
      if (child.kind !== 'folder' || !canMoveTo(id, child.id)) continue;
      targets.push({ folder: child, depth });
      visit(child, depth + 1);
    }
  };
  visit(desktop, 1);
  return targets;
}

/** The folder a movable icon is in. */
export function parentOfItem(id: string): string {
  const { items, filed } = useMyFiles.getState();
  return (
    items.find((item) => item.id === id)?.parent ?? filed[id] ?? DESKTOP_ID
  );
}

/** Delete the visitor's items for good (Empty Trash), closing any windows showing them. */
export function deleteItems(ids: readonly string[]) {
  const gone = withContents(useMyFiles.getState().items, ids);
  const windows = useWindows.getState();
  for (const win of windows.windows) {
    if (win.key && gone.has(win.key)) windows.close(win.id, { sound: false });
  }
  useMyFiles.getState().remove(ids);
  for (const id of gone) useDesktop.getState().forget(id);
}

export type DropPlace =
  | { kind: 'folder'; id: string }
  | { kind: 'trash' }
  | { kind: 'desktop'; at: Point };

/** What an icon dragged to `client` (viewport coordinates) would land on: a folder's icon or
 *  open window, the Trash, or the bare desktop. */
export function dropPlaceAt(
  client: Point,
  draggedId: string,
): DropPlace | null {
  const top = document
    .elementsFromPoint(client.x, client.y)
    .find((el) => !el.closest(`[data-id="${CSS.escape(draggedId)}"]`));
  if (!top) return null;
  const iconId = top.closest('[role="option"]')?.getAttribute('data-id');
  if (iconId === 'trash') return { kind: 'trash' };
  if (iconId && canMoveTo(draggedId, iconId)) {
    return { kind: 'folder', id: iconId };
  }
  const windowEl = top.closest('[role="dialog"]');
  if (windowEl) {
    const place = windowEl
      .querySelector('[data-drop]')
      ?.getAttribute('data-drop');
    if (place === 'trash') return { kind: 'trash' };
    return place && canMoveTo(draggedId, place)
      ? { kind: 'folder', id: place }
      : null;
  }
  const r = top.closest('main')?.getBoundingClientRect();
  if (!r) return null;
  // Centre the icon on the pointer.
  return {
    kind: 'desktop',
    at: {
      x: Math.max(0, client.x - r.left - ICON_CELL.w / 2),
      y: Math.max(0, client.y - r.top - 20),
    },
  };
}

/** The menu entries that make things, for the desktop's and Files' menus. */
export const newItemEntries = (make: (kind: 'folder' | 'text') => void) => [
  { id: 'new-folder', label: 'New Folder', onSelect: () => make('folder') },
  { id: 'new-text', label: 'New Text File', onSelect: () => make('text') },
];

export const isMyNode = (node: VNode | null | undefined): node is VNode =>
  isMine(node?.id);
