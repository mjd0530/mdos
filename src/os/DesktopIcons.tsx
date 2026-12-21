import { useCallback, useMemo, useState } from 'react';
import { ContextMenu, type ContextMenuItem } from '../ui/ContextMenu';
import { desktop, type VNode } from '../vfs';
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

/** The icons on the desktop, from content/fs.yaml, plus the pet's egg and the Trash. */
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
  const closeMenu = useCallback(() => setMenu(null), []);

  const nodes = useMemo(
    () => [
      ...desktop.children.filter((node) => !trashed.includes(node.id)),
      ...(eggIcon ? [eggIcon] : []),
      trashed.length > 0 || eggTrashed ? TRASH_FULL : TRASH,
    ],
    [trashed, eggIcon, eggTrashed],
  );

  const positionOf = (node: VNode) => {
    const saved = positions[node.id];
    if (saved) return clampPosition(saved, bounds);
    if (node.id === TRASH_ID) return trashPosition(bounds);
    if (isEggIcon(node.id)) return besideTrashPosition(bounds);
    return defaultPosition(ORDER.get(node.id) ?? 0, bounds);
  };

  const open = (node: VNode) =>
    isEggIcon(node.id) ? hatchEgg() : openNode(node);
  // The egg can go in the Trash too; emptying the Trash throws it out for a new one.
  const trash = (node: VNode) => moveToTrash(node);

  const menuItems = (node: VNode | null): ContextMenuItem[] => {
    if (!node) {
      return [
        { id: 'clean-up', label: 'Clean Up Desktop', onSelect: cleanUp },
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
        dropTargetId={TRASH_ID}
        dropTargetHighlighted={windowOverTrash}
        // Dropped on the pet: it eats it (into the Trash), or says it's full.
        onDropAt={(id, at) => {
          if (!petName || !isOverPet(at.x, at.y)) return false;
          const node = desktop.children.find((n) => n.id === id);
          if (node) feedToPet(node);
          return true;
        }}
        onDropOnTarget={(id, origin) => {
          const node = isEggIcon(id)
            ? eggIcon
            : desktop.children.find((n) => n.id === id);
          if (!node) return;
          // Put Away brings it back to where the drag started.
          place(id, origin);
          moveToTrash(node);
        }}
        onDelete={trash}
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
          items={menuItems(menu.node)}
        />
      )}
    </>
  );
}
