import { describe, expect, it } from 'vitest';
import { START_FEN } from '../src/core/position';
import type { Evaluation } from '../src/core/types';
import { type Job, type Results, Searcher } from '../src/engine/Searcher';
import type { Engine } from '../src/engine/types';

const evaluation = (depth: number): Evaluation => ({ score: { type: 'cp', value: 0 }, win: 0.5, depth, lines: [] });
const job = (key: string, nodes = 100, fen = START_FEN): Job => ({
  key, fen, position: { startFen: fen, moves: [], turn: 'w' }, limits: { nodes, multiPv: 2 },
});
const settle = () => new Promise((resolve) => setTimeout(resolve));

/** Engines whose searches end only when told to. */
function setup() {
  const log: string[] = [];
  const errors: unknown[] = [];
  let results: Results = {};
  let search: { update: (e: Evaluation) => void; finish: (e: Evaluation) => void; fail: (e: Error) => void };
  const createEngine = (): Engine => {
    log.push('start');
    return {
      analyze: (_, limits, onUpdate) =>
        new Promise((finish, fail) => {
          log.push(`search ${limits.nodes}`);
          search = { update: (e) => onUpdate?.(e), finish, fail };
        }),
      stop: () => {
        log.push('stop');
        search.finish(evaluation(9));
      },
      dispose: () => log.push('dispose'),
    };
  };
  const searcher = new Searcher({}, createEngine, { onResults: (r) => (results = r), onError: (e) => errors.push(e) });
  return { searcher, log, errors, results: () => results, search: () => search };
}

describe('Searcher', () => {
  it('works through the list with one engine, then goes back deeper', async () => {
    const t = setup();
    t.searcher.want([job('a'), job('b'), job('a', 900)]);
    for (const depth of [10, 11, 20]) {
      t.search().finish(evaluation(depth));
      await settle();
    }
    expect(t.log).toEqual(['start', 'search 100', 'search 100', 'search 900']);
    expect(t.results()).toEqual({
      // Moves are still graded by the first search.
      a: { evaluation: evaluation(20), graded: evaluation(10), nodes: 900 },
      b: { evaluation: evaluation(11), graded: evaluation(11), nodes: 100 },
    });
  });

  it('cuts short a search that is no longer first, and returns to it later', async () => {
    const t = setup();
    t.searcher.want([job('a')]);
    t.searcher.want([job('b'), job('a')]);
    await settle();
    expect(t.log).toEqual(['start', 'search 100', 'stop', 'search 100']);
    expect(t.results().a).toMatchObject({ nodes: 0, graded: undefined });
    t.search().finish(evaluation(12));
    await settle();
    t.search().finish(evaluation(12));
    await settle();
    expect([t.results().a.nodes, t.results().b.nodes]).toEqual([100, 100]);
  });

  it('leaves a search running if it is still first', () => {
    const t = setup();
    t.searcher.want([job('a')]);
    t.searcher.want([job('a'), job('b')]);
    expect(t.log).toEqual(['start', 'search 100']);
  });

  it('shows deeper results as they come, but not shallow ones', () => {
    const t = setup();
    t.searcher.want([job('a')]);
    t.search().update(evaluation(3));
    expect(t.results()).toEqual({});
    t.search().update(evaluation(9));
    expect(t.results().a).toEqual({ evaluation: evaluation(9), graded: undefined, nodes: 0 });
  });

  it('needs no engine when the game is over', () => {
    const t = setup();
    t.searcher.want([job('mate', 100, 'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3')]);
    expect(t.log).toEqual([]);
    expect(t.results().mate.evaluation.win).toBe(0);
  });

  it('starts a new engine after a failure', async () => {
    const t = setup();
    t.searcher.want([job('a')]);
    t.search().fail(new Error('crashed'));
    await settle();
    expect(t.errors).toEqual([null, new Error('crashed')]);
    t.searcher.want([job('a')]);
    expect(t.log).toEqual(['start', 'search 100', 'dispose', 'start', 'search 100']);
    expect(t.errors.at(-1)).toBeNull();
  });

  it('says nothing after being disposed', async () => {
    const t = setup();
    t.searcher.want([job('a')]);
    t.searcher.dispose();
    t.search().fail(new Error('gone'));
    await settle();
    expect(t.errors).toEqual([null]);
    expect(t.results()).toEqual({});
  });
});
