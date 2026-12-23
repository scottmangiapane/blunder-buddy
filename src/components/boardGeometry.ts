import { colRow, squareName } from '../core/squares';

/** Where a square's top left corner is on the screen, relative to the board. */
export function point(square: string, cell: number, flipped: boolean) {
  const [col, row] = colRow(square);
  return { x: (flipped ? 7 - col : col) * cell, y: (flipped ? 7 - row : row) * cell };
}

/** The square at a point on the board, or null if it's off the board. */
export function squareAt(x: number, y: number, cell: number, flipped: boolean): string | null {
  const [col, row] = [Math.floor(x / cell), Math.floor(y / cell)];
  if (col < 0 || col > 7 || row < 0 || row > 7) return null;
  return flipped ? squareName(7 - col, 7 - row) : squareName(col, row);
}
