import { useEffect, useRef, useState } from 'react';
import { currentMode } from '../../os/device';
import { saveFailed } from '../../os/persist';
import { FILES_KEY, MAX_TEXT, useMyFiles } from '../../vfs/myFiles';
import type { AppProps } from '../types';
import type { EditorPayload } from './index';
import styles from './EditorApp.module.css';

/** A plain page to type on. Every keystroke is saved in this browser. */
export default function EditorApp({
  payload,
  isActive,
  setTitle,
}: AppProps<EditorPayload>) {
  const file = useMyFiles((s) =>
    s.items.find((item) => item.id === payload?.fileId),
  );
  const [failed, setFailed] = useState(() => saveFailed(FILES_KEY));
  const textRef = useRef<HTMLTextAreaElement>(null);
  const name = file?.name;

  useEffect(() => {
    if (name) setTitle(name);
  }, [name, setTitle]);

  // Opening a file puts you on the page, ready to type. Not on phones, where the on-screen
  // keyboard would cover half of what you came to read.
  const startActive = useRef(isActive);
  useEffect(() => {
    const el = textRef.current;
    if (!el || !startActive.current || currentMode() === 'phone') return;
    el.focus({ preventScroll: true });
    el.setSelectionRange(0, 0);
  }, []);

  if (!file) {
    return (
      <p className={styles.gone} role="alert">
        This file no longer exists.
      </p>
    );
  }

  const full = file.text.length >= MAX_TEXT;

  return (
    <div className={styles.editor}>
      <p className={styles.status} role="status">
        {failed
          ? "Not saved: this browser won't let MDOS keep files."
          : full
            ? 'This file is full.'
            : 'Saved in this browser only'}
      </p>
      {/* The hidden copy of the text sizes the page, so the window's own scroll bars work. */}
      <div className={styles.page} data-text={`${file.text}\n`}>
        <textarea
          ref={textRef}
          className={styles.text}
          aria-label={`Text of ${file.name}`}
          placeholder="Type something…"
          maxLength={MAX_TEXT}
          rows={1}
          value={file.text}
          onChange={(event) => {
            useMyFiles.getState().setText(file.id, event.target.value);
            setFailed(saveFailed(FILES_KEY));
          }}
        />
      </div>
    </div>
  );
}
