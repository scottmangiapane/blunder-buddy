import { fetchSharedPgn, parseShared } from '../core/chesscom';
import { hasPgn, parseGame } from '../core/pgn';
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
 * Saves a game for the review screen, given a PGN or any text with a chess.com game link. Throws PgnError or
 * LookupError with a readable message.
 */
export async function openGame(text: string, player?: string) {
  const shared = hasPgn(text) ? null : parseShared(text);
  const game = parseGame(shared ? await fetchSharedPgn(shared, { named: player, known: knownPlayers(playerCounts()) }) : text);
  if (read<Saved>(KEY)?.pgn === game.pgn) return;
  write(KEY, { pgn: game.pgn, hint: player ?? shared?.linkPlayer });
  write(PLAYERS, countPlayers(playerCounts(), game.headers));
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
