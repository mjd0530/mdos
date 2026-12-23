import type { VNode } from '../vfs';
import type { MenuDef, MenuEntry } from './menubar/types';

export interface SystemActions {
  about: () => void;
  shortcuts: () => void;
  restart: () => void;
  launch: (appId: string) => void;
  openNode: (node: VNode) => void;
  newItem: (kind: 'folder' | 'text') => void;
  /** Open the selected desktop icon. */
  open: () => void;
  rename: () => void;
  closeWindow: () => void;
  nextWindow: () => void;
  cleanUp: () => void;
  moveToTrash: () => void;
  emptyTrash: () => void;
  resetDesktop: () => void;
  startScreensaver: () => void;
  plainVersion: () => void;
}

export interface SystemState {
  /** Is there an active window for Close / Next to act on? */
  hasWindow: boolean;
  windowCount: number;
  /** Is a desktop icon selected for File → Open? */
  canOpen: boolean;
  /** Is a desktop icon (not the Trash) selected for File → Move to Trash? */
  canTrash: boolean;
  /** Is it one the visitor made, so File → Rename works on it? */
  canRename: boolean;
  /** Apps listed in the M menu, like System 7's Apple menu items. */
  markMenuApps: { id: string; name: string }[];
  /** Docs and links from content/fs.yaml `menu:`, listed under About MDOS. */
  markMenuItems: VNode[];
}

/**
 * The system menus. An item is greyed out only while there's nothing for it to act on;
 * Edit and View are left out until something in them works (D-045).
 */
export function systemMenus(
  actions: SystemActions,
  state: SystemState,
): MenuDef[] {
  return [
    {
      id: 'mark',
      label: 'MDOS',
      icon: 'mark',
      items: [
        {
          kind: 'command',
          id: 'about',
          label: 'About MDOS…',
          onSelect: actions.about,
        },
        ...state.markMenuItems.map((node): MenuEntry => ({
          kind: 'command',
          id: `item-${node.id}`,
          label: node.name,
          onSelect: () => actions.openNode(node),
        })),
        { kind: 'separator', id: 'sep1' },
        ...state.markMenuApps.map((app): MenuEntry => ({
          kind: 'command',
          id: `app-${app.id}`,
          label: app.name,
          onSelect: () => actions.launch(app.id),
        })),
      ],
    },
    {
      id: 'file',
      label: 'File',
      items: [
        {
          kind: 'command',
          id: 'new-folder',
          label: 'New Folder',
          onSelect: () => actions.newItem('folder'),
        },
        {
          kind: 'command',
          id: 'new-text',
          label: 'New Text File',
          onSelect: () => actions.newItem('text'),
        },
        { kind: 'separator', id: 'sep0' },
        {
          kind: 'command',
          id: 'open',
          label: 'Open',
          keyHint: { label: 'Enter', aria: 'Enter' },
          disabled: !state.canOpen,
          onSelect: actions.open,
        },
        { kind: 'separator', id: 'sep1' },
        {
          // No ⌘W: browsers close the tab before a page can see it.
          kind: 'command',
          id: 'close',
          label: 'Close Window',
          disabled: !state.hasWindow,
          onSelect: actions.closeWindow,
        },
        {
          kind: 'command',
          id: 'next-window',
          label: 'Next Window',
          keyHint: { label: 'Ctrl+`', aria: 'Control+`' },
          disabled: state.windowCount < 2,
          onSelect: actions.nextWindow,
        },
        { kind: 'separator', id: 'sep2' },
        {
          kind: 'command',
          id: 'rename',
          label: 'Rename',
          keyHint: { label: 'F2', aria: 'F2' },
          disabled: !state.canRename,
          onSelect: actions.rename,
        },
        {
          kind: 'command',
          id: 'move-to-trash',
          label: 'Move to Trash',
          disabled: !state.canTrash,
          onSelect: actions.moveToTrash,
        },
      ],
    },
    {
      id: 'special',
      label: 'Special',
      items: [
        {
          kind: 'command',
          id: 'clean-up',
          label: 'Clean Up Desktop',
          onSelect: actions.cleanUp,
        },
        {
          kind: 'command',
          id: 'empty-trash',
          label: 'Empty Trash…',
          onSelect: actions.emptyTrash,
        },
        {
          kind: 'command',
          id: 'screensaver',
          label: 'Start Screensaver',
          onSelect: actions.startScreensaver,
        },
        { kind: 'separator', id: 'sep1' },
        {
          kind: 'command',
          id: 'reset',
          label: 'Reset Desktop…',
          onSelect: actions.resetDesktop,
        },
        {
          kind: 'command',
          id: 'restart',
          label: 'Restart…',
          onSelect: actions.restart,
        },
      ],
    },
    {
      id: 'help',
      label: 'Help',
      items: [
        {
          kind: 'command',
          id: 'shortcuts',
          label: 'Keyboard Shortcuts…',
          onSelect: actions.shortcuts,
        },
        {
          kind: 'command',
          id: 'plain',
          label: 'Plain Version',
          onSelect: actions.plainVersion,
        },
        {
          kind: 'command',
          id: 'about-help',
          label: 'About MDOS…',
          onSelect: actions.about,
        },
      ],
    },
  ];
}
