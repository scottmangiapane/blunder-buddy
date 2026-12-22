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
  boardLight: '#dfe3e6',
  boardDark: '#7f95a6',
  highlight: 'rgba(233, 180, 76, 0.5)',
};

export const LABELS: Record<Label, { name: string; phrase: string; glyph: string; color: string }> = {
  brilliant: { name: 'Brilliant', phrase: 'is brilliant', glyph: '!!', color: '#2bb8ad' },
  great: { name: 'Great', phrase: 'is a great move', glyph: '!', color: '#6a9be0' },
  best: { name: 'Best', phrase: 'is the best move', glyph: '★', color: '#79b84f' },
  excellent: { name: 'Excellent', phrase: 'is excellent', glyph: '✓', color: '#93c069' },
  good: { name: 'Good', phrase: 'is good', glyph: '·', color: '#9fb48f' },
  book: { name: 'Book', phrase: 'is a book move', glyph: '≡', color: '#bd9a78' },
  inaccuracy: { name: 'Inaccuracy', phrase: 'is an inaccuracy', glyph: '?!', color: '#efc043' },
  mistake: { name: 'Mistake', phrase: 'is a mistake', glyph: '?', color: '#ee9544' },
  miss: { name: 'Miss', phrase: 'misses a chance', glyph: '×', color: '#ec7f79' },
  blunder: { name: 'Blunder', phrase: 'is a blunder', glyph: '??', color: '#e4524a' },
};
