import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MAX_NAME } from '../vfs/myFiles';
import styles from './IconView.module.css';

interface RenameFieldProps {
  name: string;
  /** The icon's label, which the field sits on top of. */
  label: () => HTMLElement | null | undefined;
  /** The typed name, or null for Esc. `byKey` is false when focus just went elsewhere. */
  onDone: (name: string | null, byKey: boolean) => void;
}

const WIDTH = 132;

/**
 * Type a new name right on the icon: Return or clicking away keeps it, Esc doesn't. Drawn over
 * the page rather than inside the icon, because a listbox option can't contain a text field.
 */
export function RenameField({ name, label, onDone }: RenameFieldProps) {
  const ref = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(name);
  const [at, setAt] = useState<{ left: number; top: number } | null>(null);
  const done = useRef(false);

  useLayoutEffect(() => {
    const place = () => {
      const r = label()?.getBoundingClientRect();
      if (!r) return;
      setAt({
        left: Math.max(
          4,
          Math.min(
            r.left + r.width / 2 - WIDTH / 2,
            window.innerWidth - WIDTH - 4,
          ),
        ),
        top: r.top - 3,
      });
    };
    label()?.scrollIntoView({ block: 'nearest' });
    place();
    window.addEventListener('resize', place);
    // Capture: the scrolling happens inside a window or the launcher.
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
    // The label is looked up fresh each time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // After the menu that asked for this has closed and handed focus back.
  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);

  const finish = (next: string | null, byKey: boolean) => {
    if (done.current) return;
    done.current = true;
    onDone(next, byKey);
  };

  return createPortal(
    <input
      ref={ref}
      className={styles.rename}
      style={{ width: WIDTH, ...at }}
      aria-label={`New name for ${name}`}
      value={value}
      maxLength={MAX_NAME}
      autoComplete="off"
      autoCapitalize="off"
      spellCheck={false}
      enterKeyHint="done"
      onChange={(event) => setValue(event.target.value)}
      onBlur={() => {
        // Switching to another browser tab also blurs: keep editing then.
        if (document.hasFocus()) finish(value, false);
      }}
      onKeyDown={(event) => {
        event.stopPropagation();
        // Return also confirms a word in Japanese or Chinese input; that isn't "done".
        if (event.nativeEvent.isComposing) return;
        if (event.key === 'Enter') finish(value, true);
        else if (event.key === 'Escape') finish(null, true);
        else return;
        event.preventDefault();
      }}
    />,
    document.body,
  );
}
