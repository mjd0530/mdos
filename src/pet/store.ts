import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { SPECIES, type EggVariant, type Species } from '../assets/pet/art';
import { announce } from '../os/announce';
import { keepOnReset, storage } from '../os/persist';
import {
  act,
  advance,
  cleanName,
  cleanUp,
  hatch,
  keepGrown,
  MINUTE,
  rollEgg,
  sanitizePet,
  type Action,
  type Egg,
  type Pet,
  type Refusal,
} from './model';

// The desktop pet (D-040), kept by the shell: the egg is a desktop icon, and once hatched
// the pet lives on the desktop itself (DesktopPet), with its poops, snacks and balls.
// Saved as mikeos:pet; Reset Desktop leaves it.

const KEY = 'mikeos:pet';
keepOnReset(KEY);

/** After a goodbye, the next egg turns up this much later (or on the next visit). */
export const NEXT_EGG_DELAY = 2 * MINUTE;

export interface Departed {
  name: string;
  species: Species;
  how: 'ran' | 'bye';
}

/** A moment the desktop plays out: the egg hatching, or the pet waving goodbye. */
export type Scene =
  | {
      kind: 'hatch';
      variant: EggVariant;
      species: Species;
      /** Where the egg sat on the desktop (the middle of its bottom edge). */
      x: number;
      y: number;
      /** The egg had keyboard focus: give it to the pet. */
      focus: boolean;
    }
  | { kind: 'farewell'; departed: Departed };

/** Somewhere on the desktop, as fractions of the pet's ground (0–1), so it survives a
 *  resize. */
export interface Spot {
  x: number;
  y: number;
}

/** A poop waiting to be dragged to the Trash. */
export interface Poop extends Spot {
  id: number;
}

/** A snack or a ball that turned up on the desktop. Not saved: new ones turn up. */
export interface Treat extends Spot {
  id: number;
  kind: 'snack' | 'ball';
}

/** A little form over the pet's head: only Rename for now. */
export type Panel = null | 'rename';

interface PetState {
  pet: Pet | null;
  /** The egg on the desktop. Rolled afresh each visit (not saved) until it hatches. */
  egg: Egg;
  /** No egg on the desktop until this time (just after a goodbye, or emptying it out of
   *  the Trash). */
  eggAt: number | null;
  /** The egg is in the Trash: Put Away brings it back, Empty Trash throws it out. */
  eggTrashed: boolean;
  /** The pet window's own Sound checkbox. */
  sound: boolean;
  /** It wanders the desktop. Off: it stays where it's put (WCAG 2.2.2). */
  roams: boolean;
  /** The last pet to leave, for the note in its window. Cleared by the next hatch. */
  departed: Departed | null;
  /** "Say goodbye to …?" is showing (the shell draws it). */
  askingGoodbye: boolean;
  /** The note from a pet that just ran off is showing (the shell draws it). */
  noteOpen: boolean;
  scene: Scene | null;
  panel: Panel;
  /** The last action, so the pet on the desktop can act it out. */
  effect: { action: Action; key: number; caption?: string } | null;
  /** Something it says over its head without acting (refusing a desktop icon). */
  say: { text: string; key: number } | null;
  /** Where its poops are: one for each of `pet.poops`. */
  litter: Poop[];
  treats: Treat[];
  /** Where the pet is now, so a new poop lands beside it. */
  where: Spot | null;

  trashEgg: () => void;
  putEggAway: () => void;
  /** Empty Trash with the egg in it: it's gone, and a new one turns up a little later. */
  throwAwayEgg: () => void;
  /** Hatch the egg; `x` is where it was, so the hatching plays there. */
  hatchEgg: (from?: { x: number; y: number; focus: boolean }) => Pet;
  /** Bring the meters up to date. Runs the pet off if Health reached 0. */
  tick: (now?: number) => void;
  /** `caption` replaces what it usually says for the action. */
  act: (action: Action, caption?: string) => Refusal | undefined;
  rename: (name: string) => void;
  goodbye: () => void;
  setSound: (sound: boolean) => void;
  setRoams: (roams: boolean) => void;
  /** Throw one poop (or all of them) in the Trash. */
  clean: (id?: number) => void;
  moveItem: (id: number, spot: Spot) => void;
  addTreat: (kind: Treat['kind'], spot: Spot) => void;
  removeTreat: (id: number) => void;
}

/** Reading what another tab saved, not starting a visit. */
let syncing = false;

let nextId = 1;
const unit = (n: number) => Math.min(1, Math.max(0, n));

/** One spot in the litter for each poop: new ones land beside the pet. */
function settle(litter: Poop[], poops: number, where: Spot | null): Poop[] {
  if (litter.length === poops) return litter;
  if (litter.length > poops) return litter.slice(0, poops);
  const next = [...litter];
  while (next.length < poops) {
    const near = where ?? { x: Math.random(), y: Math.random() };
    next.push({
      id: nextId++,
      x: unit(near.x + (Math.random() - 0.5) * 0.12),
      y: unit(near.y + (Math.random() - 0.5) * 0.12),
    });
  }
  return next;
}

export const usePet = create<PetState>()(
  persist(
    (set, get) => ({
      pet: null,
      egg: rollEgg(),
      eggAt: null,
      eggTrashed: false,
      sound: true,
      roams: true,
      departed: null,
      askingGoodbye: false,
      noteOpen: false,
      scene: null,
      panel: null,
      effect: null,
      say: null,
      litter: [],
      treats: [],
      where: null,

      trashEgg: () => {
        if (!get().pet) set({ eggTrashed: true });
      },
      putEggAway: () => set({ eggTrashed: false }),
      throwAwayEgg: () => {
        if (!get().eggTrashed) return;
        set({
          eggTrashed: false,
          egg: rollEgg(),
          eggAt: Date.now() + NEXT_EGG_DELAY,
        });
      },

      hatchEgg: (from) => {
        const { egg } = get();
        const pet = hatch(egg, Date.now());
        set({
          pet,
          litter: [],
          treats: [],
          departed: null,
          eggAt: null,
          eggTrashed: false,
          noteOpen: false,
          scene:
            from === undefined
              ? null
              : {
                  kind: 'hatch',
                  variant: egg.variant,
                  species: pet.species,
                  ...from,
                },
        });
        announce(`The egg hatched! Meet ${pet.name}.`);
        return pet;
      },

      tick: (now = Date.now()) => {
        const { pet } = get();
        if (!pet) return;
        const next = advance(pet, now);
        if (!next.ranAway) {
          const { litter, where } = get();
          set({
            pet: next.pet,
            litter: settle(litter, next.pet.poops, where),
          });
          return;
        }
        set({
          pet: null,
          litter: [],
          treats: [],
          egg: rollEgg(),
          eggAt: null,
          departed: { name: pet.name, species: pet.species, how: 'ran' },
          noteOpen: true,
          panel: null,
          askingGoodbye: false,
        });
        announce(
          `${pet.name} went off to explore. A new egg is on the desktop.`,
        );
      },

      act: (action, caption) => {
        get().tick();
        const { pet } = get();
        if (!pet) return undefined;
        const result = act(pet, action);
        if (!result.refused) {
          set({
            pet: result.pet,
            effect: { action, key: Date.now(), caption },
          });
        }
        return result.refused;
      },

      rename: (name) => {
        const { pet } = get();
        const clean = cleanName(name);
        if (!pet || !clean) return;
        set({ pet: { ...pet, name: clean } });
      },

      goodbye: () => {
        const { pet } = get();
        if (!pet) return;
        const departed: Departed = {
          name: pet.name,
          species: pet.species,
          how: 'bye',
        };
        set({
          pet: null,
          litter: [],
          treats: [],
          egg: rollEgg(),
          eggAt: Date.now() + NEXT_EGG_DELAY,
          departed,
          askingGoodbye: false,
          panel: null,
          scene: { kind: 'farewell', departed },
        });
      },

      setSound: (sound) => set({ sound }),

      setRoams: (roams) => set({ roams }),

      clean: (id) => {
        const { pet, litter } = get();
        if (!pet || pet.poops === 0) return;
        const gone =
          id === undefined ? litter : litter.filter((p) => p.id === id);
        if (gone.length === 0) return;
        set({
          pet: cleanUp(pet, gone.length),
          litter: litter.filter((p) => !gone.includes(p)),
        });
      },

      moveItem: (id, spot) => {
        const place = <T extends { id: number }>(items: T[]) =>
          items.map((item) =>
            item.id === id
              ? { ...item, x: unit(spot.x), y: unit(spot.y) }
              : item,
          );
        set((state) => ({
          litter: place(state.litter),
          treats: place(state.treats),
        }));
      },

      addTreat: (kind, spot) =>
        set((state) => ({
          treats: [
            ...state.treats,
            { id: nextId++, kind, x: unit(spot.x), y: unit(spot.y) },
          ],
        })),

      removeTreat: (id) =>
        set((state) => ({ treats: state.treats.filter((t) => t.id !== id) })),
    }),
    {
      name: KEY,
      version: 2,
      storage,
      // Version 1: grown up after three days, not six.
      migrate: (saved, version) => {
        const s = (saved ?? {}) as Record<string, unknown>;
        return version < 2 ? { ...s, pet: keepGrown(s.pet) } : s;
      },
      partialize: (state) => ({
        pet: state.pet,
        eggAt: state.eggAt,
        eggTrashed: state.eggTrashed,
        sound: state.sound,
        roams: state.roams,
        departed: state.departed,
        litter: state.litter.map(({ x, y }) => ({ x, y })),
      }),
      merge: (saved, current) => {
        const s = (saved ?? {}) as Record<string, unknown>;
        const departed = s.departed as Departed | null | undefined;
        const pet = sanitizePet(s.pet);
        const kept = Array.isArray(s.litter) ? (s.litter as unknown[]) : [];
        // The same poop after a sync keeps its id, and with it focus and any drag. Matched by
        // where it is: another tab may have cleaned up an earlier one.
        const known = [...current.litter];
        const idAt = (x: number, y: number) => {
          const i = known.findIndex((p) => p.x === x && p.y === y);
          return i < 0 ? nextId++ : known.splice(i, 1)[0]!.id;
        };
        const spots = kept.flatMap((spot) => {
          const { x, y } = (spot ?? {}) as Record<string, unknown>;
          return typeof x === 'number' &&
            typeof y === 'number' &&
            Number.isFinite(x) &&
            Number.isFinite(y)
            ? [{ id: idAt(unit(x), unit(y)), x: unit(x), y: unit(y) }]
            : [];
        });
        return {
          ...current,
          pet,
          litter: settle(spots, pet?.poops ?? 0, null),
          treats: pet ? current.treats : [],
          // A new visit always has an egg waiting if there's no pet. Another tab's goodbye
          // isn't a new visit: the egg turns up when it does there.
          eggAt:
            syncing && !pet && typeof s.eggAt === 'number' ? s.eggAt : null,
          // Still in the Trash until it's put away or emptied (only while there's no pet).
          eggTrashed: !pet && s.eggTrashed === true,
          sound: typeof s.sound === 'boolean' ? s.sound : true,
          roams: typeof s.roams === 'boolean' ? s.roams : true,
          departed:
            departed &&
            typeof departed.name === 'string' &&
            SPECIES.includes(departed.species) &&
            (departed.how === 'ran' || departed.how === 'bye')
              ? {
                  name: cleanName(departed.name),
                  species: departed.species,
                  how: departed.how,
                }
              : null,
        };
      },
    },
  ),
);

/** Take up what another tab saved, so two open tabs share one pet instead of each saving
 *  over the other. Nothing saved (or storage is blocked): this tab's pet stands. */
export function syncPet() {
  if (!storage?.getItem(KEY)) return;
  syncing = true;
  try {
    void usePet.persist.rehydrate();
  } finally {
    syncing = false;
  }
}

/** Is this `storage` event another tab saving the pet? */
export const isPetSave = (event: StorageEvent) =>
  event.key === KEY && event.newValue !== null;

/** Ask "Say goodbye to …?" (from the Trash or the pet's menu). */
export function askGoodbye() {
  if (usePet.getState().pet) usePet.setState({ askingGoodbye: true });
}

/** Open or close the little form over the pet's head. */
export function setPanel(panel: Panel) {
  if (panel && !usePet.getState().pet) return;
  usePet.setState({ panel });
}
