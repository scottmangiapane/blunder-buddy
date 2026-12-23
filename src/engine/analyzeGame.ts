import { suspectPositions } from '../core/classify';
import { turnOf } from '../core/squares';
import type { Evaluation, Game } from '../core/types';
import { endEval } from '../core/winrate';
import type { Engine, Limits } from './types';

export const REVIEW_LIMITS: Limits = { nodes: 250_000, multiPv: 2, fresh: true };
export const DEEP_LIMITS: Limits = { nodes: 2_000_000, multiPv: 2, fresh: true };

/**
 * Evaluates every position not already in `known`, sharing them out between the engines, then
 * searches again, harder, wherever neighbouring evaluations contradict each other.
 */
export async function analyzeGame(
  game: Game,
  engines: Engine[],
  known: (Evaluation | undefined)[],
  onResult: (index: number, evaluation: Evaluation) => void,
): Promise<void> {
  const last = game.moves.length;
  const results = known.slice();
  const report = (i: number, e: Evaluation) => {
    results[i] = e;
    onResult(i, e);
  };
  const queue: number[] = [];
  for (let i = 0; i <= last; i++) {
    if (known[i]) continue;
    if (i === last && game.end) {
      report(i, endEval(game.end, game.moves[last - 1].color));
    } else queue.push(i);
  }
  const uci = game.moves.map((m) => m.uci);
  const search = (indexes: number[], limits: Limits) =>
    Promise.all(
      engines.map(async (engine) => {
        for (let i = indexes.shift(); i !== undefined; i = indexes.shift()) {
          const fen = i ? game.moves[i - 1].after : game.startFen;
          const turn = turnOf(fen);
          report(i, await engine.analyze({ startFen: game.startFen, moves: uci.slice(0, i), turn }, limits));
        }
      }),
    );

  await search(queue, REVIEW_LIMITS);

  // Correcting one position can expose the one before it. Each is retried once, so this ends.
  const retried = new Set<number>();
  for (;;) {
    const suspects = suspectPositions(game, results as Evaluation[]).filter((i) => !retried.has(i));
    if (!suspects.length) return;
    suspects.forEach((i) => retried.add(i));
    await search(suspects, DEEP_LIMITS);
  }
}
