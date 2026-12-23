import { useCallback, useMemo, useState } from 'react';
import { ContextMenu, type ContextMenuItem } from '../ui/ContextMenu';
import { childrenOf, desktop, findNode, type VNode } from '../vfs';
import { DESKTOP_ID, isMine, useMyFiles } from '../vfs/myFiles';
import {
  besideTrashPosition,
  clampPosition,
  defaultPosition,
  trashPosition,
  TRASH_ID,
  useDesktop,
  type Point,
} from './desktopStore';
import { IconView } from './IconView';
import {
  canMove,
  canMoveTo,
  createItem,
  dropPlaceAt,
  moveItem,
  moveTargets,
  newItemEntries,
  renameItem,
  slotPosition,
  useDesktopRename,
  useItemDialog,
} from './myItems';
import { openNode } from './open';
import {
  emptyTrash,
  moveToTrash,
  TRASH,
  TRASH_FULL,
  useTrashHover,
} from './trash';
import { useDeviceMode } from './device';
import styles from './DesktopIcons.module.css';
import { useWindows } from './windows/store';
import { useDesktopPattern } from './visitPattern';
import { launch } from '../apps/launch';
import {
  feedToPet,
  hatchEgg,
  isEdible,
  isEggIcon,
  isOverPet,
  useEggIcon,
  usePetClock,
} from '../pet/desktop';
import { usePet } from '../pet/store';

/** Where each content item sits in content/fs.yaml, so icons keep their slots. */
const ORDER = new Map(desktop.children.map((node, index) => [node.id, index]));

/** The icons on the desktop: content/fs.yaml, then the visitor's own files and folders
 *  (D-044), the pet's egg and the Trash. */
export function DesktopIcons() {
  usePetClock();
  const eggIcon = useEggIcon();
  const petName = usePet((s) => s.pet?.name);
  const eggTrashed = usePet((s) => s.eggTrashed && !s.pet);
  const bounds = useWindows((s) => s.bounds);
  const phone = useDeviceMode() === 'phone';
  const { positions, selectedId, select, place, cleanUp, trashed } =
    useDesktop();
  // The music player being dragged over the Trash (D-037).
  const windowOverTrash = useTrashHover((s) => s.windowId !== null);
  const [menu, setMenu] = useState<{ node: VNode | null; at: Point } | null>(
    null,
  );
  const myItems = useMyFiles((s) => s.items);
  const filed = useMyFiles((s) => s.filed);
  const renamingId = useDesktopRename((s) => s.id);
  const closeMenu = useCallback(() => setMenu(null), []);

  const nodes = useMemo(
    () => [
      ...childrenOf(desktop).filter((node) => !trashed.includes(node.id)),
      ...(eggIcon ? [eggIcon] : []),
      trashed.length > 0 || eggTrashed ? TRASH_FULL : TRASH,
    ],
    // childrenOf reads the visitor's items from their store.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [trashed, eggIcon, eggTrashed, myItems, filed],
  );

  const positionOf = (node: VNode) => {
    const saved = positions[node.id];
    if (saved) return clampPosition(saved, bounds);
    if (node.id === TRASH_ID) return trashPosition(bounds);
    if (isEggIcon(node.id)) return besideTrashPosition(bounds);
    const mine = myItems.find((item) => item.id === node.id);
    if (mine) return slotPosition(mine.slot, bounds);
    return defaultPosition(ORDER.get(node.id) ?? 0, bounds);
  };

  const open = (node: VNode) =>
    isEggIcon(node.id) ? hatchEgg() : openNode(node);
  // The egg can go in the Trash too; emptying the Trash throws it out for a new one.
  const trash = (node: VNode) => moveToTrash(node);

  /** Make something where the desktop was right-clicked, ready to be named. */
  const make = (kind: 'folder' | 'text', client: Point) => {
    const r = document.querySelector('main')?.getBoundingClientRect();
    const at =
      phone || !r
        ? undefined
        : clampPosition(
            { x: client.x - r.left - 44, y: client.y - r.top - 20 },
            bounds,
          );
    const id = createItem(kind, DESKTOP_ID, at);
    if (id) useDesktopRename.setState({ id });
  };

  const menuItems = (node: VNode | null, at: Point): ContextMenuItem[] => {
    if (!node) {
      return [
        ...newItemEntries((kind) => make(kind, at)),
        {
          id: 'clean-up',
          label: 'Clean Up Desktop',
          startsGroup: true,
          onSelect: cleanUp,
        },
        {
          id: 'next-pattern',
          label: 'Next Desktop Pattern',
          onSelect: () => useDesktopPattern.getState().next(),
        },
        {
          id: 'choose-pattern',
          label: 'Desktop Patterns…',
          onSelect: () => launch('control-panel'),
        },
      ];
    }
    const openItem = { id: 'open', label: 'Open', onSelect: () => open(node) };
    if (isEggIcon(node.id)) {
      return [
        { id: 'open', label: 'Hatch', onSelect: () => open(node) },
        {
          id: 'trash',
          label: 'Move to Trash',
          onSelect: () => moveToTrash(node),
        },
      ];
    }
    if (node.id === TRASH_ID) {
      return [
        openItem,
        { id: 'empty', label: 'Empty Trash…', onSelect: emptyTrash },
      ];
    }
    return [
      openItem,
      ...(isMine(node.id)
        ? [
            {
              id: 'rename',
              label: 'Rename',
              onSelect: () => useDesktopRename.setState({ id: node.id }),
            },
          ]
        : []),
      // Mike's icons only offer it once there's a folder to move them to.
      ...(isMine(node.id) || moveTargets(node.id).length > 1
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
      ...(petName && isEdible(node)
        ? [
            {
              id: 'feed',
              label: `Feed to ${petName}`,
              onSelect: () => feedToPet(node),
            },
          ]
        : []),
    ];
  };

  return (
    <>
      <IconView
        label="Desktop"
        // Phones get a launcher grid (single tap); larger screens a free System 7 desktop.
        layout={phone ? 'grid' : 'free'}
        openOn={phone ? 'single' : 'double'}
        className={phone ? styles.launcher : undefined}
        nodes={nodes}
        positionOf={phone ? undefined : positionOf}
        onMove={phone ? undefined : place}
        canDropOn={(id, targetId) =>
          targetId === TRASH_ID ? id !== TRASH_ID : canMoveTo(id, targetId)
        }
        highlightedId={windowOverTrash ? TRASH_ID : null}
        onDropAt={(id, at, origin) => {
          // Dropped on the pet: it eats it (into the Trash), or says it's full.
          if (petName && isOverPet(at.x, at.y)) {
            const node = findNode(id);
            if (node) feedToPet(node);
            place(id, origin);
            return true;
          }
          // Dropped on an open folder's window: in it goes.
          const drop = canMove(id) ? dropPlaceAt(at, id) : null;
          if (drop?.kind !== 'folder' || drop.id === DESKTOP_ID) return false;
          moveItem(id, drop.id);
          return true;
        }}
        onDropOn={(id, targetId, origin) => {
          if (targetId !== TRASH_ID) {
            moveItem(id, targetId);
            return;
          }
          const node = isEggIcon(id) ? eggIcon : findNode(id);
          if (!node) return;
          // Put Away brings it back to where the drag started.
          place(id, origin);
          moveToTrash(node);
        }}
        onDelete={trash}
        renamingId={renamingId}
        onRenameStart={(node) => {
          if (isMine(node.id)) useDesktopRename.setState({ id: node.id });
        }}
        onRename={(id, name) => {
          useDesktopRename.setState({ id: null });
          if (name !== null) renameItem(id, name);
        }}
        selectedId={selectedId}
        onSelect={select}
        onOpen={open}
        onContextMenu={(node, at) => setMenu({ node, at })}
      />
      {menu && (
        <ContextMenu
          x={menu.at.x}
          y={menu.at.y}
          label={menu.node ? menu.node.name : 'Desktop'}
          onClose={closeMenu}
          items={menuItems(menu.node, menu.at)}
        />
      )}
    </>
  );
}
