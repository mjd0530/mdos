import {
  colorize,
  creature,
  egg,
  upscale,
  type EggVariant,
  type Species,
} from './art.ts';

// Desktop icons for the pet (D-040): the six eggs, and each creature (happy, at 2x).

export const EGG_ICON = [
  'egg0',
  'egg1',
  'egg2',
  'egg3',
  'egg4',
  'egg5',
] as const satisfies readonly `egg${EggVariant}`[];

export const PET_ICON = {
  alien: 'petAlien',
  blob: 'petBlob',
  dino: 'petDino',
} as const satisfies Record<Species, string>;

type PetIconName =
  (typeof EGG_ICON)[number] | (typeof PET_ICON)[keyof typeof PET_ICON];

function build(color: boolean): Record<PetIconName, readonly string[]> {
  const icons = {} as Record<PetIconName, readonly string[]>;
  EGG_ICON.forEach((name, i) => {
    icons[name] = egg(i as EggVariant, color);
  });
  for (const [species, name] of Object.entries(PET_ICON) as [
    Species,
    PetIconName,
  ][]) {
    const rows = creature(species, 'happy');
    icons[name] = upscale(color ? colorize(species, rows, 'happy') : rows);
  }
  return icons;
}

export const PET_ICONS = build(false);
export const PET_ICONS_COLOR = build(true);
