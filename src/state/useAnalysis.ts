import { useEffect, useMemo, useRef, useState } from 'react';
import { moveAccuracy } from '../core/accuracy';
import { classify } from '../core/classify';
import type { Evaluation, MoveReview } from '../core/types';
import { endOf, type Nav } from '../core/variation';
import { checkmateEval, drawEval } from '../core/winrate';
import { createEngines } from '../engine/createEngines';
import type { Engine, Limits } from '../engine/types';

/** Under a second on a laptop: enough to label a move. */
const QUICK: Limits = { nodes: 750_000, multiPv: 3 };
/** Then the position on the board keeps going, to about 20 seconds. It ends to spare the battery. */
const FULL: Limits = { nodes: 20_000_000, multiPv: 3 };
/** The first few depths flash past and are often wrong. */
const MIN_DEPTH = 8;

interface Found {
  evaluation: Evaluation;
  /** The largest search finished here. 0 while the first is running. */
  nodes: number;
}

interface Session {
  engine: Engine | null;
  running: boolean;
  alive: boolean;
}

const fenAt = (startFen: string, nav: Nav, at: number) => (at ? nav.line[at - 1].after : startFen);
const keyOf = (nav: Nav, at: number) => nav.line.slice(0, at).map((m) => m.uci).join(' ');

/**
 * Evaluates the position on the board, going deeper for as long as it's there. Stops and frees the
 * engine whenever `active` is false.
 */
export function useAnalysis(startFen: string, nav: Nav, active: boolean) {
  const [found, setFound] = useState<Record<string, Found>>({});
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const results = useRef<Record<string, Found>>({});
  const wanted = useRef(nav);
  const session = useRef<Session | null>(null);

  useEffect(() => {
    if (!active) return;
    const s: Session = { engine: null, running: false, alive: true };
    session.current = s;
    return () => {
      s.alive = false;
      s.engine?.dispose();
      session.current = null;
    };
  }, [active]);

  useEffect(() => {
    wanted.current = nav;
    const s = session.current;
    if (!active || !s) return;

    /** This position quickly, then the one before it, which the label needs, then this one deeply. */
    const next = () => {
      const now = wanted.current;
      const jobs = [
        { at: now.at, limits: QUICK },
        { at: now.at - 1, limits: QUICK },
        { at: now.at, limits: FULL },
      ];
      const job = jobs.find(({ at, limits }) => at >= 0 && (results.current[keyOf(now, at)]?.nodes ?? 0) < limits.nodes);
      return job && { ...job, nav: now, key: keyOf(now, job.at) };
    };
    const save = (key: string, evaluation: Evaluation, nodes: number) => {
      const old = results.current[key];
      const best = old && old.evaluation.depth > evaluation.depth ? old.evaluation : evaluation;
      results.current = { ...results.current, [key]: { evaluation: best, nodes: Math.max(nodes, old?.nodes ?? 0) } };
      if (s.alive) setFound(results.current);
    };
    const run = async () => {
      s.running = true;
      setError(null);
      try {
        for (let job = next(); job && s.alive; job = next()) {
          const { key, limits, at, nav: from } = job;
          const fen = fenAt(startFen, from, at);
          const turn = fen.split(' ')[1] as 'w' | 'b';
          const end = endOf(fen);
          if (end) {
            save(key, end === 'draw' ? drawEval() : checkmateEval(turn === 'w' ? 'b' : 'w'), Infinity);
            continue;
          }
          s.engine ??= createEngines(1)[0];
          const stale = () => {
            const now = next();
            return now?.key !== key || now.limits !== limits;
          };
          const position = { startFen, moves: from.line.slice(0, at).map((m) => m.uci), turn };
          const result = await s.engine.analyze(position, limits, (evaluation) => {
            if (stale()) s.engine?.stop();
            else if (evaluation.depth >= MIN_DEPTH) save(key, evaluation, 0);
          });
          if (!s.alive) return;
          save(key, result, stale() ? 0 : limits.nodes);
        }
      } catch (e) {
        s.engine?.dispose();
        s.engine = null; // the next move, or trying again, starts a new one
        if (s.alive) setError(e instanceof Error ? e.message : 'Analysis failed.');
      } finally {
        s.running = false;
      }
    };
    if (s.running) s.engine?.stop();
    else void run();
  }, [startFen, nav, active, attempt]);

  const reviews = useMemo(
    () =>
      nav.line.map((move, i): MoveReview | undefined => {
        const at = (n: number) => (n >= 0 ? found[keyOf(nav, n)] : undefined);
        const [before, after] = [at(i), at(i + 1)];
        if (!before?.nodes || !after?.nodes) return undefined; // too early to judge
        const result = classify({
          move,
          before: before.evaluation,
          after: after.evaluation,
          prev: nav.line[i - 1],
          beforePrev: at(i - 1)?.evaluation,
        });
        return { ...result, accuracy: moveAccuracy(result.loss) };
      }),
    [found, nav],
  );
  const here = found[keyOf(nav, nav.at)];
  return {
    evaluation: here?.evaluation,
    searching: !error && (here?.nodes ?? 0) < FULL.nodes,
    reviews,
    error,
    retry: () => setAttempt((n) => n + 1),
  };
}
