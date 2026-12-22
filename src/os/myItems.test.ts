import { beforeEach, describe, expect, it } from 'vitest';
import { childrenOf, desktop, findNode } from '../vfs';
import {
  DESKTOP_ID,
  MAX_ITEMS,
  sanitizeFiled,
  useMyFiles,
} from '../vfs/myFiles';
import { useDesktop } from './desktopStore';
import {
  canMoveTo,
  createItem,
  moveItem,
  moveTargets,
  parentOfItem,
  renameItem,
  slotPosition,
  useItemDialog,
} from './myItems';
import { emptyMine, emptyTrash, moveToTrash, putAway } from './trash';
import { useWindows } from './windows/store';

const bounds = { w: 1024, h: 700 };
const name = (id: string) => findNode(id)?.name;
const slot = (id: string) =>
  useMyFiles.getState().items.find((item) => item.id === id)?.slot;

beforeEach(() => {
  useMyFiles.setState({ items: [], filed: {} });
  useDesktop.setState({ positions: {}, trashed: [], selectedId: null });
  useWindows.setState({ bounds, windows: [], order: [] });
  useItemDialog.setState({ open: null, id: null });
});

describe('making things', () => {
  it('names them apart and gives each its own place', () => {
    const a = createItem('folder')!;
    const b = createItem('folder')!;
    expect([name(a), name(b)]).toEqual([
      'untitled folder',
      'untitled folder 2',
    ]);
    expect(slot(a)).not.toBe(slot(b));
    expect(useDesktop.getState().selectedId).toBe(b);
  });
  it('avoids a place another icon was dragged to', () => {
    useDesktop
      .getState()
      .place(desktop.children[0]!.id, slotPosition(0, bounds));
    expect(slot(createItem('text')!)).toBe(1);
  });
  it('says so when there is no room', () => {
    for (let i = 0; i < MAX_ITEMS; i++) createItem('text');
    expect(createItem('text')).toBeNull();
    expect(useItemDialog.getState().open).toBe('full');
  });
});

describe('renaming', () => {
  it('ignores an empty name and numbers one that is taken', () => {
    const a = createItem('text')!;
    const b = createItem('text')!;
    renameItem(a, '  ');
    expect(name(a)).toBe('untitled');
    renameItem(a, 'List');
    renameItem(b, 'list');
    expect(name(b)).toBe('list 2');
  });
});

describe('moving', () => {
  it('goes into folders but never into itself, its contents, Mike’s things or the Trash', () => {
    const outer = createItem('folder')!;
    const inner = createItem('folder', outer)!;
    const file = createItem('text')!;
    expect(canMoveTo(file, inner)).toBe(true);
    expect(canMoveTo(outer, outer)).toBe(false);
    expect(canMoveTo(outer, inner)).toBe(false);
    expect(canMoveTo(outer, file)).toBe(false);
    expect(canMoveTo('trash', outer)).toBe(false);
    expect(moveTargets(file).map((t) => [t.folder.id, t.depth])).toEqual([
      [DESKTOP_ID, 0],
      [outer, 1],
      [inner, 2],
    ]);
    moveToTrash(findNode(outer)!);
    expect(canMoveTo(file, inner)).toBe(false);
  });
  it('forgets its desktop spot, and takes a number if the name is taken there', () => {
    const folder = createItem('folder')!;
    createItem('text', folder);
    const file = createItem('text', DESKTOP_ID, { x: 5, y: 5 })!;
    moveItem(file, folder);
    expect(parentOfItem(file)).toBe(folder);
    expect(name(file)).toBe('untitled 2');
    expect(useDesktop.getState().positions[file]).toBeUndefined();
  });
});

describe('Mike’s icons in the visitor’s folders', () => {
  const mikes = desktop.children[0]!;
  const inside = (id: string) => {
    const folder = findNode(id);
    return folder?.kind === 'folder' ? childrenOf(folder).map((n) => n.id) : [];
  };

  it('go in and come back out, keeping their names', () => {
    const folder = createItem('folder')!;
    useDesktop.getState().place(mikes.id, { x: 5, y: 5 });
    moveItem(mikes.id, folder);
    expect(inside(folder)).toEqual([mikes.id]);
    expect(inside(DESKTOP_ID)).not.toContain(mikes.id);
    expect(useDesktop.getState().positions[mikes.id]).toBeUndefined();
    moveItem(mikes.id, DESKTOP_ID);
    expect(inside(DESKTOP_ID)).toContain(mikes.id);
    expect(useMyFiles.getState().filed).toEqual({});
  });
  it('are no longer selected once filed, so File → Open has nothing hidden', () => {
    const folder = createItem('folder')!;
    useDesktop.getState().select(mikes.id);
    moveItem(mikes.id, folder);
    expect(useDesktop.getState().selectedId).toBeNull();
  });
  it('are put back in their folder, and survive it being deleted', () => {
    const folder = createItem('folder')!;
    moveItem(mikes.id, folder);
    moveToTrash(findNode(mikes.id)!);
    putAway(findNode(mikes.id)!);
    expect(parentOfItem(mikes.id)).toBe(folder);
    moveToTrash(findNode(folder)!);
    emptyMine();
    expect(parentOfItem(mikes.id)).toBe(DESKTOP_ID);
    expect(inside(DESKTOP_ID)).toContain(mikes.id);
  });
  it('are only filed into folders that still exist', () => {
    const folder = createItem('folder')!;
    const { items } = useMyFiles.getState();
    expect(sanitizeFiled({ a: folder, b: 'mine:gone', c: 3 }, items)).toEqual({
      a: folder,
    });
  });
});

describe('the Trash', () => {
  it('puts an item back in its folder, or on the desktop if the folder is gone too', () => {
    const folder = createItem('folder')!;
    const file = createItem('text', folder)!;
    moveToTrash(findNode(file)!);
    putAway(findNode(file)!);
    expect(parentOfItem(file)).toBe(folder);
    moveToTrash(findNode(file)!);
    moveToTrash(findNode(folder)!);
    putAway(findNode(file)!);
    expect(parentOfItem(file)).toBe(DESKTOP_ID);
    expect(useDesktop.getState().trashed).toEqual([folder]);
  });
  it('asks first, then deletes only what the visitor made', () => {
    const mikes = desktop.children[0]!;
    const folder = createItem('folder')!;
    createItem('text', folder);
    moveToTrash(mikes);
    moveToTrash(findNode(folder)!);
    emptyTrash();
    expect(useItemDialog.getState().open).toBe('empty');
    expect(useMyFiles.getState().items).toHaveLength(2);
    emptyMine();
    expect(useMyFiles.getState().items).toEqual([]);
    expect(useDesktop.getState().trashed).toEqual([mikes.id]);
  });
});
