import { useEffect, useState } from 'react';
import { messageOf } from '../core/errors';
import { parseGame } from '../core/pgn';
import type { Game } from '../core/types';
import { createEngines } from '../engine/createEngines';
import { findMistakes } from '../engine/findMistakes';
import type { Engine } from '../engine/types';
import { useKept } from './kept';
import { addPuzzles, practice, unfinished, type MyGame } from './practice';

/** More would finish sooner, but heat the phone and slow down everything else. */
const ENGINES = 2;

/** Null if it can't be read, and then there's nothing to find in it. */
function readGame(pgn: string): Game | null {
  try {
    return parseGame(pgn);
  } catch {
    return null;
  }
}

/**
 * Looks for mistakes in someone's games while `active`, saving them as it goes. It stops early once there are
 * `enough` to try. `games` has to stay the same list between renders.
 */
export function usePuzzleSearch(games: MyGame[] | undefined, active: boolean, enough = Infinity) {
  const { searched } = useKept(practice);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!active || !games) return;
    let running = true;
    let engines: Engine[] = [];
    const run = async () => {
      for (const mine of games) {
        const { puzzles, searched } = practice.get();
        if (searched.includes(mine.id)) continue;
        if (unfinished(puzzles).length >= enough) return;
        const game = readGame(mine.pgn);
        if (game && !engines.length) engines = createEngines(ENGINES);
        const mistakes = game ? await findMistakes(game, mine.me, engines) : [];
        if (!running) return;
        addPuzzles(mine, mistakes);
      }
    };
    run()
      .catch((e: unknown) => running && setError(messageOf(e, 'Couldn’t look through your games.')))
      .finally(() => engines.forEach((e) => e.dispose()));
    return () => {
      running = false;
      engines.forEach((e) => e.dispose());
    };
  }, [games, active, enough, attempt]);

  const retry = () => {
    setError(null);
    setAttempt((n) => n + 1);
  };
  return { done: games?.filter(({ id }) => searched.includes(id)).length ?? 0, error, retry };
}
