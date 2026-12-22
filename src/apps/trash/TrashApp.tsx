import { useCallback, useEffect, useRef, useState } from 'react';
import { useDesktop, type Point } from '../../os/desktopStore';
import { useDeviceMode } from '../../os/device';
import { IconView, type IconLayout } from '../../os/IconView';
import { dropPlaceAt } from '../../os/myItems';
import { openNode } from '../../os/open';
import { emptyTrash, putAway } from '../../os/trash';
import { isEggIcon, useTrashedEgg } from '../../pet/desktop';
import { ContextMenu } from '../../ui/ContextMenu';
import { findNode, type VNode } from '../../vfs';
import { useMyFiles } from '../../vfs/myFiles';
import bar from '../../ui/toolbar.module.css';
import styles from './TrashApp.module.css';

/** The Trash window: what's been thrown away, and the way back out. */
export default function TrashApp() {
  const trashed = useDesktop((s) => s.trashed);
  // Deleted or renamed in another tab: read the list again.
  useMyFiles((s) => s.items);
  const phone = useDeviceMode() === 'phone';
  const [view, setView] = useState<IconLayout>('grid');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ node: VNode; at: Point } | null>(null);
  const closeMenu = useCallback(() => setMenu(null), []);

  const egg = useTrashedEgg();
  const nodes = [
    ...trashed
      .map((id) => findNode(id))
      .filter((node): node is VNode => !!node),
    ...(egg ? [egg] : []),
  ];
  // Opening the egg from the Trash takes it back out to the desktop, where it hatches.
  const open = (node: VNode) =>
    isEggIcon(node.id) ? putAway(node) : openNode(node);
  const count = nodes.length;

  // Putting the last item away removes the focused icon with the list: land on the
  // empty message instead of losing focus to the page.
  const emptyRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const active = document.activeElement;
    if (count === 0 && (!active || active === document.body)) {
      emptyRef.current?.focus();
    }
  }, [count]);

  return (
    <div className={styles.trash} data-drop="trash">
      <div className={`${bar.toolbar} ${bar.spread}`}>
        <button
          type="button"
          className={bar.tool}
          disabled={count === 0}
          onClick={emptyTrash}
        >
          Empty
        </button>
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
        <p ref={emptyRef} tabIndex={-1} className={styles.empty}>
          {phone
            ? 'The Trash is empty. Touch and hold an icon and choose Move to Trash.'
            : 'The Trash is empty. Drag an icon onto the Trash on the desktop.'}
        </p>
      ) : (
        <IconView
          label="Trash"
          layout={view}
          openOn={phone ? 'single' : 'double'}
          nodes={nodes}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onOpen={open}
          onContextMenu={(node, at) => {
            if (node) setMenu({ node, at });
          }}
          onDragOut={
            phone
              ? undefined
              : (id, client) => {
                  const node = nodes.find((n) => n.id === id);
                  const drop = dropPlaceAt(client, id);
                  if (!node || !drop) return;
                  if (drop.kind === 'desktop') putAway(node, drop.at);
                  if (drop.kind === 'folder') putAway(node, undefined, drop.id);
                }
          }
        />
      )}
      {menu && (
        <ContextMenu
          x={menu.at.x}
          y={menu.at.y}
          label={menu.node.name}
          onClose={closeMenu}
          items={[
            ...(isEggIcon(menu.node.id)
              ? []
              : [
                  {
                    id: 'open',
                    label: 'Open',
                    onSelect: () => openNode(menu.node),
                  },
                ]),
            {
              id: 'put-away',
              label: 'Put Away',
              onSelect: () => putAway(menu.node),
            },
          ]}
        />
      )}
    </div>
  );
}
