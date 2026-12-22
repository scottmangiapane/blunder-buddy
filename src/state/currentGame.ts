import { parseGame } from '../core/pgn';
import type { Evaluation, Game } from '../core/types';
import { read, write } from './storage';

const KEY = 'blunder-buddy:game:v1';
const ME = 'blunder-buddy:me';

interface Saved {
  pgn: string;
  evals?: Evaluation[];
}

/** Validates and saves a game for the review screen. Throws PgnError with a readable message. */
export function openGame(text: string) {
  const { pgn } = parseGame(text);
  if (read<Saved>(KEY)?.pgn !== pgn) write(KEY, { pgn });
}

export function currentGame(): { game: Game; evals: Evaluation[] } | null {
  const saved = read<Saved>(KEY);
  if (!saved) return null;
  try {
    return { game: parseGame(saved.pgn), evals: saved.evals ?? [] };
  } catch {
    return null;
  }
}

export const saveEvals = (game: Game, evals: Evaluation[]) => write(KEY, { pgn: game.pgn, evals });

/** The last player put at the bottom of the board, so their next game opens the right way up. */
export const rememberMe = (name?: string) => name && write(ME, name);
export const playsBlack = (game: Game) => {
  const me = read<string>(ME);
  return !!me && game.headers.Black === me && game.headers.White !== me;
};
