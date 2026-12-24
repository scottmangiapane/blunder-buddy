import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { reviewMove } from '../core/classify';
import { messageOf } from '../core/errors';
import { turnOf } from '../core/squares';
import type { Evaluation, Game, MoveReview } from '../core/types';
import type { Nav } from '../core/variation';
import { createEngines } from '../engine/createEngines';
import { type Job, type Results, Searcher } from '../engine/Searcher';
import type { Limits } from '../engine/types';

/** About a second on a laptop: enough to label a move. */
const QUICK_NODES = 750_000;
/** Then the position on the board keeps going, to about 20 seconds. It ends to spare the battery. */
const FULL_NODES = 20_000_000;

interface Options {
  /** The game's own evaluations, by ply. */
  evals?: (Evaluation | undefined)[];
  /** Keep going deeper on the position on the board, and find 3 moves there instead of 2. */
  deep?: boolean;
  /** When false, the engine is stopped and freed. */
  active?: boolean;
}

/** Evaluates and labels the moves being tried, starting from any point in a game. */
export function useVariation(game: Game, nav: Nav, { evals, deep = false, active = true }: Options) {
  const [found, setFound] = useState<Results>({});
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const latest = useRef<Results>({});
  const searcher = useRef<Searcher | null>(null);

  const { ply, line, at } = nav;
  /** Every position from the start of the line, and what gets there from the start of the game. */
  const path = useMemo(() => {
    const before = game.moves.slice(0, ply);
    return [...Array(line.length + 1).keys()].map((n) => {
      const moves = [...before, ...line.slice(0, n)];
      const uci = moves.map((m) => m.uci);
      return { key: uci.join(' '), fen: moves.at(-1)?.after ?? game.startFen, uci };
    });
  }, [game, ply, line]);

  useEffect(() => {
    if (!active) return;
    const s = new Searcher(latest.current, () => createEngines(1)[0], {
      onResults: (results) => {
        latest.current = results;
        setFound(results);
      },
      onError: (e) => setError(e === null ? null : messageOf(e, 'Analysis failed.')),
    });
    searcher.current = s;
    return () => {
      s.dispose();
      searcher.current = null;
    };
  }, [active]);

  useEffect(() => {
    const job = (n: number, nodes: number): Job => {
      const { key, fen, uci } = path[n];
      const limits: Limits = { nodes, multiPv: deep ? 3 : 2, fresh: nodes === QUICK_NODES };
      return { key, fen, position: { startFen: game.startFen, moves: uci, turn: turnOf(fen) }, limits };
    };
    // The position on the board, then those before it that labels need, then the board's again but deeper.
    const quick = deep ? [at, at - 1, at - 2].filter((n) => n >= 0) : Array.from({ length: at }, (_, i) => at - i);
    searcher.current?.want([...quick.map((n) => job(n, QUICK_NODES)), ...(deep ? [job(at, FULL_NODES)] : [])]);
  }, [game, path, at, deep, active, attempt]);

  // Positions up to the start of the line can come from the game's own review.
  const known = useCallback((n: number) => (n <= 0 ? evals?.[ply + n] : undefined), [evals, ply]);
  const reviews = useMemo(
    () =>
      line.map((move, i): MoveReview | undefined => {
        const done = (n: number) => known(n) ?? found[path[n]?.key]?.graded;
        const [before, after] = [done(i), done(i + 1)];
        const beforePrev = done(i - 1);
        // Without the one before that, a miss would first show as something else.
        if (!before || !after || (i && !beforePrev)) return undefined;
        return reviewMove({ move, before, after, prev: line[i - 1] ?? game.moves[ply - 1], beforePrev });
      }),
    [game, known, found, path, ply, line],
  );

  return {
    evaluation: known(at) ?? found[path[at].key]?.evaluation,
    /** What the move to the position on the board was graded against. */
    before: at ? known(at - 1) ?? found[path[at - 1].key]?.graded : undefined,
    /** Of every move in the line, once known. */
    reviews,
    searching: deep && !error && (found[path[at].key]?.nodes ?? 0) < FULL_NODES,
    error,
    retry: () => setAttempt((n) => n + 1),
  };
}
