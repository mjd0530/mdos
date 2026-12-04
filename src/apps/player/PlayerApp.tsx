import type { KeyboardEvent } from 'react';
import { useEffect, useRef } from 'react';
import { albums } from 'virtual:music';
import { useWindowFrame } from '../../os/windows/frame';
import { useWindows } from '../../os/windows/store';
import { Button } from '../../ui/Button';
import type { AppProps } from '../types';
import { PLAYER_SIZE } from './index';
import styles from './PlayerApp.module.css';
import { usePlayer } from './playerStore';
import { Pocket } from './skins/Pocket';

const isTyping = (target: EventTarget) => {
  const el = target as HTMLElement;
  return (
    el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable
  );
};

/** The music player (D-034): a handheld with a menu screen and a scroll wheel. */
export default function PlayerApp({ instanceId, isActive }: AppProps) {
  const frame = useWindowFrame();
  // Space starts the first album when nothing is loaded.
  const shown = albums[0];

  // The device is exactly its window's size. The window remembers its last rect, which
  // may be an older size (or the retired Deck look's), so set it on open.
  useEffect(() => {
    const { w, h } = PLAYER_SIZE;
    const win = useWindows.getState().windows.find((x) => x.id === instanceId);
    if (win && (win.rect.w !== w || win.rect.h !== h)) {
      useWindows.getState().resize(instanceId, w, h);
    }
  }, [instanceId]);

  // Opening or activating the window focuses the window itself, which is outside this
  // element and so never sees the player's keys. Step inside, so Space works at once.
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = rootRef.current;
    const win = root?.closest('[role="dialog"]');
    if (isActive && root && win && document.activeElement === win) {
      root.focus({ preventScroll: true });
    }
  }, [isActive]);

  // Keys that work anywhere in the player (sliders and buttons keep their own).
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    const player = usePlayer.getState();
    const onButton = (e.target as HTMLElement).tagName === 'BUTTON';
    if (e.key === ' ' && !onButton && !isTyping(e.target)) {
      e.preventDefault();
      if (player.album) player.toggle();
      else if (shown) player.playAlbum(shown, 0);
    } else if (
      (e.key === 'ArrowLeft' || e.key === 'ArrowRight') &&
      !isTyping(e.target)
    ) {
      if ((e.target as HTMLElement).getAttribute('role') === 'tab') return;
      e.preventDefault();
      const forward = e.key === 'ArrowRight';
      if (e.shiftKey) player.seek(player.time + (forward ? 5 : -5));
      else if (forward) player.next();
      else player.prev();
    } else if (
      (e.key === 'ArrowUp' || e.key === 'ArrowDown') &&
      !isTyping(e.target)
    ) {
      e.preventDefault();
      player.setVolume(player.volume + (e.key === 'ArrowUp' ? 0.05 : -0.05));
    }
  };

  return (
    <div
      ref={rootRef}
      className={styles.player}
      tabIndex={-1}
      onKeyDown={onKeyDown}
    >
      {albums.length === 0 ? (
        <div className={styles.empty} {...frame?.grip}>
          <p>No music yet.</p>
          {frame && <Button onClick={frame.close}>Close</Button>}
        </div>
      ) : (
        <Pocket albums={albums} />
      )}
    </div>
  );
}
