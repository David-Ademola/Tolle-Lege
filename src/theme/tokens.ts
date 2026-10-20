export type Scheme = 'light' | 'dark';

export type Palette = {
  parchment: string;
  parchment2: string;
  ink: string;
  inkSoft: string;
  rose: string;
  rubric: string;
  gilt: string;
  hairline: string;
};

export const palettes: Record<Scheme, Palette> = {
  light: {
    parchment: '#EDE3CB',
    parchment2: '#E4D6B6',
    ink: '#362C1F',
    inkSoft: '#6E5F49',
    rose: '#E6D3C7',
    rubric: '#7C2E22',
    gilt: '#9C7A2E',
    hairline: 'rgba(54,44,31,0.16)',
  },
  dark: {
    parchment: '#221B13',
    parchment2: '#2B2217',
    ink: '#E8DCC0',
    inkSoft: '#B7A886',
    rose: '#33261F',
    rubric: '#DD9280',
    gilt: '#D9BB6E',
    hairline: 'rgba(232,220,192,0.14)',
  },
};

/**
 * Font families registered by the expo-font config plugin (see app.json).
 * Weights and italics are picked with `fontWeight` / `fontStyle`.
 * Libre Caslon Text ships no 600 weight, so 700 stands in for it.
 */
export const fonts = {
  /** Caslon Antique, with Libre Caslon filling in non-ASCII glyphs. */
  book: 'BookCaslon',
  ui: 'LibreCaslonText',
  display: 'LibreCaslonDisplay',
} as const;

/**
 * Vertical metrics of BookCaslon as fractions of the em (hhea ascent and
 * descent, and the height of capital H). Used to seat the drop cap.
 */
export const bookFontMetrics = { ascent: 0.834, descent: 0.306, capHeight: 0.7 } as const;

/** Base size that the "rem" values in reading settings multiply. */
export const REM = 16;

export const highlightColors = [
  { name: 'Oxblood', wash: 'rgba(124,46,34,0.30)', dot: '#7C2E22' },
  { name: 'Gilt', wash: 'rgba(201,160,60,0.45)', dot: '#C9A03C' },
  { name: 'Forest', wash: 'rgba(80,110,70,0.34)', dot: '#506E46' },
  { name: 'Ink blue', wash: 'rgba(60,90,130,0.32)', dot: '#3C5A82' },
  { name: 'Plum', wash: 'rgba(110,60,100,0.32)', dot: '#6E3C64' },
  { name: 'Ochre', wash: 'rgba(196,120,40,0.40)', dot: '#C47828' },
  { name: 'Slate', wash: 'rgba(90,100,110,0.32)', dot: '#5A646E' },
] as const;

export const motion = {
  tabFadeMs: 350,
  sheetMs: 250,
  /** Today's book chips sliding away while reading and back on scrolling up. */
  chipSlideMs: 200,
  /** Swiping between books on Today, or between Library sections. */
  pageSlideMs: 180,
  /** Library books stepping aside, and settling, while one is dragged into a new place. */
  reorderMs: 180,
} as const;
