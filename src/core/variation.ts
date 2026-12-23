import { Chess } from 'chess.js';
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
    const m = new Chess(fen).move({ from, to, promotion });
    return {
      ply, color: m.color, san: m.san, uci: m.lan, from: m.from, to: m.to,
      captured: m.captured, before: m.before, after: m.after,
    };
  } catch {
    return null;
  }
}

export function endOf(fen: string): Game['end'] {
  const chess = new Chess(fen);
  return chess.isCheckmate() ? 'checkmate' : chess.isDraw() ? 'draw' : undefined;
}

/** "5. O-O Qxe5 6. c3", or "5... Qxe5" when Black starts. */
export function formatLine(moves: GameMove[]): string {
  return moves
    .map((m, i) => {
      const number = m.before.split(' ')[5];
      if (m.color === 'w') return `${number}. ${m.san}`;
      return i ? m.san : `${number}... ${m.san}`;
    })
    .join(' ');
}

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
  if (ply === nav.ply) return nav;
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

/** Plays a move from the current position. Following the game's own move just moves along it. */
export function play(nav: Nav, game: Game, move: GameMove, animate: boolean): Nav {
  const slide = animate ? forward(move) : null;
  if (!nav.at && game.moves[nav.ply]?.uci === move.uci) return { ...nav, ply: nav.ply + 1, slide };
  if (nav.line[nav.at]?.uci === move.uci) return { ...nav, at: nav.at + 1, slide };
  return { ...nav, line: [...nav.line.slice(0, nav.at), move], at: nav.at + 1, slide };
}

/** The engine's choice instead of this move, or undefined if it was this move or isn't known. */
export function betterMove(move: GameMove, before?: Evaluation): Line | undefined {
  const top = before?.lines[0];
  return top && top.pv[0] !== move.uci ? top : undefined;
}
