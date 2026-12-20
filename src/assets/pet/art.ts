// Desktop pet art (D-040): original 16x16 creatures and 32x32 eggs, drawn as text rows like
// every MDOS icon (key in src/ui/pixels.ts). Each creature is built from a head (which shows
// its mood: antennae, goo peak or spikes), a shared face for the mood, and a base.
// The shell imports only the egg and icon helpers; the pet window imports the rest.

export const SPECIES = ['alien', 'blob', 'dino'] as const;
export type Species = (typeof SPECIES)[number];

export const SPECIES_LABEL: Record<Species, string> = {
  alien: 'alien',
  blob: 'blob',
  dino: 'dinosaur',
};

export type Mood =
  'happy' | 'okay' | 'bored' | 'hungry' | 'sleepy' | 'sick' | 'asleep';

/** Moods where the antennae, peak or spikes flop down. */
const LOW: ReadonlySet<Mood> = new Set([
  'bored',
  'hungry',
  'sleepy',
  'sick',
  'asleep',
]);

// Rows 0-8: up (content) and down (low) heads. Row 8 is the brow, shared by every face.
const HEADS: Record<'alien' | 'blob', { up: string[]; down: string[] }> = {
  alien: {
    up: [
      ' ##          ## ',
      '#oo#        #oo#',
      ' ###        ### ',
      '    #      #    ',
      '     #    #     ',
      '    ########    ',
      '  ##oooooooo##  ',
      ' #oooooooooooo# ',
      ' #oooooooooooo# ',
    ],
    down: [
      '                ',
      '                ',
      '                ',
      ' ##          ## ',
      '#oo##      ##oo#',
      ' ## ######## ## ',
      '  ##oooooooo##  ',
      ' #oooooooooooo# ',
      ' #oooooooooooo# ',
    ],
  },
  blob: {
    up: [
      '                ',
      '                ',
      '       ##       ',
      '      #oo#      ',
      '     #oooo#     ',
      '    #oooooo#    ',
      '   #oooooooo#   ',
      '  #oooooooooo#  ',
      ' #oooooooooooo# ',
    ],
    down: [
      '                ',
      '                ',
      '                ',
      '                ',
      '      ####      ',
      '    ##oooo##    ',
      '   #oooooooo#   ',
      '  #oooooooooo#  ',
      ' #oooooooooooo# ',
    ],
  },
};

// Rows 9-12: eyes and mouth.
const FACES: Record<Mood, string[]> = {
  happy: [
    ' #oo##oooo##oo# ',
    '#ooo##oooo##ooo#',
    '#ooooo#oo#ooooo#',
    '#oooooo##oooooo#',
  ],
  okay: [
    ' #oo##oooo##oo# ',
    '#ooo##oooo##ooo#',
    '#oooooooooooooo#',
    '#oooooo##oooooo#',
  ],
  bored: [
    ' #oooooooooooo# ',
    '#ooo##oooo##ooo#',
    '#oooooooooooooo#',
    '#ooooo####ooooo#',
  ],
  hungry: [
    ' #oo##oooo##oo# ',
    '#ooo##oooo##ooo#',
    '#oooooo##oooooo#',
    '#ooooo#oo#ooooo#',
  ],
  sleepy: [
    ' #oooooooooooo# ',
    '#ooo##oooo##ooo#',
    '#oooooooooooooo#',
    '#oooooo##oooooo#',
  ],
  sick: [
    ' #oo#oooooo#oo# ',
    '#oo#o#oooo#o#oo#',
    '#oooooo##oooooo#',
    '#ooooo#oo#ooooo#',
  ],
  asleep: [
    ' #oooooooooooo# ',
    '#oo###oooo###oo#',
    '#oooooooooooooo#',
    '#oooooo##oooooo#',
  ],
};

// Rows 13-15: feet or a puddle.
const BASES: Record<'alien' | 'blob', string[]> = {
  alien: [' #oooooooooooo# ', '  ############  ', '    ##    ##    '],
  blob: ['#oooooooooooooo#', '#oooooooooooooo#', ' ############## '],
};

/** Sick eyes are crosses: their top row replaces the brow. */
const SICK_BROW = ' #o#o#oooo#o#o# ';

/** A tiny raised hand, drawn over the head's top right, for waving goodbye. */
const HAND: [number, number, string][] = [
  [13, 3, '#'],
  [14, 3, '#'],
  [12, 4, '#'],
  [13, 4, 'o'],
  [14, 4, 'o'],
  [15, 4, '#'],
  [12, 5, '#'],
  [13, 5, 'o'],
  [14, 5, 'o'],
  [15, 5, '#'],
  [13, 6, '#'],
  [14, 6, '#'],
];

// The dinosaur stands side on (snout to the left, tail to the right), so it has its own
// drawing: the mood changes its eye, its mouth and the spike on its back.
const DINO_UP = [
  '                ',
  '   ######       ',
  '  #oooooo#  #   ',
  ' #oo##oooo##o#  ',
  ' #oo##ooooooo#  ',
];
const DINO_DOWN = [
  '                ',
  '   ######       ',
  '  #oooooo#      ',
  ' #oo##oooo###   ',
  ' #oo##ooooooo#  ',
];
/** The eye: 2x2 pixels at (3,3). */
const DINO_EYES: Record<Mood, [string, string]> = {
  happy: ['##', '##'],
  okay: ['##', '##'],
  bored: ['oo', '##'],
  hungry: ['##', '##'],
  sleepy: ['oo', '##'],
  sick: ['#o', 'o#'],
  asleep: ['oo', '##'],
};
/** Rows 6-7: the mouth. */
const DINO_MOUTHS: Record<Mood, [string, string]> = {
  happy: ['#ooo#oooooooo#  ', ' #o###ooooooo#  '],
  okay: ['#oooooooooooo#  ', ' #####ooooooo#  '],
  bored: ['#oooooooooooo#  ', ' #####ooooooo#  '],
  hungry: ['#o###oooooooo#  ', ' #ooo#ooooooo#  '],
  sleepy: ['#oooooooooooo#  ', ' #####ooooooo#  '],
  sick: ['#oooooooooooo#  ', ' ##o##ooooooo#  '],
  asleep: ['#oooooooooooo#  ', ' #####ooooooo#  '],
};
const DINO_BODY = [
  '     #oooooooo##',
  '    #oooooooooo#',
  '   #o#ooooooo## ',
  '    #oooooooo#  ',
  '    #oo#oo#oo#  ',
  '    #oo#  #oo#  ',
  '    ####  ####  ',
  '                ',
];
/** Its little arm, raised to wave. */
const DINO_HAND: [number, number, string][] = [
  [2, 8, '#'],
  [3, 8, '#'],
  [1, 9, '#'],
  [2, 9, 'o'],
  [3, 9, 'o'],
  [4, 9, '#'],
  [2, 10, '#'],
  [3, 10, '#'],
];

function dino(mood: Mood): string[][] {
  const head = (LOW.has(mood) ? DINO_DOWN : DINO_UP).map((row) => [...row]);
  const [top, bottom] = DINO_EYES[mood];
  head[3]!.splice(3, 2, ...top);
  head[4]!.splice(3, 2, ...bottom);
  return [
    ...head,
    [...'#oooooooooooo#  '],
    ...DINO_MOUTHS[mood].map((row) => [...row]),
    ...DINO_BODY.map((row) => [...row]),
  ];
}

/** The 1-bit drawing of a creature in a mood. */
export function creature(
  species: Species,
  mood: Mood,
  options: { wave?: boolean } = {},
): string[] {
  let rows: string[][];
  if (species === 'dino') {
    rows = dino(mood);
  } else {
    const head = (
      LOW.has(mood) ? HEADS[species].down : HEADS[species].up
    ).slice();
    if (mood === 'sick') head[8] = SICK_BROW;
    rows = [...head, ...FACES[mood], ...BASES[species]].map((row) => [...row]);
  }
  if (options.wave) {
    for (const [x, y, c] of species === 'dino' ? DINO_HAND : HAND) {
      rows[y]![x] = c;
    }
  }
  return rows.map((row) => row.join(''));
}

const BODY: Record<Species, string> = { alien: 'l', blob: 'b', dino: 'M' };
const ACCENT: Record<Species, string> = { alien: 'Y', blob: 'o', dino: 'O' };
/** Highlights on the blob's goo that stay white. */
const SHINE = new Set(['6,4', '6,5', '5,6']);

/** The colour drawing: a body colour, an accent (antenna tips, the dinosaur's spike), pink
 *  cheeks when it's well, a cream belly on the dinosaur, and grey when it's sick. */
export function colorize(
  species: Species,
  rows: readonly string[],
  mood: Mood,
): string[] {
  const sick = mood === 'sick';
  const body = sick ? 'g' : BODY[species];
  const cheeks = mood === 'happy' || mood === 'okay';
  return rows.map((row, y) =>
    [...row]
      .map((c, x) => {
        if (c !== 'o') return c;
        if (species === 'blob' && SHINE.has(`${x},${y}`)) return 'o';
        if (species === 'alien' && y <= 4) return sick ? 'T' : ACCENT.alien;
        if (species === 'dino') {
          if (y <= 3 && x >= 11) return sick ? 'T' : ACCENT.dino; // spike
          if (sick) return body;
          if (y >= 9 && y <= 11 && x >= 6 && x <= 11) return 'y'; // belly
          if (y >= 8 && x >= 13) return 'G'; // tail tip
          if (cheeks && x === 6 && y === 6) return 'P';
          return body;
        }
        if (cheeks && y === 11 && (x === 2 || x === 3 || x === 12 || x === 13))
          return 'P';
        return body;
      })
      .join(''),
  );
}

/** Where a well-fed creature gets wider: from this row down, each listed column is drawn
 *  twice; the rows above (antennae, peak, the dinosaur's head) only shift to stay centred.
 *  Every listed column is inside the body on every widened row, so the outline stays shut
 *  and faces, crosses and cheeks keep their shape. */
const BELLY: Record<Species, { from: number; columns: number[]; sag: number }> =
  {
    alien: { from: 9, columns: [2, 13], sag: 13 },
    blob: { from: 9, columns: [2, 13], sag: 13 },
    dino: { from: 0, columns: [9, 9], sag: 11 },
  };

/** A rounder creature, for one that's been overfed: two pixels wider round the middle,
 *  and its tummy (the `sag` row) hangs one pixel lower. Works on 1-bit and colour drawings alike, so colour it first. */
export function fatten(species: Species, rows: readonly string[]): string[] {
  const { from, columns, sag } = BELLY[species];
  const extra = columns.length;
  // The dinosaur's head stays put and its back and tail move out; the others grow both ways.
  const left = species === 'dino' ? 0 : extra / 2;
  const wide = rows.map((row, y) => {
    if (y < from) return ' '.repeat(left) + row + ' '.repeat(extra - left);
    const out = [...row];
    for (const x of [...columns].sort((a, b) => b - a)) {
      out.splice(x, 0, out[x]!);
    }
    return out.join('');
  });
  return [...wide.slice(0, sag + 1), ...wide.slice(sag)];
}

/** Double every pixel: a 16x16 creature as a 32x32 desktop icon. */
export function upscale(rows: readonly string[]): string[] {
  return rows.flatMap((row) => {
    const wide = [...row].map((c) => c + c).join('');
    return [wide, wide];
  });
}

// ---------- Eggs ----------

/** The egg shape (32x32), white inside a black outline. */
export const EGG: readonly string[] = [
  '                                ',
  '                                ',
  '                                ',
  '                                ',
  '             #####              ',
  '            #ooooo#             ',
  '           #ooooooo#            ',
  '          #ooooooooo#           ',
  '         #ooooooooooo#          ',
  '         #ooooooooooo#          ',
  '        #ooooooooooooo#         ',
  '        #ooooooooooooo#         ',
  '       #ooooooooooooooo#        ',
  '       #ooooooooooooooo#        ',
  '       #ooooooooooooooo#        ',
  '       #ooooooooooooooo#        ',
  '      #ooooooooooooooooo#       ',
  '      #ooooooooooooooooo#       ',
  '      #ooooooooooooooooo#       ',
  '      #ooooooooooooooooo#       ',
  '      #ooooooooooooooooo#       ',
  '      #ooooooooooooooooo#       ',
  '       #ooooooooooooooo#        ',
  '       #ooooooooooooooo#        ',
  '       #ooooooooooooooo#        ',
  '        #ooooooooooooo#         ',
  '        #ooooooooooooo#         ',
  '         ##ooooooooo##          ',
  '           ##ooooo##            ',
  '             #####              ',
  '                                ',
  '                                ',
];

type Marks = readonly (readonly [number, number])[];

const PATTERNS: Record<'dots' | 'band' | 'spots', Marks> = {
  dots: [
    [17, 8],
    [12, 10],
    [18, 13],
    [13, 17],
    [19, 20],
    [11, 22],
    [15, 24],
  ],
  band: [
    ...Array.from(
      { length: 16 },
      (_, i) => [8 + i, i % 2 === 0 ? 16 : 17] as const,
    ),
    ...[9, 11, 13, 15, 17, 19, 21].map((x) => [x, 18] as const),
  ],
  spots: [
    [13, 9],
    [14, 9],
    [13, 10],
    [14, 10],
    [18, 15],
    [19, 15],
    [18, 16],
    [19, 16],
    [10, 19],
    [11, 19],
    [10, 20],
    [11, 20],
    [15, 23],
    [16, 23],
    [15, 24],
    [16, 24],
  ],
};

/** Six eggs: a shell colour and a mark colour for the Colors look, and a pattern that the
 *  1-bit look shows instead of colour. */
export const EGG_VARIANTS = [
  { name: 'cream', fill: 'y', mark: 'G', pattern: 'dots' },
  { name: 'pink', fill: 'P', mark: 'R', pattern: 'band' },
  { name: 'sky', fill: 'b', mark: 'B', pattern: 'spots' },
  { name: 'lavender', fill: 'l', mark: 'L', pattern: 'dots' },
  { name: 'mint', fill: 'M', mark: 'G', pattern: 'band' },
  { name: 'gold', fill: 'Y', mark: 'O', pattern: 'spots' },
] as const;
export type EggVariant = 0 | 1 | 2 | 3 | 4 | 5;

/** An egg drawing: 1-bit (black marks on white) or in its colours. */
export function egg(variant: EggVariant, color: boolean): string[] {
  const { fill, mark, pattern } = EGG_VARIANTS[variant];
  const marks = new Set(PATTERNS[pattern].map(([x, y]) => `${x},${y}`));
  return EGG.map((row, y) =>
    [...row]
      .map((c, x) => {
        if (c !== 'o') return c;
        if (marks.has(`${x},${y}`)) return color ? mark : '#';
        return color ? fill : 'o';
      })
      .join(''),
  );
}

/** The zigzag the shell cracks along. */
const CRACK: Marks = Array.from(
  { length: 13 },
  (_, i) => [9 + i, i % 2 === 0 ? 15 : i % 4 === 1 ? 14 : 16] as const,
);

export function crackedEgg(rows: readonly string[]): string[] {
  const out = rows.map((row) => [...row]);
  for (const [x, y] of CRACK) if (out[y]![x] !== ' ') out[y]![x] = '#';
  return out.map((row) => row.join(''));
}

/** The creature popping out of the bottom half of its shell. */
export function hatchingEgg(
  shell: readonly string[],
  baby: readonly string[],
): string[] {
  const out = Array.from({ length: 32 }, () => [...' '.repeat(32)]);
  baby.forEach((row, y) =>
    [...row].forEach((c, x) => {
      if (c !== ' ') out[y + 1]![x + 8] = c;
    }),
  );
  const below = new Map(CRACK.map(([x, y]) => [x, y]));
  shell.forEach((row, y) =>
    [...row].forEach((c, x) => {
      const edge = below.get(x) ?? 15;
      if (c === ' ' || y < edge) return;
      out[y]![x] = y === edge ? '#' : c;
    }),
  );
  return out.map((row) => row.join(''));
}

/** Shift a drawing sideways by whole pixels (the egg's wobble). */
export function nudge(rows: readonly string[], dx: number): string[] {
  return rows.map((row) =>
    dx > 0
      ? ' '.repeat(dx) + row.slice(0, row.length - dx)
      : row.slice(-dx) + ' '.repeat(-dx),
  );
}
