import { useEffect, useMemo, useState } from 'react';
import { EGG_ICON } from '../assets/pet/icons';
import { announce } from '../os/announce';
import { TRASH_ID, useDesktop } from '../os/desktopStore';
import type { AppNode, VNode } from '../vfs';
import { MINUTE } from './model';
import { playEggSound, playPetSound, userActive } from './sounds';
import { isPetSave, syncPet, usePet } from './store';

// The pet's egg on the desktop (D-040). Like the Trash it's a shell icon, not content. Once
// it hatches, the pet itself walks the desktop (DesktopPet) and the icon goes away.

export const EGG_ID = 'pet-egg';

export const isEggIcon = (id: string | null | undefined) => id === EGG_ID;

/** The egg as a desktop item. */
export const eggNode = (variant = usePet.getState().egg.variant): AppNode => ({
  id: EGG_ID,
  kind: 'app',
  appId: 'pet',
  name: 'Egg',
  icon: EGG_ICON[variant],
});

/** The egg icon to show on the desktop now, if any: none once it's hatched, while it's
 *  in the Trash, or for a little while after a goodbye. */
export function useEggIcon(): AppNode | null {
  const pet = usePet((s) => s.pet);
  const egg = usePet((s) => s.egg);
  const eggAt = usePet((s) => s.eggAt);
  const eggTrashed = usePet((s) => s.eggTrashed);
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
    if (pet || eggTrashed || (eggAt !== null && now < eggAt)) return null;
    return eggNode(egg.variant);
  }, [pet, egg, eggAt, eggTrashed, now]);
}

/** The egg in the Trash, if it's there. */
export function useTrashedEgg(): AppNode | null {
  const eggTrashed = usePet((s) => s.eggTrashed && !s.pet);
  const egg = usePet((s) => s.egg);
  return useMemo(
    () => (eggTrashed ? eggNode(egg.variant) : null),
    [eggTrashed, egg],
  );
}

/** Keep the meters moving while MDOS is open: on load, every minute, and on return to the
 *  tab. Another open tab's changes to the pet show up here as it saves them. */
export function usePetClock() {
  useEffect(() => {
    const tick = () => usePet.getState().tick();
    tick();
    const timer = window.setInterval(tick, MINUTE);
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      syncPet(); // a tab the browser had frozen missed the other tab's saves
      tick();
    };
    const onStorage = (event: StorageEvent) => {
      if (isPetSave(event)) syncPet();
    };
    window.addEventListener('storage', onStorage);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('storage', onStorage);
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
  // Only napping stops it: a full pet eats it anyway, and gets rounder.
  if (refused) {
    usePet.setState({ say: { text: 'Zzz…', key: Date.now() } });
    announce(`${pet.name} is napping.`);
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
