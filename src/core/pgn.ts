import { Chess } from 'chess.js';
import type { Game } from './types';

export class PgnError extends Error {}

/** Shared text can have a link or message around the PGN, so cut it down to the game. */
export function extractPgn(text: string): string {
  const clean = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ').trim();
  const tag = clean.search(/\[\s*[A-Za-z]\w*\s+"/);
  const start = tag >= 0 ? tag : clean.search(/\b1\s*\.\s*[a-hKQRBNO]/);
  if (start < 0) {
    if (/https?:\/\//.test(clean)) {
      throw new PgnError('That’s a link, not a game. In chess.com, choose the PGN option when sharing.');
    }
    throw new PgnError('No chess game found in that text.');
  }
  const body = clean.slice(start);
  // Only the first game, and nothing after its result.
  const result = body.match(/(?:^|\s)(1-0|0-1|1\/2-1\/2|\*)(?=\s|$)/);
  return result ? body.slice(0, result.index! + result[0].length) : body;
}

export function parseGame(text: string): Game {
  const pgn = extractPgn(text);
  const chess = new Chess();
  try {
    chess.loadPgn(pgn);
  } catch {
    throw new PgnError('Couldn’t read that game. The PGN may be incomplete, or a chess variant.');
  }
  const history = chess.history({ verbose: true });
  if (!history.length) throw new PgnError('That game has no moves to review.');

  const comments = new Map(chess.getComments().map((c) => [c.fen, c.comment]));
  const headers: Record<string, string> = {};
  for (const [key, value] of Object.entries(chess.getHeaders())) if (value && value !== '?') headers[key] = value;

  return {
    pgn,
    headers,
    startFen: history[0].before,
    moves: history.map((m, i) => ({
      ply: i + 1,
      color: m.color,
      san: m.san,
      uci: m.lan,
      from: m.from,
      to: m.to,
      captured: m.captured,
      before: m.before,
      after: m.after,
      clock: comments.get(m.after)?.match(/\[%clk\s+([\d:.]+)\]/)?.[1],
    })),
    end: chess.isCheckmate() ? 'checkmate' : chess.isDraw() ? 'draw' : undefined,
  };
}

/** Reads `#pgn=<percent-encoded PGN>`. The PGN is always last, so it may contain anything. */
export function pgnFromHash(hash: string): string | null {
  const at = hash.indexOf('pgn=');
  if (at < 0) return null;
  const raw = hash.slice(at + 4);
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw; // a stray % means it was never encoded
  }
}

export function pvToSan(fen: string, pv: string[], max = 6): string[] {
  const chess = new Chess(fen);
  const out: string[] = [];
  for (const uci of pv.slice(0, max)) {
    try {
      out.push(chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san);
    } catch {
      break;
    }
  }
  return out;
}
