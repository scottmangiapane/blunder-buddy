import type { ListedGame } from '../core/lookup';
import type { Color } from '../core/types';
import type { Mistake } from '../engine/findMistakes';
import { kept } from './kept';

/** How many of the latest games to look through. */
export const PRACTICE_GAMES = 20;
const MAX_PUZZLES = 100;
/** More than `PRACTICE_GAMES`, so that none is looked through twice. */
const MAX_SEARCHED = 200;

/** A mistake to put right. */
export interface Puzzle extends Mistake {
  id: string;
  pgn: string;
  /** The person's name in the game, and the other player's. */
  player: string;
  opponent: string;
  /** When the game was played, in milliseconds. */
  time: number;
  /** Once it's been tried: whether the first move was a good one. */
  solved?: boolean;
}

interface Practice {
  puzzles: Puzzle[];
  /** The IDs of games already looked through, newest first. */
  searched: string[];
}

export const practice = kept<Practice>('no-takebacks:mistakes', { puzzles: [], searched: [] });

export interface MyGame extends ListedGame {
  me: Color;
}

export const asMine = (games: ListedGame[], player: string) =>
  games.map((game): MyGame => ({ ...game, me: game.black.name.toLowerCase() === player.toLowerCase() ? 'b' : 'w' }));

export const untried = (puzzles: Puzzle[]) => puzzles.filter((p) => p.solved === undefined);

/** Saves what was found in a game, so that it's never looked through again. */
export const addPuzzles = ({ id, pgn, me, white, black, time }: MyGame, mistakes: Mistake[]) =>
  practice.update(({ puzzles, searched }) => {
    const [player, opponent] = (me === 'w' ? [white, black] : [black, white]).map((p) => p.name);
    const added = mistakes.map((m): Puzzle => ({ ...m, id: `${id} ${m.ply}`, pgn, player, opponent, time }));
    return { puzzles: [...puzzles, ...added].slice(-MAX_PUZZLES), searched: [id, ...searched].slice(0, MAX_SEARCHED) };
  });

/** Only the first try counts. */
export const record = (id: string, solved: boolean) =>
  practice.update((all) => ({ ...all, puzzles: all.puzzles.map((p) => (p.id === id ? { ...p, solved: p.solved ?? solved } : p)) }));

/** Brings back the ones that weren't solved. */
export const practiceMissed = () =>
  practice.update((all) => ({ ...all, puzzles: all.puzzles.map((p) => ({ ...p, solved: p.solved || undefined })) }));

/** The clearest one that hasn't been tried. */
export const nextPuzzle = (puzzles: Puzzle[]): Puzzle | undefined => untried(puzzles).sort((a, b) => b.clarity - a.clarity)[0];
