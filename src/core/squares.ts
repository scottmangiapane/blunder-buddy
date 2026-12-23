import type { Color } from './types';

const FILES = 'abcdefgh';

/** A square's name from its column and row, counted from the top left as White sees the board. */
export const squareName = (col: number, row: number) => `${FILES[col]}${8 - row}`;

/** Column and row, counted from the top left as White sees the board. */
export const colRow = (square: string): [col: number, row: number] => [FILES.indexOf(square[0]), 8 - Number(square[1])];

/** Pieces by square, as color then type: { e1: 'wk' }. */
export type Pieces = Record<string, string>;

/** Reads the first field of a FEN. A row that isn't 8 squares wide is up to the caller to refuse. */
export function parsePieces(fen: string, onRow?: (rank: number, width: number) => void): Pieces {
  const pieces: Pieces = {};
  fen.split(' ')[0].split('/').forEach((text, row) => {
    let col = 0;
    for (const ch of text) {
      if (/\d/.test(ch)) col += Number(ch);
      else {
        const type = ch.toLowerCase();
        pieces[squareName(col++, row)] = (ch === type ? 'b' : 'w') + type;
      }
    }
    onRow?.(8 - row, col);
  });
  return pieces;
}

/** Whose turn it is in a FEN. */
export const turnOf = (fen: string) => fen.split(' ')[1] as Color;
export const otherSide = (color: Color): Color => (color === 'w' ? 'b' : 'w');
export const SIDE: Record<Color, string> = { w: 'White', b: 'Black' };

/** Splits an engine move like "e7e8q". */
export const parseUci = (uci: string) => ({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] as string | undefined });
