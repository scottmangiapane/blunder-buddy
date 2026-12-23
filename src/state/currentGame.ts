import { fetchSharedPgn, parseShared } from '../core/chesscom';
import { hasPgn, parseGame } from '../core/pgn';
import { checkFen, fenHash, findFen } from '../core/position';
import { countPlayers, knownPlayers, playsBlack, type PlayerCounts } from '../core/players';
import type { Evaluation, Game } from '../core/types';
import { read, write } from './storage';

const KEY = 'blunder-buddy:game:v1';
const PLAYERS = 'blunder-buddy:players';

interface Saved {
  pgn: string;
  evals?: Evaluation[];
  /** A player named by the link or the user, who may be the person using this device. */
  hint?: string;
}

const playerCounts = () => read<PlayerCounts>(PLAYERS) ?? {};

/**
 * Gets the page to open for a PGN, any text with a chess.com game link, or a FEN. Games are saved for
 * the review screen; a position is all in the link. Throws an Error with a readable message.
 */
export async function openShared(text: string, player?: string): Promise<'/review' | `/analyze#${string}`> {
  const shared = hasPgn(text) ? null : parseShared(text);
  if (!shared && !hasPgn(text) && findFen(text)) return `/analyze${fenHash(checkFen(text)) as `#${string}`}`;
  const game = parseGame(shared ? await fetchSharedPgn(shared, { named: player, known: knownPlayers(playerCounts()) }) : text);
  if (read<Saved>(KEY)?.pgn === game.pgn) return '/review';
  write(KEY, { pgn: game.pgn, hint: player ?? shared?.linkPlayer });
  write(PLAYERS, countPlayers(playerCounts(), game.headers));
  return '/review';
}

export function currentGame(): { game: Game; evals: Evaluation[]; flipped: boolean } | null {
  const saved = read<Saved>(KEY);
  if (!saved) return null;
  try {
    const game = parseGame(saved.pgn);
    return { game, evals: saved.evals ?? [], flipped: playsBlack(game.headers, playerCounts(), saved.hint) };
  } catch {
    return null;
  }
}

export const saveEvals = (game: Game, evals: Evaluation[]) => 
  write(KEY, { ...read<Saved>(KEY), pgn: game.pgn, evals });
