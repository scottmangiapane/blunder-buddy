import type { Color, Evaluation, Game, MoveReview } from './types';

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

/** 0..100, from Lichess's published accuracy curve. */
export function moveAccuracy(loss: number): number {
  if (loss <= 0) return 100;
  return clamp(103.1668 * Math.exp(-0.04354 * loss * 100) - 3.1669, 0, 100);
}

function stdDev(xs: number[]): number {
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((a, x) => a + (x - mean) ** 2, 0) / xs.length);
}

/**
 * Lichess's game accuracy: the average of a harmonic mean, which punishes bad moves, and a mean
 * weighted by how volatile the position was, which stops quiet moves from padding the score.
 */
export function gameAccuracy(game: Game, evals: Evaluation[], moves: MoveReview[]): Record<Color, number | undefined> {
  const wins = evals.map((e) => e.win * 100);
  const size = clamp(Math.floor(moves.length / 10), 2, 8);
  const weights = moves.map((_, i) => {
    const start = Math.max(0, i + 2 - size);
    return clamp(stdDev(wins.slice(start, start + size)), 0.5, 12);
  });
  const side = (color: Color) => {
    let sum = 0, weight = 0, inverse = 0, n = 0;
    game.moves.forEach((m, i) => {
      if (m.color !== color) return;
      const a = moves[i].accuracy;
      sum += a * weights[i];
      weight += weights[i];
      inverse += 1 / Math.max(a, 1);
      n++;
    });
    return n ? (sum / weight + n / inverse) / 2 : undefined;
  };
  return { w: side('w'), b: side('b') };
}
