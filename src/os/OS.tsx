import type { CSSProperties } from 'react';
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { patternImage } from '../assets/patterns';
import { Alert } from '../ui/Alert';
import { APPS } from '../apps/registry';
import { launch } from '../apps/launch';
import { announce } from './announce';
import { Announcer } from './Announcer';
import { Clock } from './Clock';
import { CursorClock } from './CursorClock';
import { Screensaver } from './Screensaver';
import { useIdleScreensaver, useScreensaver } from './screensaverState';
import { TRASH_ID, useDesktop } from './desktopStore';
import { DesktopIcons } from './DesktopIcons';
import {
  emptyTrash,
  moveToTrash,
  selectedEgg,
  TRASH,
  useEmptyTrashAlert,
} from './trash';
import { createItem, useDesktopRename } from './myItems';
import { MyItemDialogs } from './MyItemDialogs';
import { MenuBar } from './menubar/MenuBar';
import { NowPlaying } from './NowPlaying';
import { desktop, findNode, menuItems } from '../vfs';
import { isMine, useMyFiles } from '../vfs/myFiles';
import { openNode } from './open';
import { clearSaved, takeFirstVisit } from './persist';
import { currentMode, useDeviceMode } from './device';
import { useApplyDisplay } from './display';
import { useSettings } from './settings';
import { useDesktopPattern } from './visitPattern';
import { systemMenus } from './menus';
import { PET_ICON } from '../assets/pet/icons';
import { SPECIES_LABEL } from '../assets/pet/art';
import { NOTE, playPetSound, userActive } from '../pet/sounds';
import { hatchEgg } from '../pet/desktop';
import { usePet } from '../pet/store';
import styles from './OS.module.css';
import { useWindows } from './windows/store';
import { WindowLayer } from './windows/WindowLayer';

// The pet's code loads once there's a pet (or an egg hatching) on the desktop (D-040).
const DesktopPet = lazy(() => import('../pet/DesktopPet'));

const MARK_MENU_APPS = [...APPS.values()]
  .filter((app) => app.inMarkMenu)
  .map(({ id, name }) => ({ id, name }));

type OpenAlert = 'about' | 'shortcuts' | 'restart' | 'reset' | null;

/** The desktop shell: menu bar, patterned desktop and system alerts. */
export function OS() {
  const [alert, setAlert] = useState<OpenAlert>(null);

  const device = useDeviceMode();
  useIdleScreensaver();
  useApplyDisplay();
  // Phones and tablets open windows zoomed; the desktop cascades them.
  useEffect(() => {
    useWindows.getState().setOpenZoomed(device !== 'desktop');
  }, [device]);

  // First visit: open the desktop and menu items content/fs.yaml marks (Read Me). Phones skip
  // it: their launcher is the front door and a window would cover it.
  useEffect(() => {
    if (currentMode() === 'phone' || !takeFirstVisit()) return;
    for (const node of [...desktop.children, ...menuItems]) {
      if (node.opensOnFirstVisit) openNode(node);
    }
  }, []);

  const windowCount = useWindows((s) => s.windows.length);
  const activeId = useWindows((s) => s.order.at(-1));
  const selectedIcon = useDesktop((s) => s.selectedId);
  const canOpen = device !== 'phone' && !!selectedIcon;
  const canTrash = canOpen && selectedIcon !== TRASH_ID;
  const canRename = canTrash && isMine(selectedIcon);
  const emptyTrashAlert = useEmptyTrashAlert((s) => s.open);
  const askingGoodbye = usePet((s) => s.askingGoodbye);
  const pet = usePet((s) => s.pet);
  const petScene = usePet((s) => s.scene);
  const noteOpen = usePet((s) => s.noteOpen);
  const departed = usePet((s) => s.departed);

  // It ran off: a soft tune with its note (the note is shown below).
  useEffect(() => {
    const leaving = usePet.getState().departed;
    if (noteOpen && leaving && userActive()) {
      playPetSound('ranAway', leaving.species);
    }
  }, [noteOpen]);

  const menus = useMemo(
    () =>
      systemMenus(
        {
          about: () => setAlert('about'),
          shortcuts: () => setAlert('shortcuts'),
          restart: () => setAlert('restart'),
          launch: (appId) => launch(appId),
          openNode,
          newItem: (kind) => {
            const id = createItem(kind);
            // Name it right away, unless a full-screen window is covering it.
            const covered =
              currentMode() !== 'desktop' &&
              useWindows.getState().windows.length > 0;
            if (id && !covered) useDesktopRename.setState({ id });
          },
          open: () => {
            const id = useDesktop.getState().selectedId;
            if (id && selectedEgg(id)) hatchEgg();
            else if (id === TRASH_ID) openNode(TRASH);
            else {
              const node = id ? findNode(id) : undefined;
              if (node) openNode(node);
            }
          },
          rename: () =>
            useDesktopRename.setState({ id: useDesktop.getState().selectedId }),
          closeWindow: () => {
            if (activeId) useWindows.getState().close(activeId);
          },
          nextWindow: () => useWindows.getState().cycle(),
          cleanUp: () => useDesktop.getState().cleanUp(),
          moveToTrash: () => {
            const id = useDesktop.getState().selectedId;
            const node = id ? (selectedEgg(id) ?? findNode(id)) : undefined;
            if (node) moveToTrash(node);
          },
          emptyTrash,
          resetDesktop: () => setAlert('reset'),
          plainVersion: () => {
            window.location.href = `${import.meta.env.BASE_URL}plain/`;
          },
          // After this click finishes, so the click itself doesn't wake it.
          startScreensaver: () =>
            window.setTimeout(() => useScreensaver.getState().start(), 50),
        },
        {
          hasWindow: activeId !== undefined,
          windowCount,
          canOpen,
          canTrash,
          canRename,
          markMenuApps: MARK_MENU_APPS,
          markMenuItems: menuItems,
        },
      ),
    [activeId, windowCount, canOpen, canTrash, canRename],
  );

  // Ctrl+` cycles windows (Shift reverses). ⌘` is taken by macOS for browser windows.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        event.code === 'Backquote'
      ) {
        event.preventDefault();
        useWindows.getState().cycle(event.shiftKey ? -1 : 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // A random pattern each visit, or one chosen in Control Panel for this visit (D-033).
  const pattern = useDesktopPattern((s) => s.pattern);
  const display = useSettings((s) => s.display);
  const desktopStyle = useMemo(() => {
    const image = patternImage(pattern, display);
    // Also as a variable: free-standing windows on phones use it as their backdrop.
    return {
      backgroundImage: image,
      '--desktop-pattern': image,
    } as CSSProperties;
  }, [pattern, display]);

  return (
    <div className={styles.screen} data-device={device}>
      <MenuBar
        menus={menus}
        end={
          <>
            <NowPlaying />
            <Clock />
          </>
        }
      />

      <main className={styles.desktop} style={desktopStyle}>
        <h1 className="visually-hidden">MDOS desktop</h1>
        <DesktopIcons />
        {(pet || petScene) && (
          <Suspense fallback={null}>
            <DesktopPet />
          </Suspense>
        )}
        <WindowLayer />
      </main>
      <Announcer />
      <CursorClock />
      <Screensaver />

      <Alert
        open={alert === 'about'}
        title="MDOS"
        onClose={() => setAlert(null)}
      >
        <p>Version {__APP_VERSION__}</p>
        <p>Mike DeMar's playground, as a desktop computer you can explore.</p>
        <p>
          Inspired by the Macintosh System 7 interface; not affiliated with
          Apple. Type: Pixel Operator by Jayvee Enaguas (CC0).
        </p>
      </Alert>

      <Alert
        open={alert === 'shortcuts'}
        title="Keyboard shortcuts"
        onClose={() => setAlert(null)}
      >
        <ul className={styles.shortcutList}>
          <li>Tab: move to the menu bar, then to the desktop</li>
          <li>← →: move between menus</li>
          <li>↓ or Enter: open a menu</li>
          <li>↑ ↓: choose an item; Enter selects it</li>
          <li>Esc: close a menu or alert</li>
          <li>Ctrl+`: next window (add Shift for the previous one)</li>
          <li>Enter: open the selected icon</li>
          <li>F2: rename a file or folder you made</li>
          <li>Delete: move an icon to the Trash</li>
          <li>Shift+F10: more choices for an icon</li>
          <li>Space: play or pause, in the music player</li>
          <li>Window title focused: arrows move, Shift+arrows resize</li>
        </ul>
      </Alert>

      <Alert
        open={alert === 'reset'}
        title="Reset the desktop?"
        buttons={[
          { value: 'reset', label: 'Reset' },
          { value: 'cancel', label: 'Cancel', isDefault: true },
        ]}
        onClose={(value) => {
          setAlert(null);
          if (value !== 'reset') return;
          useWindows.getState().forgetAll();
          useDesktop.getState().cleanUp();
          useDesktop.getState().restoreAll();
          useMyFiles.getState().unfileAll();
          usePet.getState().putEggAway();
          useSettings.getState().restoreDefaults();
          useDesktopPattern.getState().reset();
          clearSaved();
          announce('Desktop reset');
        }}
      >
        <p>
          All windows close, icons and windows go back to where they started
          (including anything in the Trash), and Control Panel settings return
          to their defaults. Files and folders you made are kept
          {pet ? `, and ${pet.name} stays too` : ''}.
        </p>
      </Alert>

      <Alert
        open={emptyTrashAlert === 'refused'}
        title="Error! Hey, whaddaya think you're doing?"
        icon="stop"
        sound="error"
        buttons={[{ value: 'ok', label: 'Sorry!', isDefault: true }]}
        onClose={() => useEmptyTrashAlert.setState({ open: null })}
      >
        <p>
          That's Mike's stuff! Nothing on this computer gets thrown away for
          good. Drag things out of the Trash, or right-click and choose Put
          Away.
        </p>
      </Alert>

      <Alert
        open={emptyTrashAlert === 'empty'}
        title="The Trash is already empty"
        icon="trash"
        onClose={() => useEmptyTrashAlert.setState({ open: null })}
      >
        <p>There's nothing in it to throw away.</p>
      </Alert>

      <MyItemDialogs />

      {pet && (
        <Alert
          open={askingGoodbye}
          title={`Say goodbye to ${pet.name}?`}
          icon={PET_ICON[pet.species]}
          buttons={[
            { value: 'bye', label: 'Goodbye' },
            { value: 'cancel', label: 'Cancel', isDefault: true },
          ]}
          onClose={(value) => {
            if (value !== 'bye') {
              usePet.setState({ askingGoodbye: false });
              return;
            }
            usePet.getState().goodbye();
          }}
        >
          <p>
            {pet.name} the {SPECIES_LABEL[pet.species]} will wave and float off
            to explore. A new egg will turn up on the desktop later.
          </p>
        </Alert>
      )}

      {departed && (
        <Alert
          open={noteOpen && departed.how === 'ran'}
          title={`${departed.name} went off to explore`}
          icon={PET_ICON[departed.species]}
          onClose={() => usePet.setState({ noteOpen: false })}
        >
          <p>It left you a note: “{NOTE[departed.species]}”</p>
          <p>A new egg is waiting on the desktop.</p>
        </Alert>
      )}

      <Alert
        open={alert === 'restart'}
        title="Restart MDOS?"
        buttons={[
          { value: 'cancel', label: 'Cancel' },
          { value: 'restart', label: 'Restart', isDefault: true },
        ]}
        onClose={(value) => {
          setAlert(null);
          if (value === 'restart') window.location.reload();
        }}
      >
        <p>Any open windows will close.</p>
      </Alert>
    </div>
  );
}
