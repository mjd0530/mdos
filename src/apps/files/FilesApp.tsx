import { useCallback, useEffect, useState } from 'react';
import { announce } from '../../os/announce';
import { useDeviceMode } from '../../os/device';
import { useDesktop, type Point } from '../../os/desktopStore';
import { IconView, type IconLayout } from '../../os/IconView';
import {
  canMove,
  canMoveTo,
  createItem,
  dropPlaceAt,
  isTrashed,
  moveItem,
  moveTargets,
  newItemEntries,
  renameItem,
  useItemDialog,
} from '../../os/myItems';
import { openNode } from '../../os/open';
import { moveToTrash } from '../../os/trash';
import { Button } from '../../ui/Button';
import { ContextMenu, type ContextMenuItem } from '../../ui/ContextMenu';
import { childrenOf, desktop, findNode, pathTo, type VNode } from '../../vfs';
import { isMine, useMyFiles } from '../../vfs/myFiles';
import type { AppProps } from '../types';
import type { FilesPayload } from './index';
import bar from '../../ui/toolbar.module.css';
import styles from './FilesApp.module.css';

interface History {
  stack: string[];
  index: number;
}

/** Browse folders. Double-clicking a folder navigates in this window; files open their app. */
export default function FilesApp({
  payload,
  setTitle,
}: AppProps<FilesPayload>) {
  const [history, setHistory] = useState<History>({
    stack: [payload?.folderId ?? 'desktop'],
    index: 0,
  });
  const [view, setView] = useState<IconLayout>('grid');
  const phone = useDeviceMode() === 'phone';
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ node: VNode | null; at: Point } | null>(
    null,
  );
  const closeMenu = useCallback(() => setMenu(null), []);
  // The visitor's own items can change from anywhere: the desktop, Trash or another window.
  useMyFiles((s) => s.items);
  useMyFiles((s) => s.filed);

  const folderId = history.stack[history.index] ?? 'desktop';
  const folder = findNode(folderId);
  const trashed = useDesktop((s) => s.trashed);
  // What's in the Trash is hidden, like on the desktop itself.
  const children =
    folder?.kind === 'folder'
      ? childrenOf(folder).filter((node) => !trashed.includes(node.id))
      : [];
  // Mike's folders are read-only; things can be made on the desktop and in the visitor's own.
  const canMake =
    folderId === desktop.id || (isMine(folderId) && !isTrashed(folderId));

  const make = (kind: 'folder' | 'text') => {
    const id = createItem(kind, folderId);
    if (!id) return;
    setSelectedId(id);
    setRenamingId(id);
  };

  const menuItems = (node: VNode | null): ContextMenuItem[] => {
    if (!node) return canMake ? newItemEntries(make) : [];
    const openItem = { id: 'open', label: 'Open', onSelect: () => open(node) };
    if (!canMove(node.id)) return [openItem];
    return [
      openItem,
      ...(isMine(node.id)
        ? [
            {
              id: 'rename',
              label: 'Rename',
              onSelect: () => setRenamingId(node.id),
            },
          ]
        : []),
      ...(isMine(node.id) ||
      folderId !== desktop.id ||
      moveTargets(node.id).length > 1
        ? [
            {
              id: 'move',
              label: 'Move To…',
              onSelect: () =>
                useItemDialog.setState({ open: 'move', id: node.id }),
            },
          ]
        : []),
      {
        id: 'trash',
        label: 'Move to Trash',
        onSelect: () => moveToTrash(node),
      },
    ];
  };

  useEffect(() => {
    if (folder) setTitle(folder.name);
  }, [folder, setTitle]);

  const go = (id: string) => {
    if (id === folderId) return;
    setHistory(({ stack, index }) => ({
      stack: [...stack.slice(0, index + 1), id],
      index: index + 1,
    }));
    setSelectedId(null);
    announce(`${findNode(id)?.name ?? 'Folder'} folder`);
  };

  const step = (delta: -1 | 1) => {
    const index = history.index + delta;
    const target = history.stack[index];
    if (!target) return;
    setHistory({ ...history, index });
    setSelectedId(null);
    announce(`${findNode(target)?.name ?? 'Folder'} folder`);
  };

  const open = (node: VNode) => {
    if (node.kind === 'folder') go(node.id);
    else openNode(node);
  };

  if (!folder || folder.kind !== 'folder') {
    return (
      <div className={styles.empty}>
        <p role="alert">This folder no longer exists.</p>
        <Button onClick={() => go(desktop.id)}>Go to Desktop</Button>
      </div>
    );
  }

  const count = children.length;

  return (
    <div className={styles.files} data-drop={folderId}>
      <div className={bar.toolbar}>
        <div className={bar.group}>
          <button
            type="button"
            className={bar.tool}
            onClick={() => step(-1)}
            disabled={history.index === 0}
            aria-label="Back"
          >
            ◀
          </button>
          <button
            type="button"
            className={bar.tool}
            onClick={() => step(1)}
            disabled={history.index >= history.stack.length - 1}
            aria-label="Forward"
          >
            ▶
          </button>
        </div>
        <nav aria-label="Folder path" className={styles.path}>
          <ol>
            {pathTo(folderId).map((node, i, all) => (
              <li key={node.id}>
                {i === all.length - 1 ? (
                  <span aria-current="location">{node.name}</span>
                ) : (
                  <button
                    type="button"
                    className={styles.crumb}
                    onClick={() => go(node.id)}
                  >
                    {node.name}
                  </button>
                )}
              </li>
            ))}
          </ol>
        </nav>
        {canMake && (
          <button
            type="button"
            className={bar.tool}
            aria-haspopup="menu"
            onClick={(event) => {
              const r = event.currentTarget.getBoundingClientRect();
              setMenu({ node: null, at: { x: r.left, y: r.bottom + 2 } });
            }}
          >
            New ▾
          </button>
        )}
        <div className={bar.group} role="group" aria-label="View">
          <button
            type="button"
            className={bar.tool}
            aria-pressed={view === 'grid'}
            onClick={() => setView('grid')}
          >
            Icons
          </button>
          <button
            type="button"
            className={bar.tool}
            aria-pressed={view === 'list'}
            onClick={() => setView('list')}
          >
            List
          </button>
        </div>
      </div>
      <p className={styles.status}>
        {count === 1 ? '1 item' : `${count} items`}
      </p>
      {count === 0 ? (
        <p
          className={styles.empty}
          onContextMenu={(event) => {
            if (!canMake) return;
            event.preventDefault();
            setMenu({ node: null, at: { x: event.clientX, y: event.clientY } });
          }}
        >
          This folder is empty.
        </p>
      ) : (
        <IconView
          label={folder.name}
          layout={view}
          openOn={phone ? 'single' : 'double'}
          nodes={children}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onOpen={open}
          onContextMenu={(node, at) => setMenu({ node, at })}
          onDelete={(node) => {
            if (canMove(node.id)) moveToTrash(node);
          }}
          renamingId={renamingId}
          onRenameStart={(node) => {
            if (isMine(node.id)) setRenamingId(node.id);
          }}
          onRename={(id, name) => {
            setRenamingId(null);
            if (name !== null) renameItem(id, name);
          }}
          canDropOn={canMoveTo}
          onDropOn={(id, targetId) => moveItem(id, targetId)}
          onDragOut={
            phone
              ? undefined
              : (id, client) => {
                  const node = findNode(id);
                  const drop = canMove(id) ? dropPlaceAt(client, id) : null;
                  if (!node || !drop) return;
                  if (drop.kind === 'trash') moveToTrash(node);
                  else if (drop.kind === 'folder') moveItem(id, drop.id);
                  else moveItem(id, desktop.id, drop.at);
                }
          }
        />
      )}
      {menu && menuItems(menu.node).length > 0 && (
        <ContextMenu
          x={menu.at.x}
          y={menu.at.y}
          label={menu.node ? menu.node.name : folder.name}
          onClose={closeMenu}
          items={menuItems(menu.node)}
        />
      )}
    </div>
  );
}
