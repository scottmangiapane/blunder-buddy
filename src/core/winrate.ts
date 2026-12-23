import type { Color, Evaluation, Score } from './types';

/** White's expected score. Logistic fit published by Lichess. */
export function winChance(score: Score, winner?: Color): number {
  if (score.type === 'mate') {
    if (score.value === 0) return winner === 'w' ? 1 : 0;
    return score.value > 0 ? 1 : 0;
  }
  const cp = Math.max(-1000, Math.min(1000, score.value));
  return 1 / (1 + Math.exp(-0.00368208 * cp));
}

export const forColor = (win: number, color: Color) => (color === 'w' ? win : 1 - win);

function checkmateEval(winner: Color): Evaluation {
  const score: Score = { type: 'mate', value: 0 };
  return { score, win: winChance(score, winner), depth: 0, lines: [] };
}

const drawEval = (): Evaluation => ({ score: { type: 'cp', value: 0 }, win: 0.5, depth: 0, lines: [] });

export function formatScore(e: { score: Score; win: number }): string {
  const { type, value } = e.score;
  if (type === 'mate') {
    if (value === 0) return e.win === 1 ? '1-0' : '0-1';
    return `${value < 0 ? '-' : ''}M${Math.abs(value)}`;
  }
  const pawns = (value / 100).toFixed(1);
  if (pawns === '0.0' || pawns === '-0.0') return '0.0';
  return value > 0 ? `+${pawns}` : pawns;
}

/** For a game that's over. `mover` made the last move, so won if it's checkmate. */
export const endEval = (end: 'checkmate' | 'draw', mover: Color) => (end === 'draw' ? drawEval() : checkmateEval(mover));
