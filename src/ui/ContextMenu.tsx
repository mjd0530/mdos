import type { KeyboardEvent, ReactNode } from 'react';
import {
  Fragment,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import chrome from './chrome.module.css';
import styles from './ContextMenu.module.css';

export interface ContextMenuItem {
  id: string;
  label: string;
  disabled?: boolean;
  /** Draw a line above this item. */
  startsGroup?: boolean;
  /** A small picture before the label (decorative: the label names the item). */
  icon?: ReactNode;
  onSelect: () => void;
}

interface ContextMenuProps {
  /** Viewport coordinates of the pointer (or the focused item). */
  x: number;
  y: number;
  label: string;
  items: ContextMenuItem[];
  /** Something to look at above the items (decorative: not read out or focusable). */
  header?: ReactNode;
  /** Put the header beside the items instead of above them, so a long menu stays short.
   *  Narrow screens stack them again. */
  headerBeside?: boolean;
  onClose: () => void;
}

/** A small pop-up menu: arrows move, Enter chooses, Esc or clicking elsewhere closes.
 *  Focus goes into the menu and back to where it was when it closes. */
export function ContextMenu({
  x,
  y,
  label,
  items,
  header,
  headerBeside = false,
  onClose,
}: ContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);
  const enabled = items.flatMap((item, i) => (item.disabled ? [] : [i]));
  const [active, setActive] = useState<number | undefined>(enabled[0]);
  const [position, setPosition] = useState({ left: x, top: y });
  /** When some items have a picture, every label lines up after the same gap. */
  const withIcons = items.some((item) => item.icon);

  // Keep the menu on screen.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const { width, height } = el.getBoundingClientRect();
    setPosition({
      left: Math.max(0, Math.min(x, window.innerWidth - width - 2)),
      top: Math.max(0, Math.min(y, window.innerHeight - height - 2)),
    });
  }, [x, y]);

  // Once per opening, whatever `onClose` is: running this again on a re-render would hand
  // focus back to the opener while the menu is still open.
  const close = useEffectEvent(onClose);
  useEffect(() => {
    const opener = document.activeElement;
    const onPointerDown = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) close();
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);

  useEffect(() => {
    if (active !== undefined) itemRefs.current[active]?.focus();
  }, [active]);

  const choose = (index: number) => {
    const item = items[index];
    if (!item || item.disabled) return;
    onClose();
    item.onSelect();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const position = active === undefined ? -1 : enabled.indexOf(active);
    switch (event.key) {
      case 'ArrowDown':
        setActive(enabled[(position + 1) % enabled.length]);
        break;
      case 'ArrowUp':
        setActive(enabled[(position - 1 + enabled.length) % enabled.length]);
        break;
      case 'Enter':
      case ' ':
        if (active !== undefined) choose(active);
        break;
      case 'Escape':
      case 'Tab':
        onClose();
        break;
      default:
        return;
    }
    event.preventDefault();
  };

  return (
    <div
      ref={ref}
      role="menu"
      aria-label={label}
      className={`${chrome.menu} ${styles.menu}`}
      data-beside={(header && headerBeside) || undefined}
      style={position}
      onKeyDown={onKeyDown}
      onContextMenu={(event) => event.preventDefault()}
    >
      {header && (
        <div className={styles.header} role="presentation" aria-hidden="true">
          {header}
        </div>
      )}
      <div className={styles.items} role="none">
        {items.map((item, index) => (
          <Fragment key={item.id}>
            {item.startsGroup && (
              <div role="separator" className={chrome.separator} />
            )}
            <div
              ref={(el) => {
                itemRefs.current[index] = el;
              }}
              role="menuitem"
              tabIndex={-1}
              aria-disabled={item.disabled || undefined}
              data-highlighted={active === index || undefined}
              className={chrome.menuItem}
              onPointerEnter={() => {
                if (!item.disabled) setActive(index);
              }}
              onClick={() => choose(index)}
            >
              {withIcons ? (
                <span className={styles.withIcon}>
                  <span className={styles.icon} aria-hidden="true">
                    {item.icon}
                  </span>
                  {item.label}
                </span>
              ) : (
                item.label
              )}
            </div>
          </Fragment>
        ))}
      </div>
    </div>
  );
}
