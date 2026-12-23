import { Chess, type Square } from 'chess.js';
import { positionKey, type OpeningBook } from './openings';
import { gameAccuracy, moveAccuracy } from './accuracy';
import type { Color, Evaluation, Game, GameMove, Label, MoveReview } from './types';
import { forColor } from './winrate';

const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };

/** Material the side to move nets by starting a capture sequence on `square`. */
function exchangeGain(chess: Chess, square: Square): number {
  const captures = chess.moves({ verbose: true }).filter((m) => m.to === square && m.captured);
  if (!captures.length) return 0;
  const cheapest = captures.reduce((a, b) => (VALUE[b.piece] < VALUE[a.piece] ? b : a));
  chess.move(cheapest);
  const gain = VALUE[cheapest.captured!] - exchangeGain(chess, square);
  chess.undo();
  return Math.max(0, gain);
}

/** Working out captures is slow, and a game is graded again each time another position is analyzed. */
const balances = new WeakMap<GameMove, number>();

/** Net material for the mover after the opponent's best capture. Negative means material is offered. */
export function materialBalance(move: GameMove): number {
  const known = balances.get(move);
  if (known !== undefined) return known;
  const chess = new Chess(move.after);
  const targets = new Set(chess.moves({ verbose: true }).filter((m) => m.captured).map((m) => m.to));
  let worst = 0;
  for (const square of targets) worst = Math.max(worst, exchangeGain(chess, square));
  const balance = (move.captured ? VALUE[move.captured] : 0) - worst;
  balances.set(move, balance);
  return balance;
}

/** Bands follow Chess.com's published expected-points table. */
function band(loss: number): Label {
  if (loss <= 0.02) return 'excellent';
  if (loss <= 0.05) return 'good';
  if (loss <= 0.1) return 'inaccuracy';
  if (loss <= 0.2) return 'mistake';
  return 'blunder';
}

interface Context {
  move: GameMove;
  prev?: GameMove;
  before: Evaluation;
  after: Evaluation;
  /** Evaluation before the opponent's previous move, if there was one. */
  beforePrev?: Evaluation;
}

export function classify({ move, prev, before, after, beforePrev }: Context): { label: Label; loss: number } {
  const pov = (e: { win: number }) => forColor(e.win, move.color);
  const [first, second] = before.lines;
  const isTop = first?.pv[0] === move.uci;
  const loss = isTop ? 0 : Math.max(0, pov(before) - pov(after));

  // With one legal move there is no second line and nothing to praise.
  if (second && loss <= 0.02 && pov(after) >= 0.5 && pov(second) < 0.97 && materialBalance(move) <= -2) {
    return { label: 'brilliant', loss };
  }
  if (isTop) {
    const recapture = !!move.captured && !!prev?.captured && prev.to === move.to;
    const mates = after.score.type === 'mate' && after.score.value === 0;
    // The one move that keeps the result: anything else changes who is better or how clearly.
    const onlyMove = !mates && second && pov(first) - pov(second) >= 0.15 && pov(second) < 0.85;
    if (onlyMove && !recapture && !(move.captured && materialBalance(move) > 0)) return { label: 'great', loss };
    return { label: 'best', loss };
  }
  // The opponent slipped and this move hands the advantage straight back.
  if (loss > 0.1 && beforePrev) {
    const gift = pov(before) - pov(beforePrev);
    if (gift > 0.1 && pov(after) >= pov(beforePrev) - 0.05) return { label: 'miss', loss };
  }
  return { label: band(loss), loss };
}

/** A move's label along with its accuracy. */
export function reviewMove(context: Context): MoveReview {
  const result = classify(context);
  return { ...result, accuracy: moveAccuracy(result.loss) };
}

/**
 * Positions whose evaluation can't be squared with the next one, meaning the quick search missed
 * something: the engine's own choice made things worse, or a move beat the engine's best.
 */
export function suspectPositions(game: Game, evals: Evaluation[]): number[] {
  return game.moves.flatMap((move, i) => {
    const change = forColor(evals[i + 1].win, move.color) - forColor(evals[i].win, move.color);
    const isTop = evals[i].lines[0]?.pv[0] === move.uci;
    return change > 0.05 || (isTop && change < -0.05) ? [i] : [];
  });
}

export interface GameReview {
  moves: (MoveReview | undefined)[];
  opening?: { eco: string; name: string };
  /** Present once every position is evaluated. */
  accuracy?: Record<Color, number | undefined>;
}

/** `evals[i]` is the position after `i` plies. Works on partial results while analysis is running. */
export function reviewGame(game: Game, evals: (Evaluation | undefined)[], book: OpeningBook | null): GameReview {
  let opening: GameReview['opening'];
  let bookPly = 0;
  if (book) {
    for (const m of game.moves) {
      const hit = book[positionKey(m.after)];
      if (hit) {
        opening = { eco: hit[0], name: hit[1] };
        bookPly = m.ply;
      }
    }
  }
  const moves = game.moves.map((move, i): MoveReview | undefined => {
    const before = evals[i];
    const after = evals[i + 1];
    if (!before || !after) return undefined;
    const result = reviewMove({
      move, before, after,
      prev: game.moves[i - 1],
      beforePrev: i > 0 ? evals[i - 1] : undefined,
    });
    // Every move up to the last known position is theory, unless it's an outright error.
    if (move.ply <= bookPly && result.loss <= 0.1) result.label = 'book';
    return result;
  });
  const done = evals.length === game.moves.length + 1 && evals.every(Boolean);
  return { moves, opening, accuracy: done ? gameAccuracy(game, moves as MoveReview[]) : undefined };
}
