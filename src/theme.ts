import type { TextStyle } from 'react-native';
import type { Label } from './core/types';

export const color = {
  bg: '#14181d',
  surface: '#1d232a',
  raised: '#2a323c',
  line: '#343e4a',
  text: '#eef1f4',
  dim: '#a3aebb',
  accent: '#e9b44c',
  onAccent: '#1b1508',
  danger: '#ff8f87',
  // The two sides, wherever they're drawn as plain shapes.
  white: '#f1f3f4',
  onWhite: '#22282e',
  black: '#3a434d',
  outline: '#7b8793',
  boardLight: '#dfe3e6',
  boardDark: '#7f95a6',
  highlight: 'rgba(233, 180, 76, 0.5)',
};

/** Cards and lists, the controls on them, and small things inside those. */
export const RADIUS = { card: 12, control: 8, inner: 6 };

/** Between the page and the sides of the screen. */
export const MARGIN = 16;
/** The widest that a page without a board gets. */
export const PAGE_WIDTH = 800;

/** Added to anything while it's pressed. */
export const PRESSED = { opacity: 0.7 };

export const textStyle = {
  pageTitle: { color: color.text, fontSize: 32, fontWeight: '800' },
  /** Over a part of a page. */
  heading: { color: color.text, fontSize: 20, lineHeight: 28, fontWeight: '700' },
  title: { color: color.text, fontSize: 18, fontWeight: '700' },
  strong: { color: color.text, fontSize: 16, fontWeight: '600' },
  /** Names, and what's on smaller controls. */
  label: { color: color.text, fontSize: 15, lineHeight: 20, fontWeight: '600' },
  body: { color: color.text, fontSize: 16, lineHeight: 24 },
  intro: { color: color.dim, fontSize: 16, lineHeight: 24 },
  detail: { color: color.dim, fontSize: 15, lineHeight: 21 },
  small: { color: color.dim, fontSize: 14, lineHeight: 20 },
  error: { color: color.danger, fontSize: 15, lineHeight: 21 },
  /** Pressable words beside other things. */
  action: { color: color.accent, fontSize: 15, lineHeight: 20, fontWeight: '600' },
  /** On a line of its own, with room to press above and below that doesn't push other things away. */
  link: { alignSelf: 'flex-start', paddingVertical: 14, marginVertical: -14, color: color.text, fontSize: 16, lineHeight: 20, textDecorationLine: 'underline' },
  /** A box to type in. */
  input: {
    height: 50, paddingHorizontal: 14, paddingVertical: 13, borderRadius: RADIUS.control, borderWidth: 1, borderColor: color.line,
    backgroundColor: color.surface, color: color.text, fontSize: 16, lineHeight: 22, textAlignVertical: 'top',
  },
} satisfies Record<string, TextStyle>;

/** Between stacked buttons, and whatever goes with them. Buttons side by side are 8 apart. */
export const STACK_GAP = 12;

/** The home page's buttons that computers have in the top bar instead. */
export const TILES_ID = 'tiles';

export const LABELS: Record<Label, { name: string; phrase: string; color: string }> = {
  brilliant: { name: 'Brilliant', phrase: 'is brilliant', color: '#2bb8ad' },
  great: { name: 'Great', phrase: 'is a great move', color: '#6a9be0' },
  best: { name: 'Best', phrase: 'is the best move', color: '#79b84f' },
  excellent: { name: 'Excellent', phrase: 'is excellent', color: '#93c069' },
  good: { name: 'Good', phrase: 'is good', color: '#9fb48f' },
  book: { name: 'Book', phrase: 'is a book move', color: '#bd9a78' },
  inaccuracy: { name: 'Inaccuracy', phrase: 'is an inaccuracy', color: '#efc043' },
  mistake: { name: 'Mistake', phrase: 'is a mistake', color: '#ee9544' },
  miss: { name: 'Miss', phrase: 'misses a chance', color: '#ec7f79' },
  blunder: { name: 'Blunder', phrase: 'is a blunder', color: '#e4524a' },
};
