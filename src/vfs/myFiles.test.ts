import { beforeEach, describe, expect, it } from 'vitest';
import { childrenOf, desktop, findNode, pathTo } from './index';
import {
  cleanName,
  DESKTOP_ID,
  isMine,
  MAX_ITEMS,
  MAX_NAME,
  MAX_TEXT,
  sanitizeItems,
  uniqueName,
  useMyFiles,
} from './myFiles';

const add = (
  kind: 'folder' | 'text',
  name: string,
  parent = DESKTOP_ID,
): string => useMyFiles.getState().add({ kind, name, parent, slot: 0 })!;

beforeEach(() => useMyFiles.setState({ items: [] }));

describe('names', () => {
  it('are one tidy, short line', () => {
    expect(cleanName('  a \n b  ')).toBe('a b');
    expect(cleanName('x'.repeat(99))).toHaveLength(MAX_NAME);
  });
  it('get a number when taken, whatever the case', () => {
    expect(uniqueName('Notes', ['other'])).toBe('Notes');
    expect(uniqueName('Notes', ['notes', 'Notes 2'])).toBe('Notes 3');
    const long = 'x'.repeat(MAX_NAME);
    expect(uniqueName(long, [long])).toHaveLength(MAX_NAME);
  });
});

describe('the visitor’s files in the tree', () => {
  it('sit after Mike’s items, nest, and have a path', () => {
    const folder = add('folder', 'Ideas');
    const file = add('text', 'One', folder);
    expect(isMine(folder)).toBe(true);
    expect(childrenOf(desktop).at(-1)?.id).toBe(folder);
    expect(findNode(file)).toEqual({ id: file, kind: 'text', name: 'One' });
    expect(pathTo(file).map((n) => n.name)).toEqual([
      desktop.name,
      'Ideas',
      'One',
    ]);
  });
  it('never share an id with content', () => {
    expect(desktop.children.some((node) => isMine(node.id))).toBe(false);
  });
  it('are deleted with everything inside', () => {
    const outer = add('folder', 'A');
    const inner = add('folder', 'B', outer);
    add('text', 'C', inner);
    const kept = add('text', 'D');
    useMyFiles.getState().remove([outer]);
    expect(useMyFiles.getState().items.map((i) => i.id)).toEqual([kept]);
  });
  it('stop at the limits', () => {
    for (let i = 0; i < MAX_ITEMS; i++) add('text', `f${i}`);
    expect(add('text', 'one more')).toBeNull();
    const { id } = useMyFiles.getState().items[0]!;
    useMyFiles.getState().setText(id, 'x'.repeat(MAX_TEXT + 5));
    expect(useMyFiles.getState().items[0]!.text).toHaveLength(MAX_TEXT);
  });
});

describe('sanitizeItems', () => {
  const item = (id: string, parent = DESKTOP_ID, kind = 'folder') => ({
    id: `mine:${id}`,
    kind,
    name: id,
    parent,
    slot: 0,
    text: '',
  });
  it('drops junk and repeats', () => {
    expect(sanitizeItems('nope')).toEqual([]);
    expect(
      sanitizeItems([
        null,
        3,
        { ...item('a'), id: 'portfolio' },
        { ...item('b'), kind: 'app' },
        item('c'),
        item('c'),
      ]).map((i) => i.id),
    ).toEqual(['mine:c']);
  });
  it('repairs missing names, slots and text', () => {
    expect(
      sanitizeItems([{ id: 'mine:a', kind: 'text', name: ' ', slot: -1 }]),
    ).toEqual([
      {
        id: 'mine:a',
        kind: 'text',
        name: 'untitled',
        parent: DESKTOP_ID,
        slot: 0,
        text: '',
      },
    ]);
  });
  it('brings items in a missing folder, a file or a loop back to the desktop', () => {
    const items = sanitizeItems([
      item('lost', 'mine:gone'),
      item('file', DESKTOP_ID, 'text'),
      item('in-file', 'mine:file'),
      item('a', 'mine:b'),
      item('b', 'mine:a'),
    ]);
    const parent = Object.fromEntries(items.map((i) => [i.name, i.parent]));
    expect(parent['lost']).toBe(DESKTOP_ID);
    expect(parent['in-file']).toBe(DESKTOP_ID);
    // One of the two comes out, which breaks the loop.
    expect(parent['a']).toBe(DESKTOP_ID);
    expect(parent['b']).toBe('mine:a');
  });
});
