import { Chess } from 'chess.js';
import type { Color } from './types';

export class PositionError extends Error {}

/** A position being set up, which may not be legal yet. */
export interface Setup {
  /** By square, as color then type: { e1: 'wk' }. */
  pieces: Record<string, string>;
  turn: Color;
  /** Rights asked for, some of "KQkq". Only those the pieces allow end up in the FEN. */
  castling: string;
  enPassant: string;
  halfmoves: number;
  fullmoves: number;
}

const FILES = 'abcdefgh';
export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export const EMPTY: Setup = { pieces: {}, turn: 'w', castling: '', enPassant: '-', halfmoves: 0, fullmoves: 1 };

/** The fields after the board are optional, and links separate them with "_" or "+". */
const GAP = '[\\s_+]+';
const FEN = new RegExp(
  '((?:[pnbrqkPNBRQK1-8]+/){7}[pnbrqkPNBRQK1-8]+)' +
    `(?:${GAP}([wb])(?![a-zA-Z0-9])(?:${GAP}(-|[KQkq]{1,4})(?:${GAP}(-|[a-h][36])(?:${GAP}(\\d+)${GAP}(\\d+))?)?)?)?`,
);

/** Finds a FEN anywhere in some text, such as an analysis board link. */
export function findFen(text: string): string | null {
  let plain = text;
  try {
    plain = decodeURIComponent(text);
  } catch {
    // a stray % means it was never encoded
  }
  const m = plain.match(FEN);
  return m && [m[1], m[2] ?? 'w', m[3] ?? '-', m[4] ?? '-', m[5] ?? '0', m[6] ?? '1'].join(' ');
}

export function parseSetup(fen: string): Setup {
  const [board, turn, castling, enPassant, halfmoves, fullmoves] = fen.split(' ');
  const pieces: Setup['pieces'] = {};
  board.split('/').forEach((row, r) => {
    let file = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) file += Number(ch);
      else {
        const type = ch.toLowerCase();
        pieces[`${FILES[file++]}${8 - r}`] = (ch === type ? 'b' : 'w') + type;
      }
    }
    if (file !== 8) throw new PositionError(`That FEN is broken: rank ${8 - r} doesn’t have 8 squares.`);
  });
  return {
    pieces,
    turn: turn === 'b' ? 'b' : 'w',
    castling: castling === '-' ? '' : castling,
    enPassant,
    halfmoves: Number(halfmoves),
    fullmoves: Math.max(1, Number(fullmoves)),
  };
}

/** The castling rights that the kings and rooks still allow. */
export function possibleCastling(pieces: Setup['pieces']): string {
  const homes: [string, string, string, string][] = [
    ['K', 'w', 'e1', 'h1'], ['Q', 'w', 'e1', 'a1'], ['k', 'b', 'e8', 'h8'], ['q', 'b', 'e8', 'a8'],
  ];
  return homes
    .filter(([, side, king, rook]) => pieces[king] === `${side}k` && pieces[rook] === `${side}r`)
    .map(([right]) => right)
    .join('');
}

/** Only if the pawn could really have just moved two squares. */
function possibleEnPassant({ pieces, turn, enPassant }: Setup): string {
  const [file, rank] = enPassant;
  const [target, pawnRank, homeRank, pawn] = turn === 'w' ? ['6', '5', '7', 'bp'] : ['3', '4', '2', 'wp'];
  const fits = rank === target && pieces[file + pawnRank] === pawn && !pieces[enPassant] && !pieces[file + homeRank];
  return fits ? enPassant : '-';
}

export function toFen(setup: Setup): string {
  const board = Array.from({ length: 8 }, (_, r) =>
    [...FILES]
      .map((file) => {
        const piece = setup.pieces[`${file}${8 - r}`];
        if (!piece) return '1';
        return piece[0] === 'w' ? piece[1].toUpperCase() : piece[1];
      })
      .join('')
      .replace(/1+/g, (run) => String(run.length)),
  ).join('/');
  const castling = [...possibleCastling(setup.pieces)].filter((c) => setup.castling.includes(c)).join('') || '-';
  return [board, setup.turn, castling, possibleEnPassant(setup), setup.halfmoves, setup.fullmoves].join(' ');
}

const NAMES: Record<Color, string> = { w: 'White', b: 'Black' };

/** Why a position can't be analyzed, or null. The engine can crash on impossible ones. */
export function problemWith(setup: Setup): string | null {
  const all = Object.values(setup.pieces);
  for (const side of ['w', 'b'] as const) {
    const count = (piece: string) => all.filter((p) => p === side + piece).length;
    if (!count('k')) return `${NAMES[side]} needs a king.`;
    if (count('k') > 1) return `${NAMES[side]} can only have one king.`;
    if (count('p') > 8) return `${NAMES[side]} can’t have more than 8 pawns.`;
    if (all.filter((p) => p[0] === side).length > 16) return `${NAMES[side]} can’t have more than 16 pieces.`;
  }
  if (Object.entries(setup.pieces).some(([square, piece]) => piece[1] === 'p' && /[18]/.test(square[1]))) {
    return 'Pawns can’t be on the first or last rank.';
  }
  const waiting: Color = setup.turn === 'w' ? 'b' : 'w';
  try {
    if (new Chess(toFen({ ...setup, turn: waiting })).inCheck()) {
      return `${NAMES[waiting]} is in check, so it can’t be ${NAMES[setup.turn]}’s turn.`;
    }
    new Chess(toFen(setup));
  } catch {
    return 'That position isn’t possible.';
  }
  return null;
}

/** Cleans up a FEN and makes sure it can be analyzed. Throws PositionError with a readable message. */
export function checkFen(text: string): string {
  const fen = findFen(text);
  if (!fen) throw new PositionError('No chess position found.');
  const setup = parseSetup(fen);
  const problem = problemWith(setup);
  if (problem) throw new PositionError(problem);
  return toFen(setup);
}

/** Puts a piece on a square, or clears it. A second king replaces the first. */
export function place(setup: Setup, square: string, piece: string | null): Setup {
  const pieces = Object.fromEntries(
    Object.entries(setup.pieces).filter(([at, p]) => at !== square && !(piece?.[1] === 'k' && p === piece)),
  );
  if (piece) pieces[square] = piece;
  return { ...setup, pieces };
}

/** Moves a piece anywhere, or off the board. */
export function relocate(setup: Setup, from: string, to: string | null): Setup {
  const piece = setup.pieces[from];
  if (!piece || from === to) return setup;
  const lifted = place(setup, from, null);
  return to ? place(lifted, to, piece) : lifted;
}

/** Turns the whole board a quarter clockwise, for one that was read from the wrong side. */
export function rotate(setup: Setup): Setup {
  const turned = (square: string) => `${FILES[Number(square[1]) - 1]}${8 - FILES.indexOf(square[0])}`;
  const pieces = Object.fromEntries(Object.entries(setup.pieces).map(([square, piece]) => [turned(square), piece]));
  return { ...setup, pieces, castling: '', enPassant: '-' };
}

/** Spaces would be percent-encoded in a link. */
export const fenHash = (fen: string) => `#fen=${fen.replace(/ /g, '_')}`;
