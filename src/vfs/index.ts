import { docLoaders, menu, tree } from 'virtual:vfs';
import { isMine, useMyFiles, type MyItem } from './myFiles';
import type { Doc, FolderNode, VNode } from './types';

export type {
  AppNode,
  Doc,
  FolderNode,
  ImageNode,
  TextNode,
  VNode,
} from './types';
export { DEFAULT_ICONS } from './types';

/** The desktop folder: the root of everything in content/fs.yaml. */
export const desktop: FolderNode = tree;

/** Docs and links in the MDOS menu, under About MDOS (content/fs.yaml `menu:`). */
export const menuItems: VNode[] = menu;

const byId = new Map<string, VNode>();
const parentOf = new Map<string, string>();
(function index(folder: FolderNode) {
  byId.set(folder.id, folder);
  for (const child of folder.children) {
    byId.set(child.id, child);
    parentOf.set(child.id, folder.id);
    if (child.kind === 'folder') index(child);
  }
})(desktop);

const myItem = (id: string) =>
  useMyFiles.getState().items.find((item) => item.id === id);

const toNode = (item: MyItem): VNode =>
  item.kind === 'folder'
    ? {
        id: item.id,
        kind: 'folder',
        name: item.name,
        children: myChildren(item.id),
      }
    : { id: item.id, kind: 'text', name: item.name };

/** The visitor's own items in a folder (D-044). Components that show them must also
 *  subscribe to `useMyFiles` so they update. */
export const myChildren = (folderId: string): VNode[] =>
  useMyFiles
    .getState()
    .items.filter((item) => item.parent === folderId)
    .map(toNode);

/** Everything in a folder: Mike's content, then the visitor's own items. */
export function childrenOf(folder: FolderNode): VNode[] {
  if (folder.id === desktop.id) {
    return [...desktop.children, ...myChildren(desktop.id)];
  }
  return folder.children;
}

/** Any node by id: Mike's content or one of the visitor's own items. */
export function findNode(id: string): VNode | undefined {
  if (!isMine(id)) return byId.get(id);
  const item = myItem(id);
  return item && toNode(item);
}

/** The folder that contains a node. */
export function parentFolder(id: string): FolderNode | undefined {
  const parent = byId.get(parentOf.get(id) ?? '');
  return parent?.kind === 'folder' ? parent : undefined;
}

/** Folders from the desktop down to (and including) this node: for Files' path menu. */
export function pathTo(id: string): VNode[] {
  const path: VNode[] = [];
  let current: string | undefined = id;
  while (current) {
    const node = findNode(current);
    if (!node) break;
    path.unshift(node);
    current = myItem(current)?.parent ?? parentOf.get(current);
  }
  return path;
}

/** Load a document's content (a separate, cached chunk per document). */
export async function loadDoc(docId: string): Promise<Doc> {
  const loader = docLoaders[docId];
  if (!loader) throw new Error(`No document "${docId}"`);
  return (await loader()).default;
}
