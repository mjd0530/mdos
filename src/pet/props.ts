// Small drawings for the desktop pet: the props its actions use (D-040). 1-bit rows; the
// colour look swaps their black for a colour.

export const PROPS = {
  heart: {
    color: '#dd2222',
    rows: [' ## ## ', '#######', '#######', ' ##### ', '  ###  ', '   #   '],
  },
  snack: {
    color: '#ff8800',
    rows: [' ### ', '#####', '#####', ' ### '],
  },
  ball: {
    color: '#3366cc',
    rows: [' #### ', '##  ##', '#    #', '#    #', '##  ##', ' #### '],
  },
  poop: {
    color: '#885533',
    rows: [
      '   #   ',
      '  ##   ',
      ' ##### ',
      '#######',
      '## # ##',
      '#######',
      ' ##### ',
    ],
  },
  note: {
    color: '#000000',
    rows: ['  ###', '  # #', '  #  ', '  #  ', '###  ', '###  '],
  },
} as const;

/** Tiny 7×7 icons for the meters, in the meters' colours: an apple, a heart, a bolt, a
 *  shower and a red cross. Each has its own outline, so none reads as another (the heart
 *  is Happiness and the Pet action only). */
export const METER_ICONS = {
  hunger: {
    color: '#ff8800',
    rows: [
      '   ##  ',
      '  #    ',
      ' ## ## ',
      '#######',
      '#######',
      '#######',
      ' ## ## ',
    ],
  },
  happiness: {
    color: '#dd2277',
    rows: [
      ' ## ## ',
      '#######',
      '#######',
      '#######',
      ' ##### ',
      '  ###  ',
      '   #   ',
    ],
  },
  energy: {
    color: '#3366cc',
    rows: [
      '    ###',
      '   ### ',
      '  ###  ',
      ' ######',
      '   ### ',
      '  ##   ',
      ' #     ',
    ],
  },
  hygiene: {
    color: '#22aaaa',
    rows: [
      '    ###',
      '    #  ',
      '  ###  ',
      ' ##### ',
      '       ',
      ' # # # ',
      '# # #  ',
    ],
  },
  health: {
    color: '#dd2222',
    rows: [
      '  ###  ',
      '  ###  ',
      '#######',
      '#######',
      '#######',
      '  ###  ',
      '  ###  ',
    ],
  },
} as const;
