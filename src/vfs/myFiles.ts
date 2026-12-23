import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { keepOnReset, sanitizeRecord, storage } from '../os/persist';

// Files and folders the visitor makes (D-044). They live in this browser only, beside Mike's
// read-only content: src/vfs/index.ts merges the two so everything opens the same way.

/** The desktop folder's id: where new items go unless they're made inside a folder. */
export const DESKTOP_ID = 'desktop';

export interface MyItem {
  /** Starts with MY_PREFIX, so it can never clash with a content id. */
  id: string;
  kind: 'folder' | 'text';
  name: string;
  /** DESKTOP_ID or the id of another of the visitor's folders. */
  parent: string;
  /** Its place in the default desktop arrangement, after Mike's icons. */
  slot: number;
  /** Text files only. */
  text: string;
}

const MY_PREFIX = 'mine:';
export const FILES_KEY = 'mikeos:files';

// Together these stay well inside the 5 MB browsers allow a site.
export const MAX_ITEMS = 50;
export const MAX_TEXT = 20_000;
export const MAX_NAME = 40;

export const isMine = (id: string | null | undefined): id is string =>
  !!id?.startsWith(MY_PREFIX);

/** One tidy line, no longer than a label can show. */
export const cleanName = (name: string) =>
  name.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME).trim();

/** `name`, or "name 2", "name 3"… if something beside it already has that name. */
export function uniqueName(name: string, taken: readonly string[]): string {
  const used = new Set(taken.map((other) => other.toLowerCase()));
  if (!used.has(name.toLowerCase())) return name;
  for (let n = 2; ; n++) {
    const suffix = ` ${n}`;
    const next = name.slice(0, MAX_NAME - suffix.length).trimEnd() + suffix;
    if (!used.has(next.toLowerCase())) return next;
  }
}

/** An item and everything inside it. */
export function withContents(
  items: readonly MyItem[],
  ids: readonly string[],
): Set<string> {
  const found = new Set(ids);
  let size = -1;
  while (size !== found.size) {
    size = found.size;
    for (const item of items) if (found.has(item.parent)) found.add(item.id);
  }
  return found;
}

/** Saved items: well-formed ones only, none lost inside a missing folder or a loop. */
export function sanitizeItems(value: unknown): MyItem[] {
  if (!Array.isArray(value)) return [];
  const items = new Map<string, MyItem>();
  for (const entry of value as unknown[]) {
    if (items.size >= MAX_ITEMS) break;
    if (!entry || typeof entry !== 'object') continue;
    const { id, kind, name, parent, slot, text } = entry as Partial<
      Record<keyof MyItem, unknown>
    >;
    if (typeof id !== 'string' || !isMine(id) || items.has(id)) continue;
    if (kind !== 'folder' && kind !== 'text') continue;
    items.set(id, {
      id,
      kind,
      name: (typeof name === 'string' && cleanName(name)) || 'untitled',
      parent: typeof parent === 'string' ? parent : DESKTOP_ID,
      slot: Number.isInteger(slot) && (slot as number) >= 0 ? Number(slot) : 0,
      text:
        kind === 'text' && typeof text === 'string'
          ? text.slice(0, MAX_TEXT)
          : '',
    });
  }
  const all = [...items.values()];
  for (const item of all) {
    if (item.parent === DESKTOP_ID) continue;
    const inFolder = items.get(item.parent)?.kind === 'folder';
    if (!inFolder || withContents(all, [item.id]).has(item.parent)) {
      item.parent = DESKTOP_ID;
    }
  }
  return all;
}

/** Which of the visitor's folders each of Mike's desktop icons has been put in (D-046).
 *  Anything not listed is where content/fs.yaml put it. */
export type Filed = Record<string, string>;

/** Saved filing: only into folders that still exist. */
export function sanitizeFiled(value: unknown, items: readonly MyItem[]): Filed {
  const folders = new Set(
    items.filter((item) => item.kind === 'folder').map((item) => item.id),
  );
  return sanitizeRecord(
    value,
    (folder): folder is string =>
      typeof folder === 'string' && folders.has(folder),
  );
}

interface MyFilesState {
  items: MyItem[];
  filed: Filed;
  /** Put one of Mike's icons in a folder, or (null) back on the desktop. */
  file: (id: string, folder: string | null) => void;
  /** Reset Desktop: all of Mike's icons back on the desktop. */
  unfileAll: () => void;
  /** Returns the new item's id, or null if there's no room. */
  add: (item: Omit<MyItem, 'id' | 'text'>) => string | null;
  rename: (id: string, name: string) => void;
  setText: (id: string, text: string) => void;
  move: (id: string, parent: string, slot: number) => void;
  /** Delete these and everything inside them, for good. */
  remove: (ids: readonly string[]) => void;
}

const newId = () =>
  MY_PREFIX +
  Date.now().toString(36) +
  Math.random().toString(36).slice(2, 8).padEnd(6, '0');

export const useMyFiles = create<MyFilesState>()(
  persist(
    (set, get) => {
      const change = (id: string, patch: Partial<MyItem>) =>
        set((state) => ({
          items: state.items.map((item) =>
            item.id === id ? { ...item, ...patch } : item,
          ),
        }));
      return {
        items: [],
        filed: {},
        file: (id, folder) =>
          set((state) => {
            const { [id]: _, ...filed } = state.filed;
            return { filed: folder ? { ...filed, [id]: folder } : filed };
          }),
        unfileAll: () => set({ filed: {} }),
        add: (item) => {
          if (get().items.length >= MAX_ITEMS) return null;
          const id = newId();
          set((state) => ({
            items: [...state.items, { ...item, id, text: '' }],
          }));
          return id;
        },
        rename: (id, name) => change(id, { name }),
        setText: (id, text) => change(id, { text: text.slice(0, MAX_TEXT) }),
        move: (id, parent, slot) => change(id, { parent, slot }),
        remove: (ids) =>
          set((state) => {
            const gone = withContents(state.items, ids);
            const items = state.items.filter((item) => !gone.has(item.id));
            // Mike's icons are never deleted: theirs go back to the desktop.
            return { items, filed: sanitizeFiled(state.filed, items) };
          }),
      };
    },
    {
      name: FILES_KEY,
      version: 1,
      storage,
      partialize: (state) => ({ items: state.items, filed: state.filed }),
      merge: (saved, current) => {
        const s = saved as { items?: unknown; filed?: unknown } | undefined;
        const items = sanitizeItems(s?.items);
        return { ...current, items, filed: sanitizeFiled(s?.filed, items) };
      },
    },
  ),
);

// They're the visitor's own work, so Reset Desktop leaves them alone, like the pet.
keepOnReset(FILES_KEY);

// Another tab changed them: take its version, so this tab can't save over it with an old one.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === FILES_KEY) void useMyFiles.persist.rehydrate();
  });
}
