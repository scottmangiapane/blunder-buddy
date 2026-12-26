import { Chess, type Move } from 'chess.js';
import type { Game, GameMove } from './types';

export const toGameMove = ({ color, san, lan, from, to, captured, before, after }: Move, ply: number): GameMove =>
  ({ ply, color, san, uci: lan, from, to, captured, before, after });

export const endingOf = (chess: Chess): Game['end'] =>
  chess.isCheckmate() ? 'checkmate' : chess.isDraw() ? 'draw' : undefined;

/** The first move, which can have comments before it. Strict, so that "Round 1. bob vs amy" isn't a game. */
const FIRST_MOVE = /\b1\s*\.\s*(?:\{[^}]*\}\s*)*(?:[KQRBN]?[a-h]?[1-8]?[x-]?[a-h][1-8]|[O0]-[O0])/;

function findStart(text: string): number {
  const tag = text.search(/\[\s*[A-Za-z]\w*\s+"/);
  return tag >= 0 ? tag : text.search(FIRST_MOVE);
}

export const hasPgn = (text: string) => findStart(text) >= 0;

/** Blanks out comments and header values, which can mention a result, keeping everything else in place. */
const blankText = (pgn: string) =>
  pgn.replace(/\{[^}]*\}|;[^\n]*|"(?:\\.|[^"\\\n])*"/g, (text) => ' '.repeat(text.length));

/** chess.js refuses the escaped quotes that PGN allows in headers. */
const plainQuotes = (pgn: string) => pgn.replace(/^\[.*\]\s*$/gm, (header) => header.replace(/\\"/g, "'"));

/** chess.js refuses a comment between a number and its move, or straight after another comment. */
const plainComments = (pgn: string) =>
  pgn.replace(/"(?:\\.|[^"\\\n])*"|;[^\n]*|\d+\s*\.+\s*(?=\{)|\{[^}]*\}(?:\s*(?:\d+\s*\.+\s*)?\{[^}]*\})*/g, (text) => {
    if (/^\d/.test(text)) return '';
    return text[0] === '{' ? text.replace(/\}[^{}]*\{/g, ' ') : text;
  });

/** Shared text can have a link or message around the PGN, so cut it down to the game. */
function extractPgn(text: string): string {
  const clean = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ').trim();
  const start = findStart(clean);
  if (start < 0) {
    throw new Error('No chess game or position found in that text.');
  }
  const body = clean.slice(start);
  // Only the first game, and nothing after its result.
  const result = blankText(body).match(/(?:^|\s)(1-0|0-1|1\/2-1\/2|\*)(?=\s|$)/);
  return result ? body.slice(0, result.index! + result[0].length) : body;
}

/** Some of these have only legal chess moves, but the engine would judge them by the wrong rules. */
const VARIANT = /^\[\s*Variant\s+"[^"]*(?:960|fischer|crazyhouse|bughouse|atomic|anti|giveaway|suicide|horde|hill|check|racing)/im;

export function parseGame(text: string): Game {
  const pgn = extractPgn(text);
  if (VARIANT.test(pgn)) throw new Error('That game is a chess variant, which can’t be reviewed yet.');
  const chess = new Chess();
  try {
    chess.loadPgn(plainComments(plainQuotes(pgn)));
  } catch {
    throw new Error('Couldn’t read that game. The PGN may be incomplete, or a chess variant.');
  }
  const history = chess.history({ verbose: true });
  if (!history.length) throw new Error('That game has no moves to review.');

  const comments = new Map(chess.getComments().map((c) => [c.fen, c.comment]));
  const headers: Record<string, string> = {};
  for (const [key, value] of Object.entries(chess.getHeaders())) if (value && value !== '?') headers[key] = value;

  return {
    pgn,
    headers,
    startFen: history[0].before,
    moves: history.map((m, i) => ({
      ...toGameMove(m, i + 1),
      clock: comments.get(m.after)?.match(/\[%clk\s+([\d:.]+)\]/)?.[1],
    })),
    end: endingOf(chess),
  };
}

/**
 * Reads `#game=<percent-encoded text>`, where the text is a PGN, a FEN, or text with a game link.
 * The value is always last, so it may contain anything.
 */
export function sharedFromHash(hash: string): string | null {
  const match = hash.match(/^#?game=([\s\S]*)$/);
  if (!match) return null;
  const raw = match[1];
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw; // a stray % means it was never encoded
  }
}
