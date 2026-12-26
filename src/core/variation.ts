import { Chess } from 'chess.js';
import { endingOf, toGameMove } from './pgn';
import { parseUci } from './squares';
import type { Evaluation, Game, GameMove, Label, Line, MoveReview } from './types';

export interface LegalMove {
  from: string;
  to: string;
  promotes: boolean;
}

export function legalMoves(fen: string): LegalMove[] {
  const seen = new Map<string, LegalMove>();
  for (const m of new Chess(fen).moves({ verbose: true })) {
    seen.set(m.from + m.to, { from: m.from, to: m.to, promotes: !!m.promotion });
  }
  return [...seen.values()];
}

export function makeMove(fen: string, ply: number, from: string, to: string, promotion?: string): GameMove | null {
  try {
    return toGameMove(new Chess(fen).move({ from, to, promotion }), ply);
  } catch {
    return null;
  }
}

export const endOf = (fen: string) => endingOf(new Chess(fen));

/** "5. O-O Qxe5 6. c3", or "5... Qxe5" when Black starts. */
export const formatLine = (moves: GameMove[]) => numbered(moves).join(' ');

/** The same, as one piece of text for each move. */
export function numbered(moves: GameMove[]): string[] {
  return moves.map((m, i) => {
    const number = m.before.split(' ')[5];
    if (m.color === 'w') return `${number}. ${m.san}`;
    return i ? m.san : `${number}... ${m.san}`;
  });
}

/** Turns the start of an engine line into moves. Later ones are less reliable, so it stops at `max`. */
export function lineMoves(fen: string, ply: number, line: Line, max = 6): GameMove[] {
  const moves: GameMove[] = [];
  for (const uci of line.pv.slice(0, max)) {
    const { from, to, promotion } = parseUci(uci);
    const move = makeMove(moves.at(-1)?.after ?? fen, ply + moves.length, from, to, promotion);
    if (!move) break;
    moves.push(move);
  }
  return moves;
}

/** The names of the first moves of an engine line. */
export const lineNames = (fen: string, line: Line, max?: number) => lineMoves(fen, 1, line, max).map((m) => m.san);

const KEY_LABELS: Label[] = ['brilliant', 'great', 'mistake', 'miss', 'blunder'];
export const isKeyMoment = (review?: MoveReview) => !!review && KEY_LABELS.includes(review.label);

/**
 * Where the board is: `ply` moves into the game, then `at` moves into `line`, the moves being
 * tried from there. An empty line means the game itself.
 */
export interface Nav {
  ply: number;
  line: GameMove[];
  at: number;
  slide: { from: string; to: string } | null;
}

export const START: Nav = { ply: 0, line: [], at: 0, slide: null };

const forward = ({ from, to }: GameMove) => ({ from, to });
const backward = ({ from, to }: GameMove) => ({ from: to, to: from });

/** Goes to a point in the game, dropping any line being tried. */
export function jump(nav: Nav, game: Game, target: number): Nav {
  const ply = Math.max(0, Math.min(game.moves.length, target));
  if (nav.at) return { ply, line: [], at: 0, slide: null };
  if (ply === nav.ply) return nav.line.length ? { ...nav, line: [], slide: null } : nav;
  const slide =
    ply === nav.ply + 1 ? forward(game.moves[ply - 1]) : ply === nav.ply - 1 ? backward(game.moves[ply]) : null;
  return { ply, line: [], at: 0, slide };
}

export function step(nav: Nav, game: Game, by: 1 | -1): Nav {
  if (!nav.at) return jump(nav, game, nav.ply + by);
  if (by === 1) {
    return nav.at < nav.line.length ? { ...nav, at: nav.at + 1, slide: forward(nav.line[nav.at]) } : nav;
  }
  const slide = backward(nav.line[nav.at - 1]);
  return nav.at > 1 ? { ...nav, at: nav.at - 1, slide } : { ply: nav.ply, line: [], at: 0, slide };
}

/** Goes to a point in the line, keeping the moves after it. */
export function walk(nav: Nav, target: number): Nav {
  const at = Math.max(0, Math.min(nav.line.length, target));
  if (at === nav.at) return nav;
  const slide = at === nav.at + 1 ? forward(nav.line[at - 1]) : at === nav.at - 1 ? backward(nav.line[at]) : null;
  return { ...nav, at, slide };
}

/** Gets ready to play `moves` from here, or instead of the last move if that's `replaces`. */
export function branch(nav: Nav, moves: GameMove[], replaces: GameMove | null): Nav {
  const back = replaces ? 1 : 0;
  const slide = replaces && backward(replaces);
  if (!nav.at) return { ply: nav.ply - back, line: moves, at: 0, slide };
  const kept = nav.line.slice(0, nav.at - back);
  return { ply: nav.ply, line: [...kept, ...moves], at: kept.length, slide };
}

/** Plays a move from the current position. Following the game's own move just moves along it. */
export function play(nav: Nav, game: Game, move: GameMove, animate: boolean): Nav {
  const slide = animate ? forward(move) : null;
  if (!nav.at && game.moves[nav.ply]?.uci === move.uci) return { ply: nav.ply + 1, line: [], at: 0, slide };
  if (nav.line[nav.at]?.uci === move.uci) return { ...nav, at: nav.at + 1, slide };
  return { ...nav, line: [...nav.line.slice(0, nav.at), move], at: nav.at + 1, slide };
}

/** What's already known of the position after a move, if it starts one of the lines found before it. */
export function evaluationAfter({ depth, lines }: Evaluation, uci: string): Evaluation | undefined {
  const line = lines.find(({ pv }) => pv[0] === uci);
  if (!line) return undefined;
  const rest = line.pv.slice(1);
  return { score: line.score, win: line.win, depth, lines: rest.length ? [{ ...line, pv: rest }] : [] };
}

/** The engine's choice instead of this move, or undefined if it was this move or isn't known. */
export function betterMove(move: GameMove, before?: Evaluation): Line | undefined {
  const top = before?.lines[0];
  return top && top.pv[0] !== move.uci ? top : undefined;
}
