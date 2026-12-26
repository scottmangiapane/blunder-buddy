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
  /** Whether the first try was right. An inaccuracy isn't counted as a try. */
  solved?: boolean;
  /** It was solved in the end, or the answer was shown. */
  done?: boolean;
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

export const unfinished = (puzzles: Puzzle[]) => puzzles.filter((p) => !p.done);

/** Saves what was found in a game, so that it's never looked through again. */
export const addPuzzles = ({ id, pgn, me, white, black, time }: MyGame, mistakes: Mistake[]) =>
  practice.update(({ puzzles, searched }) => {
    const [player, opponent] = (me === 'w' ? [white, black] : [black, white]).map((p) => p.name);
    const added = mistakes.map((m): Puzzle => ({ ...m, id: `${id} ${m.ply}`, pgn, player, opponent, time }));
    return { puzzles: [...puzzles, ...added].slice(-MAX_PUZZLES), searched: [id, ...searched].slice(0, MAX_SEARCHED) };
  });

/** Saves a try, or with `done`, that the answer was shown. Only the first counts, but it isn't done until it's solved. */
export const record = (id: string, solved: boolean, done = solved) =>
  practice.update((all) => ({
    ...all,
    puzzles: all.puzzles.map((p) => (p.id === id ? { ...p, solved: p.solved ?? solved, done: p.done || done } : p)),
  }));

/** Brings back the ones that weren't solved on the first try. */
export const practiceMissed = () =>
  practice.update((all) => ({ ...all, puzzles: all.puzzles.map((p) => (p.solved === false ? { ...p, solved: undefined, done: undefined } : p)) }));

/** One that was left before it was solved, or else the clearest. */
export const nextPuzzle = (puzzles: Puzzle[]): Puzzle | undefined =>
  unfinished(puzzles).sort((a, b) => Number(b.solved === false) - Number(a.solved === false) || b.clarity - a.clarity)[0];
