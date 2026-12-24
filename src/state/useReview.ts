import { useEffect, useMemo, useState } from 'react';
import { gameAccuracy } from '../core/accuracy';
import { messageOf } from '../core/errors';
import { reviewGame } from '../core/classify';
import { loadOpenings, type OpeningBook } from '../core/openings';
import type { Evaluation, Game, MoveReview } from '../core/types';
import { analyzeGame } from '../engine/analyzeGame';
import { createEngines } from '../engine/createEngines';
import type { Engine } from '../engine/types';
import { saveGame } from './currentGame';

/** `active` is false while another page is on top, when nothing should run. */
export function useReview(game: Game, saved: Evaluation[], active: boolean) {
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
    if (!active) return;
    // Another game may have been opened since, and a reload should show this one.
    saveGame(game, done ? (evals as Evaluation[]) : undefined);
    if (done) return;
    const results = evals.slice();
    let running = true;
    let engines: Engine[] = [];
    const run = async () => {
      engines = createEngines();
      await analyzeGame(game, engines, results, (i, e) => {
        if (!running) return;
        results[i] = e;
        setEvals(results.slice());
      });
      if (!running) return;
      saveGame(game, results as Evaluation[]);
      setDone(true);
    };
    run()
      .catch((e: unknown) => running && setError(messageOf(e, 'Analysis failed.')))
      .finally(() => engines.forEach((e) => e.dispose()));
    return () => {
      running = false;
      engines.forEach((e) => e.dispose());
    };
    // `evals` and `done` are only read as the starting point.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game, attempt, active]);

  const review = useMemo(() => reviewGame(game, evals, book), [game, evals, book]);
  // Not as soon as every position has an evaluation, because some are then searched again.
  const accuracy = useMemo(() => (done ? gameAccuracy(game, review.moves as MoveReview[]) : undefined), [done, game, review]);
  const retry = () => {
    setError(null);
    setAttempt((n) => n + 1);
  };
  return { evals, review, accuracy, progress: done ? 1 : (evals.filter(Boolean).length / total) * 0.95, error, retry };
}
