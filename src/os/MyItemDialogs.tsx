import { useState } from 'react';
import { findNode } from '../vfs';
import { isMine, MAX_ITEMS, useMyFiles, withContents } from '../vfs/myFiles';
import { Alert } from '../ui/Alert';
import { Radio } from '../ui/Radio';
import { useDesktop } from './desktopStore';
import { moveItem, moveTargets, parentOfItem, useItemDialog } from './myItems';
import styles from './MyItemDialogs.module.css';
import { emptyMine } from './trash';

const close = () => useItemDialog.setState({ open: null, id: null });

/** Alerts about the visitor's own files and folders (D-044). */
export function MyItemDialogs() {
  const open = useItemDialog((s) => s.open);
  const moving = useItemDialog((s) => s.id);
  const trashed = useDesktop((s) => s.trashed);
  const items = useMyFiles((s) => s.items);
  const filed = useMyFiles((s) => s.filed);
  const mine = trashed.filter(isMine).length;
  const others = trashed.length > mine;
  const gone = withContents(items, trashed.filter(isMine));
  // Some of Mike's icons are in a folder that's about to go.
  const rescued = Object.entries(filed).some(
    ([id, folder]) => gone.has(folder) && !trashed.includes(id),
  );

  return (
    <>
      <Alert open={open === 'full'} title="The disk is full" onClose={close}>
        <p>
          MDOS has room for {MAX_ITEMS} of your files and folders. Throw some
          away and empty the Trash to make space.
        </p>
      </Alert>

      <Alert
        open={open === 'empty'}
        title="Empty the Trash?"
        buttons={[
          { value: 'empty', label: 'Empty' },
          { value: 'cancel', label: 'Cancel', isDefault: true },
        ]}
        onClose={(value) => {
          close();
          if (value === 'empty') emptyMine();
        }}
      >
        <p>
          {mine === 1
            ? 'The item you made will be gone for good'
            : `The ${mine} items you made will be gone for good`}
          , with anything inside. You can't undo this.
        </p>
        {rescued ? (
          <p>Anything of Mike's inside goes back to the desktop.</p>
        ) : (
          others && <p>Mike's things stay put.</p>
        )}
      </Alert>

      {open === 'move' && moving && <MoveTo key={moving} id={moving} />}
    </>
  );
}

/** Move To…: what dragging into a folder does, for keyboards, phones and screen readers. */
function MoveTo({ id }: { id: string }) {
  const node = findNode(id);
  const from = parentOfItem(id);
  const [to, setTo] = useState(from);
  if (!node) return null;

  return (
    <Alert
      open
      title={`Move “${node.name}” to:`}
      icon="folder"
      buttons={[
        { value: 'cancel', label: 'Cancel' },
        { value: 'move', label: 'Move', isDefault: true },
      ]}
      onClose={(value) => {
        close();
        if (value === 'move') moveItem(id, to);
      }}
    >
      <fieldset className={styles.targets}>
        <legend className="visually-hidden">Folder</legend>
        {moveTargets(id).map(({ folder, depth }) => (
          <Radio
            key={folder.id}
            name="move-to"
            value={folder.id}
            checked={to === folder.id}
            onChange={() => setTo(folder.id)}
            style={{ marginLeft: Math.min(depth, 6) * 16 }}
          >
            {folder.name}
            {folder.id === from && ' (it’s here now)'}
          </Radio>
        ))}
      </fieldset>
    </Alert>
  );
}
