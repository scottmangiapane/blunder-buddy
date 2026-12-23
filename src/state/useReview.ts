import { useEffect, useMemo, useState } from 'react';
import { messageOf } from '../core/errors';
import { reviewGame } from '../core/classify';
import { loadOpenings, type OpeningBook } from '../core/openings';
import type { Evaluation, Game } from '../core/types';
import { analyzeGame } from '../engine/analyzeGame';
import { createEngines } from '../engine/createEngines';
import type { Engine } from '../engine/types';
import { saveEvals } from './currentGame';

export function useReview(game: Game, saved: Evaluation[]) {
  const total = game.moves.length + 1;
  const [evals, setEvals] = useState<(Evaluation | undefined)[]>(() => Array.from({ length: total }, (_, i) => saved[i]));
  const [book, setBook] = useState<OpeningBook | null>(null);
  const [done, setDone] = useState(() => evals.every(Boolean));
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    loadOpenings().then((b) => active && setBook(b), () => {}); // the review works without names
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (done) return;
    const results = evals.slice();
    let active = true;
    let engines: Engine[] = [];
    const run = async () => {
      engines = createEngines();
      await analyzeGame(game, engines, results, (i, e) => {
        if (!active) return;
        results[i] = e;
        setEvals(results.slice());
      });
      if (!active) return;
      saveEvals(game, results as Evaluation[]);
      setDone(true);
    };
    run()
      .catch((e: unknown) => active && setError(messageOf(e, 'Analysis failed.')))
      .finally(() => engines.forEach((e) => e.dispose()));
    return () => {
      active = false;
      engines.forEach((e) => e.dispose());
    };
    // `evals` and `done` are only read as the starting point.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game, attempt]);

  const review = useMemo(() => reviewGame(game, evals, book), [game, evals, book]);
  const retry = () => {
    setError(null);
    setAttempt((n) => n + 1);
  };
  return { evals, review, progress: done ? 1 : (evals.filter(Boolean).length / total) * 0.95, error, retry };
}
