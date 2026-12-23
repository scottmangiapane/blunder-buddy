import type { Color, Game, MoveReview } from './types';

/**
 * 0..100. chess.com's formula isn't public, so this curve is fitted to the scores it gave 49 games
 * (98 players), using this app's own engine settings. It is typically within about 3 points.
 * Small losses cost little, and anything from a clear inaccuracy up scores close to nothing.
 */
export function moveAccuracy(loss: number): number {
  return 100 * Math.exp(-((Math.max(0, loss) / 0.06) ** 2));
}

/** A plain average. Weighting moves by how sharp the game was tracked chess.com's scores less well. */
export function gameAccuracy(game: Game, moves: MoveReview[]): Record<Color, number | undefined> {
  const side = (color: Color) => {
    const scores = moves.filter((_, i) => game.moves[i].color === color).map((m) => m.accuracy);
    return scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : undefined;
  };
  return { w: side('w'), b: side('b') };
}
