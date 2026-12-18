import { useEffect, useMemo, useState } from 'react';
import { EGG_ICON } from '../assets/pet/icons';
import { announce } from '../os/announce';
import { TRASH_ID, useDesktop } from '../os/desktopStore';
import type { AppNode, VNode } from '../vfs';
import { MINUTE } from './model';
import { playEggSound, playPetSound, userActive } from './sounds';
import { usePet } from './store';

// The pet's egg on the desktop (D-040). Like the Trash it's a shell icon, not content. Once
// it hatches, the pet itself walks the desktop (DesktopPet) and the icon goes away.

export const EGG_ID = 'pet-egg';

export const isEggIcon = (id: string | null | undefined) => id === EGG_ID;

/** The egg icon to show on the desktop now, if any. */
export function useEggIcon(): AppNode | null {
  const pet = usePet((s) => s.pet);
  const egg = usePet((s) => s.egg);
  const eggAt = usePet((s) => s.eggAt);
  const [now, setNow] = useState(() => Date.now());

  // After a goodbye the next egg turns up a little later.
  useEffect(() => {
    if (eggAt === null) return;
    const timer = window.setTimeout(
      () => {
        setNow(Date.now());
        if (!usePet.getState().pet) eggAppears();
      },
      Math.max(0, eggAt - Date.now()) + 50,
    );
    return () => window.clearTimeout(timer);
  }, [eggAt]);

  return useMemo(() => {
    if (pet || (eggAt !== null && now < eggAt)) return null;
    return {
      id: EGG_ID,
      kind: 'app',
      appId: 'pet',
      name: 'Egg',
      icon: EGG_ICON[egg.variant],
    };
  }, [pet, egg, eggAt, now]);
}

/** Keep the meters moving while MDOS is open: on load, every minute, and on return to the
 *  tab. */
export function usePetClock() {
  useEffect(() => {
    const tick = () => usePet.getState().tick();
    tick();
    const timer = window.setInterval(tick, MINUTE);
    const onVisible = () => {
      if (document.visibilityState === 'visible') tick();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);
}

/** Open the egg: it hatches where it sits, and the pet steps out onto the desktop. */
export function hatchEgg() {
  if (usePet.getState().pet) return;
  const icon = document.querySelector(`[role="option"][data-id="${EGG_ID}"]`);
  const desktop = icon?.closest('main');
  const r = icon?.getBoundingClientRect();
  const d = desktop?.getBoundingClientRect();
  usePet.getState().hatchEgg({
    x: r && d ? r.left + r.width / 2 - d.left : 0,
    // The bottom of the egg picture (the label sits below it).
    y: r && d ? r.top + 44 - d.top : 0,
    // Opened from the keyboard: the keyboard moves to the pet. A double-click doesn't
    // (the pet would hold still for focus and never wander off).
    focus:
      !!icon &&
      icon === document.activeElement &&
      icon.matches(':focus-visible'),
  });
}

/** Whether a point (viewport coordinates) is on the pet. */
export function isOverPet(x: number, y: number): boolean {
  const r = document
    .querySelector('[data-desktop-pet]')
    ?.getBoundingClientRect();
  return !!r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
}

/** Can the pet eat this desktop icon? Not the Trash, and not its own egg. */
export const isEdible = (node: VNode) =>
  node.id !== TRASH_ID && !isEggIcon(node.id) && !!usePet.getState().pet;

/** Feed a desktop icon to the pet: it munches it and the icon goes in the Trash (Put Away
 *  brings it back). Returns whether it ate it. */
export function feedToPet(node: VNode): boolean {
  const state = usePet.getState();
  const pet = state.pet;
  if (!pet || !isEdible(node)) return false;
  const refused = state.act('feed', 'Crunch!');
  if (refused) {
    usePet.setState({
      say: {
        text: refused === 'napping' ? 'Zzz…' : 'So full!',
        key: Date.now(),
      },
    });
    announce(
      refused === 'napping'
        ? `${pet.name} is napping.`
        : `${pet.name} is too full to eat ${node.name}.`,
    );
    return false;
  }
  useDesktop.getState().trash(node.id);
  playPetSound('feed', pet.species);
  announce(
    `${pet.name} ate ${node.name}. It's in the Trash: Put Away brings it back.`,
  );
  return true;
}

/** The next egg turns up while you're here (after a goodbye): a soft pop, and it's said. */
function eggAppears() {
  if (userActive()) playEggSound();
  announce('A new egg appeared on the desktop.');
}
