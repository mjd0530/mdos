import {
  EGG_VARIANTS,
  SPECIES,
  type EggVariant,
  type Mood,
  type Species,
} from '../assets/pet/art';

// The desktop pet's rules (D-040). Pure functions: time comes in as `now`, randomness as
// `random`, so tests can drive weeks of neglect in a line.

export const METERS = [
  'hunger',
  'happiness',
  'energy',
  'hygiene',
  'health',
] as const;
export type MeterName = (typeof METERS)[number];

export interface Pet {
  species: Species;
  name: string;
  /** The egg it hatched from, for the hatch animation and its icon's colour. */
  egg: EggVariant;
  born: number;
  /** When the meters were last brought up to date. */
  updated: number;
  /** 0-100. Hunger counts up as it's fed: 100 is full, 0 is starving. */
  hunger: number;
  happiness: number;
  energy: number;
  health: number;
  /** Goes down while there are poops on the desktop; freshens up once they're gone. */
  hygiene: number;
  /** Poops on the desktop, waiting to be dragged to the Trash (at most MAX_POOPS). */
  poops: number;
  /** Hours until the next poop. */
  digest: number;
  /** Napping on its own because Energy ran out; wakes when it's full again. */
  napping: boolean;
  /** Hours spent well fed: it grows up as these add up (see GROW_AT). */
  growth: number;
  /** 0-100, from being fed when it was already full. FAT or more and it looks it. */
  weight: number;
}

/** It hatches a baby, is a kid after a day well fed and grown up after six. A pet that
 *  goes hungry doesn't grow until it's fed again. */
export const STAGES = ['baby', 'kid', 'grown'] as const;
export type Stage = (typeof STAGES)[number];
export const GROW_AT: Record<Exclude<Stage, 'baby'>, number> = {
  kid: 24,
  grown: 144,
};
/** Pets saved before D-042 were grown up at this many hours. */
const OLD_GROWN = 72;
export const STAGE_LABEL: Record<Stage, string> = {
  baby: 'Baby',
  kid: 'Kid',
  grown: 'Grown-up',
};
/** Weight for each meal when it's already full (Hunger FULL or more). */
export const OVERFEED = 20;
/** Fed this much more than it needs, it gets visibly round. */
export const FAT = 40;
/** Hunger at or above which it's full: another meal is too much. */
export const FULL = 90;

const HOUR = 60 * 60 * 1000;
export const MINUTE = 60 * 1000;

/** Points per hour. Tuned so a visit never hurts it and only about three days with no
 *  visits at all makes it run away (see model.test.ts). */
export const RATES = {
  hunger: 4,
  happiness: 3,
  energy: 3,
  /** Energy regained per hour while it naps on its own. */
  napEnergy: 25,
  /** Health lost per hour for each of Hunger and Happiness under LOW. */
  sickness: 1,
  /** Health regained per hour while Hunger, Happiness and Energy are all WELL or more. */
  healing: 2,
  /** Hygiene lost per hour for each poop on the desktop. */
  mess: 2,
  /** Hygiene regained per hour once the desktop is clean. */
  freshen: 10,
  /** Health lost per hour while Hygiene is under LOW: a mess alone is slow to hurt. */
  grime: 0.25,
  /** Weight lost per hour, so a binge wears off in a day or so. */
  slim: 2,
  /** Weight lost to each game. */
  exercise: 5,
} as const;

/** A poop every few hours, sooner after a meal; the first soon after hatching so a visitor
 *  gets to see one. */
export const POOP_EVERY = 3;
export const POOP_AFTER_MEAL = 0.25;
const FIRST_POOP = 10 / 60;
export const MAX_POOPS = 4;
/** Hygiene for each poop cleaned up. */
const CLEAN_BOOST = 20;

export const LOW = 20;
export const WELL = 50;
/** Below this a meter shows a warning. */
export const WARN = 25;

/** Away for longer than this counts as this long: a step loop has to end somewhere, and by
 *  then it has long since run away. */
const MAX_AWAY = 30 * 24 * HOUR;
const STEP = 10 * MINUTE;

const clamp = (value: number) => Math.min(100, Math.max(0, value));

export const NAMES: Record<Species, readonly string[]> = {
  alien: ['Zib', 'Blip', 'Quark', 'Nova', 'Zorp', 'Ixa'],
  blob: ['Mochi', 'Gloop', 'Bean', 'Jelly', 'Puddle', 'Wob'],
  dino: ['Pebble', 'Stomp', 'Fern', 'Rumble', 'Chomp', 'Pip'],
};

type Random = () => number;
const pick = <T>(items: readonly T[], random: Random): T =>
  items[Math.floor(random() * items.length) % items.length]!;

export interface Egg {
  variant: EggVariant;
  species: Species;
}

/** A new egg: a random colour on the outside and a random creature inside. */
export function rollEgg(random: Random = Math.random): Egg {
  return {
    variant: pick(
      EGG_VARIANTS.map((_, i) => i as EggVariant),
      random,
    ),
    species: pick(SPECIES, random),
  };
}

export function hatch(
  egg: Egg,
  now: number,
  random: Random = Math.random,
): Pet {
  return {
    species: egg.species,
    name: pick(NAMES[egg.species], random),
    egg: egg.variant,
    born: now,
    updated: now,
    hunger: 100,
    happiness: 100,
    energy: 100,
    health: 100,
    hygiene: 100,
    poops: 0,
    digest: FIRST_POOP,
    napping: false,
    growth: 0,
    weight: 0,
  };
}

/** How grown up it is. Hunger alone decides whether it grows: see advance. */
export function stageOf(pet: Pick<Pet, 'growth'>): Stage {
  if (pet.growth >= GROW_AT.grown) return 'grown';
  if (pet.growth >= GROW_AT.kid) return 'kid';
  return 'baby';
}

export const isFat = (pet: Pick<Pet, 'weight'>) => pet.weight >= FAT;

/** Bring the meters up to `now`. Returns the pet, or `ranAway` if Health reached 0 on the
 *  way (it goes off to explore; nothing dies). */
export function advance(pet: Pet, now: number): { pet: Pet; ranAway: boolean } {
  let elapsed = Math.min(Math.max(0, now - pet.updated), MAX_AWAY);
  let {
    hunger,
    happiness,
    energy,
    health,
    hygiene,
    poops,
    digest,
    napping,
    growth,
    weight,
  } = pet;
  while (elapsed > 0) {
    const ms = Math.min(STEP, elapsed);
    elapsed -= ms;
    const hours = ms / HOUR;
    // It grows only while it's well fed, so a hungry pet stays small.
    if (hunger >= WELL) growth = Math.min(GROW_AT.grown, growth + hours);
    weight = clamp(weight - RATES.slim * hours);
    hunger = clamp(hunger - RATES.hunger * hours);
    happiness = clamp(happiness - RATES.happiness * hours);
    if (napping) {
      energy = clamp(energy + RATES.napEnergy * hours);
      if (energy >= 100) napping = false;
    } else {
      energy = clamp(energy - RATES.energy * hours);
      if (energy <= 0) napping = true;
    }
    digest -= hours;
    if (digest <= 0) {
      poops = Math.min(MAX_POOPS, poops + 1);
      digest += POOP_EVERY;
    }
    hygiene = clamp(
      poops > 0
        ? hygiene - RATES.mess * poops * hours
        : hygiene + RATES.freshen * hours,
    );
    const low = (hunger < LOW ? 1 : 0) + (happiness < LOW ? 1 : 0);
    const grimy = hygiene < LOW;
    if (low > 0 || grimy) {
      health = clamp(
        health - (RATES.sickness * low + (grimy ? RATES.grime : 0)) * hours,
      );
    } else if (hunger >= WELL && happiness >= WELL && energy >= WELL) {
      health = clamp(health + RATES.healing * hours);
    }
    if (health <= 0) {
      return {
        pet: {
          ...pet,
          hunger,
          happiness,
          energy,
          health: 0,
          hygiene,
          poops,
          digest,
          napping,
          growth,
          weight,
          updated: now,
        },
        ranAway: true,
      };
    }
  }
  return {
    pet: {
      ...pet,
      hunger,
      happiness,
      energy,
      health,
      hygiene,
      poops,
      digest,
      napping,
      growth,
      weight,
      updated: now,
    },
    ranAway: false,
  };
}

export type Action = 'feed' | 'pet' | 'play' | 'sleep';
export const ACTIONS: readonly Action[] = ['feed', 'pet', 'play', 'sleep'];

/** Why an action did nothing, shown in the status line. */
export type Refusal = 'tired' | 'rested' | 'napping';

/** Fed when it was already full: it eats it anyway and puts on weight. */
export const isStuffed = (pet: Pet, action: Action) =>
  action === 'feed' && !pet.napping && pet.hunger >= FULL;

/** Do an action now. The pet must already be up to date (call `advance` first). */
export function act(pet: Pet, action: Action): { pet: Pet; refused?: Refusal } {
  if (pet.napping && action !== 'pet') return { pet, refused: 'napping' };
  const change = (values: Partial<Record<MeterName, number>>): Pet => {
    const next = { ...pet };
    for (const [meter, delta] of Object.entries(values)) {
      next[meter as MeterName] = clamp(next[meter as MeterName] + delta);
    }
    return next;
  };
  switch (action) {
    case 'feed':
      if (isStuffed(pet, action)) {
        // Too much: no good for it, and it shows.
        return {
          pet: {
            ...change({ hunger: 30, health: -2 }),
            weight: clamp(pet.weight + OVERFEED),
            digest: Math.min(pet.digest, POOP_AFTER_MEAL),
          },
        };
      }
      return {
        pet: {
          ...change({ hunger: 30, health: 3 }),
          digest: Math.min(pet.digest, POOP_AFTER_MEAL),
        },
      };
    case 'pet':
      return { pet: change({ happiness: 15 }) };
    case 'play':
      if (pet.energy < 15) return { pet, refused: 'tired' };
      return {
        pet: {
          ...change({ happiness: 25, energy: -15, hunger: -5 }),
          weight: clamp(pet.weight - RATES.exercise),
        },
      };
    case 'sleep':
      if (pet.energy >= 90) return { pet, refused: 'rested' };
      return { pet: change({ energy: 40, happiness: 5 }) };
  }
}

/** Throw `count` poops in the Trash (all of them by default). */
export function cleanUp(pet: Pet, count = pet.poops): Pet {
  const n = Math.min(Math.max(0, count), pet.poops);
  return {
    ...pet,
    poops: pet.poops - n,
    hygiene: clamp(pet.hygiene + CLEAN_BOOST * n),
  };
}

/** What its face and status line show, most urgent first. */
export function moodOf(pet: Pet): Mood {
  if (pet.napping) return 'asleep';
  if (pet.health < 35) return 'sick';
  if (pet.hunger < 30) return 'hungry';
  if (pet.energy < WARN) return 'sleepy';
  if (pet.happiness < 30) return 'bored';
  if (METERS.every((meter) => pet[meter] >= 60)) return 'happy';
  return 'okay';
}

export const MOOD_TEXT: Record<Mood, string> = {
  happy: 'is happy.',
  okay: 'is doing fine.',
  bored: 'is bored.',
  hungry: 'is hungry.',
  sleepy: 'is sleepy.',
  sick: 'feels sick.',
  asleep: 'is asleep.',
};

/** A meter's value in words, for screen readers. */
export function describeMeter(meter: MeterName, value: number): string {
  const v = Math.round(value);
  const level = v < WARN ? 0 : v < 60 ? 1 : 2;
  const words: Record<MeterName, [string, string, string]> = {
    hunger: ['hungry', 'peckish', 'well fed'],
    happiness: ['sad', 'content', 'very happy'],
    energy: ['exhausted', 'a bit tired', 'full of beans'],
    health: ['unwell', 'fair', 'healthy'],
    hygiene: ['messy', 'a bit messy', 'clean'],
  };
  return `${v} of 100, ${words[meter][level]}`;
}

/** "Baby, hatched today", "Kid, 2 days old". */
export function lifeText(pet: Pet, now: number): string {
  const age = ageText(pet, now);
  return `${STAGE_LABEL[stageOf(pet)]}, ${age[0]!.toLowerCase()}${age.slice(1)}`;
}

/** "Hatched today", "1 day old", "12 days old". */
export function ageText(pet: Pet, now: number): string {
  const days = Math.floor((now - pet.born) / (24 * HOUR));
  if (days <= 0) return 'Hatched today';
  return days === 1 ? '1 day old' : `${days} days old`;
}

const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

/** A pet saved before growing up took six days (D-042): one that's already grown up stays
 *  grown up. Younger ones carry on from where they were. */
export function keepGrown(value: unknown): unknown {
  if (!value || typeof value !== 'object') return value;
  const { growth, born, updated } = value as Record<string, unknown>;
  const hours = isNumber(growth)
    ? growth
    : isNumber(born) && isNumber(updated)
      ? (updated - born) / HOUR
      : 0;
  return hours >= OLD_GROWN ? { ...value, growth: GROW_AT.grown } : value;
}

/** A saved pet, if it's well formed; anything else is dropped. */
export function sanitizePet(value: unknown): Pet | null {
  if (!value || typeof value !== 'object') return null;
  const p = value as Record<string, unknown>;
  if (!SPECIES.includes(p.species as Species)) return null;
  if (typeof p.name !== 'string' || !p.name.trim()) return null;
  if (!isNumber(p.egg) || !(p.egg in EGG_VARIANTS)) return null;
  if (!isNumber(p.born) || !isNumber(p.updated)) return null;
  // Hygiene came later: an older saved pet starts clean.
  const meters = METERS.filter((meter) => meter !== 'hygiene');
  if (!meters.every((meter) => isNumber(p[meter]))) return null;
  return {
    species: p.species as Species,
    name: cleanName(p.name) || NAMES[p.species as Species][0]!,
    egg: p.egg as EggVariant,
    born: p.born,
    updated: Math.min(p.updated, Date.now()),
    hunger: clamp(p.hunger as number),
    happiness: clamp(p.happiness as number),
    energy: clamp(p.energy as number),
    health: clamp(p.health as number),
    hygiene: isNumber(p.hygiene) ? clamp(p.hygiene) : 100,
    poops: isNumber(p.poops)
      ? Math.min(MAX_POOPS, Math.max(0, Math.floor(p.poops)))
      : 0,
    digest: isNumber(p.digest)
      ? Math.min(POOP_EVERY, Math.max(0, p.digest))
      : POOP_EVERY,
    napping: p.napping === true,
    // Growth came later: an older saved pet is as grown as its age.
    growth: isNumber(p.growth)
      ? Math.min(GROW_AT.grown, Math.max(0, p.growth))
      : Math.min(GROW_AT.grown, Math.max(0, (p.updated - p.born) / HOUR)),
    weight: isNumber(p.weight) ? clamp(p.weight) : 0,
  };
}

export const NAME_MAX = 16;

/** Names are plain text, trimmed, at most NAME_MAX characters. */
export function cleanName(name: string): string {
  return name.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
}
