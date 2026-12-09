import type { CSSProperties } from 'react';
import { useEffect, useMemo, useState } from 'react';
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
import { emptyTrash, moveToTrash, useEmptyTrashAlert } from './trash';
import { MenuBar } from './menubar/MenuBar';
import { NowPlaying } from './NowPlaying';
import { desktop, findNode, menuItems } from '../vfs';
import { openNode } from './open';
import { clearSaved, takeFirstVisit } from './persist';
import { currentMode, useDeviceMode } from './device';
import { useApplyDisplay } from './display';
import { useSettings } from './settings';
import { useDesktopPattern } from './visitPattern';
import { systemMenus } from './menus';
import styles from './OS.module.css';
import { useWindows } from './windows/store';
import { WindowLayer } from './windows/WindowLayer';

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
  const canTrash =
    device !== 'phone' && !!selectedIcon && selectedIcon !== TRASH_ID;
  const emptyTrashOpen = useEmptyTrashAlert((s) => s.open);

  const menus = useMemo(
    () =>
      systemMenus(
        {
          about: () => setAlert('about'),
          shortcuts: () => setAlert('shortcuts'),
          restart: () => setAlert('restart'),
          launch: (appId) => launch(appId),
          openNode,
          closeWindow: () => {
            if (activeId) useWindows.getState().close(activeId);
          },
          nextWindow: () => useWindows.getState().cycle(),
          cleanUp: () => useDesktop.getState().cleanUp(),
          moveToTrash: () => {
            const id = useDesktop.getState().selectedId;
            const node = id ? findNode(id) : undefined;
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
          canTrash,
          markMenuApps: MARK_MENU_APPS,
          markMenuItems: menuItems,
        },
      ),
    [activeId, windowCount, canTrash],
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
          <li>Window title focused: arrows move, Shift+arrows resize</li>
        </ul>
      </Alert>

      <Alert
        open={alert === 'reset'}
        title="Reset the desktop?"
        buttons={[
          { value: 'cancel', label: 'Cancel' },
          { value: 'reset', label: 'Reset', isDefault: true },
        ]}
        onClose={(value) => {
          setAlert(null);
          if (value !== 'reset') return;
          useWindows.getState().forgetAll();
          useDesktop.getState().cleanUp();
          useDesktop.getState().restoreAll();
          useSettings.getState().restoreDefaults();
          useDesktopPattern.getState().reset();
          clearSaved();
          announce('Desktop reset');
        }}
      >
        <p>
          All windows close, icons and windows go back to where they started
          (including anything in the Trash), and Control Panel settings return
          to their defaults.
        </p>
      </Alert>

      <Alert
        open={emptyTrashOpen}
        title="Error! Hey, whaddaya think you're doing?"
        icon="stop"
        sound="error"
        buttons={[{ value: 'ok', label: 'Sorry!', isDefault: true }]}
        onClose={() => useEmptyTrashAlert.setState({ open: false })}
      >
        <p>
          That's Mike's stuff! Nothing on this computer gets thrown away for
          good. Drag things out of the Trash, or right-click and choose Put
          Away.
        </p>
      </Alert>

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
