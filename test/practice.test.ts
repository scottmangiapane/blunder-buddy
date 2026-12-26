import { beforeEach, describe, expect, it, vi } from 'vitest';
import { parseGame } from '../src/core/pgn';
import type { Evaluation } from '../src/core/types';
import { evaluationAfter } from '../src/core/variation';
import { findMistakes, type Mistake } from '../src/engine/findMistakes';
import type { Engine } from '../src/engine/types';
import { addPuzzles, asMine, nextPuzzle, practice, practiceMissed, record } from '../src/state/practice';

const kept = vi.hoisted(() => new Map<string, string>());
vi.mock('../src/state/storage', () => ({
  read: (key: string) => JSON.parse(kept.get(key) ?? 'null') as unknown,
  write: (key: string, value: unknown) => !!kept.set(key, JSON.stringify(value)),
  onOtherTab: () => {},
}));

/** Lines from [move, White's expected score], best first for whoever moves. */
const position = (...lines: [string, number][]): Evaluation => {
  const all = lines.map(([uci, win]) => ({ score: { type: 'cp' as const, value: 0 }, win, pv: [uci, 'a7a6'] }));
  return { score: all[0].score, win: all[0].win, depth: 10, lines: all };
};
const game = parseGame('1. e4 e5 2. Nf3 Nc6 3. Bc4 Nd4 4. Nxe5 Qg5 *');

/** Says every position is level, except after these numbers of moves. */
const engine = (special: Record<number, Evaluation>): Engine => ({
  analyze: async ({ moves }) => special[moves.length] ?? position(['h2h3', 0.5]),
  stop: () => {},
  dispose: () => {},
});
const find = (special: Record<number, Evaluation>, engines = 1) =>
  findMistakes(game, 'w', Array.from({ length: engines }, () => engine(special)));

describe('findMistakes', () => {
  // White's fourth move, 4. Nxe5, comes after 6 others.
  const after = position(['d8g5', 0.3]);
  it('finds a move that threw something away, when there was something clearly better', async () => {
    const before = position(['f3d4', 0.6], ['c2c3', 0.57], ['e1g1', 0.4]);
    const mistakes = await find({ 6: before, 7: after }, 2);
    expect(mistakes).toEqual([{ ply: 6, before, after, clarity: expect.closeTo(0.2) }]);
  });
  it.each([
    ['many other moves were fine', position(['f3d4', 0.6], ['c2c3', 0.57], ['e1g1', 0.52]), after],
    ['it was already lost', position(['f3d4', 0.3], ['c2c3', 0.1], ['e1g1', 0.1]), position(['d8g5', 0.1])],
    ['it was still winning', position(['f3d4', 0.99], ['c2c3', 0.7], ['e1g1', 0.7]), position(['d8g5', 0.85])],
    ['nothing else could be played', position(['f3d4', 0.6]), after],
  ])('leaves out a mistake when %s', async (_, before, after) => {
    expect(await find({ 6: before, 7: after })).toEqual([]);
  });
});

it('knows the position after a line’s first move', () => {
  const before = position(['f3d4', 0.6], ['c2c3', 0.57]);
  expect(evaluationAfter(before, 'c2c3')).toMatchObject({ win: 0.57, lines: [{ win: 0.57, pv: ['a7a6'] }] });
  expect(evaluationAfter(before, 'h2h3')).toBeUndefined();
});

describe('puzzles', () => {
  const [mine] = asMine([{ id: 'g', white: { name: 'Ann' }, black: { name: 'Bob' }, result: '1-0', speed: 'blitz', time: 1, pgn: 'pgn' }], 'bob');
  const mistake = (ply: number, clarity: number): Mistake => ({ ply, clarity, before: position(['a2a3', 0.5]), after: position(['a7a6', 0.5]) });
  beforeEach(() => practice.update(() => ({ puzzles: [], searched: [] })));

  it('start with the clearest, and know who played whom', () => {
    addPuzzles(mine, [mistake(5, 0.1), mistake(9, 0.4)]);
    const { puzzles, searched } = practice.get();
    expect(searched).toEqual(['g']);
    expect(nextPuzzle(puzzles)).toMatchObject({ ply: 9, player: 'Bob', opponent: 'Ann' });
  });
  it('count only the first try, and bring back the ones that were missed', () => {
    addPuzzles(mine, [mistake(5, 0.1), mistake(9, 0.4)]);
    record('g 5', false);
    expect(nextPuzzle(practice.get().puzzles)?.ply).toBe(5); // it was left unsolved
    record('g 5', true);
    record('g 9', true);
    expect(practice.get().puzzles.map((p) => p.solved)).toEqual([false, true]);
    expect(nextPuzzle(practice.get().puzzles)).toBeUndefined();
    practiceMissed();
    expect(nextPuzzle(practice.get().puzzles)?.ply).toBe(5);
    record('g 5', false, true); // the answer was shown
    expect(nextPuzzle(practice.get().puzzles)).toBeUndefined();
  });
});
