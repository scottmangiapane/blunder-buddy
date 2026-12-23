import { useEffect, useRef, useState } from 'react';
import { classify } from '../core/classify';
import type { Evaluation, Game, MoveReview } from '../core/types';
import { moveAccuracy } from '../core/accuracy';
import { endOf, type Nav } from '../core/variation';
import { checkmateEval, drawEval } from '../core/winrate';
import { createEngines } from '../engine/createEngines';
import type { Engine, Limits } from '../engine/types';

/** About a second on a laptop: one position at a time, so it can go deeper than the quick pass. */
const LINE_LIMITS: Limits = { nodes: 750_000, multiPv: 2 };

const keyOf = (nav: Nav, at: number) => [nav.ply, ...nav.line.slice(0, at).map((m) => m.uci)].join(' ');

/** Evaluates the moves being tried, with one engine that starts the first time it's needed. */
export function useLine(game: Game, evals: (Evaluation | undefined)[], nav: Nav) {
  const [known, setKnown] = useState<Record<string, Evaluation>>({});
  const [error, setError] = useState(false);
  const worker = useRef({
    engine: null as Engine | null,
    results: {} as Record<string, Evaluation>,
    wanted: null as Nav | null,
    running: false,
    alive: true,
  });

  useEffect(() => {
    const w = worker.current;
    w.alive = true;
    return () => {
      w.alive = false;
      w.engine?.dispose();
      w.engine = null;
    };
  }, []);

  useEffect(() => {
    const w = worker.current;
    w.wanted = nav.at ? nav : null;
    if (!nav.at || w.running) return;

    /** The position on the board first, then any earlier ones skipped by moving quickly. */
    const next = () => {
      const { wanted } = w;
      if (!wanted) return null;
      for (let at = wanted.at; at > 0; at--) {
        if (!w.results[keyOf(wanted, at)]) return { nav: wanted, at };
      }
      return null;
    };
    const run = async () => {
      w.running = true;
      setError(false);
      try {
        for (let job = next(); job && w.alive; job = next()) {
          const { nav: from, at } = job;
          const move = from.line[at - 1];
          const end = endOf(move.after);
          let result: Evaluation;
          if (end) {
            result = end === 'draw' ? drawEval() : checkmateEval(move.color);
          } else {
            w.engine ??= createEngines(1)[0];
            const moves = [...game.moves.slice(0, from.ply), ...from.line.slice(0, at)].map((m) => m.uci);
            const turn = move.color === 'w' ? 'b' : 'w';
            result = await w.engine.analyze({ startFen: game.startFen, moves, turn }, LINE_LIMITS);
          }
          w.results = { ...w.results, [keyOf(from, at)]: result };
          if (w.alive) setKnown(w.results);
        }
      } catch {
        w.engine?.dispose();
        w.engine = null; // the next move tried starts a new one
        if (w.alive) setError(true);
      } finally {
        w.running = false;
      }
    };
    void run();
  }, [game, nav]);

  if (!nav.at) return null;
  const at = (n: number) => (n > 0 ? known[keyOf(nav, n)] : evals[nav.ply + n]);
  const moveAt = (n: number) => (n > 0 ? nav.line[n - 1] : game.moves[nav.ply + n - 1]);
  const move = nav.line[nav.at - 1];
  const before = at(nav.at - 1);
  const after = at(nav.at);
  let review: MoveReview | undefined;
  if (before && after) {
    const result = classify({ move, before, after, prev: moveAt(nav.at - 1), beforePrev: at(nav.at - 2) });
    review = { ...result, accuracy: moveAccuracy(result.loss) };
  }
  return { move, before, after, review, error };
}
