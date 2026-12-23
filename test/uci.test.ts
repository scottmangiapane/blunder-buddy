import { expect, it } from 'vitest';
import type { Evaluation } from '../src/core/types';
import { REVIEW_LIMITS } from '../src/engine/analyzeGame';
import { UciEngine } from '../src/engine/uci';

it('reports each finished depth, and stops early with the best so far', async () => {
  let say: (line: string) => void = () => {};
  const line = (depth: number, multipv: number, cp: number) =>
    say(`info depth ${depth} multipv ${multipv} score cp ${cp} nodes 1 pv e2e4 e7e5`);
  const engine = new UciEngine((onLine) => {
    say = onLine;
    return {
      close() {},
      send(command) {
        if (command === 'uci') queueMicrotask(() => say('uciok'));
        if (command === 'stop') say('bestmove e2e4');
        if (!command.startsWith('go')) return;
        queueMicrotask(() => {
          for (const depth of [1, 2]) [1, 2].forEach((n) => line(depth, n, depth * 10));
          line(3, 1, 99); // stopped partway through depth 3
          engine.stop();
        });
      },
    };
  });
  const updates: Evaluation[] = [];
  const position = { startFen: 'x', moves: [], turn: 'w' as const };
  const result = await engine.analyze(position, { nodes: 9, multiPv: 2 }, (e) => updates.push(e));
  expect(updates.map((u) => u.depth)).toEqual([1, 2]);
  expect(result).toMatchObject({ depth: 2, score: { value: 20 } });
  expect(result.lines).toHaveLength(2);
});

it('forgets earlier searches only when asked to', async () => {
  const sent: string[] = [];
  let say: (line: string) => void = () => {};
  const engine = new UciEngine((onLine) => {
    say = onLine;
    return {
      close() {},
      send(command) {
        sent.push(command.split(' ')[0]);
        if (command === 'uci') queueMicrotask(() => say('uciok'));
        if (command.startsWith('go')) queueMicrotask(() => ['info depth 1 multipv 1 score cp 5 pv e2e4', 'bestmove e2e4'].forEach(say));
      },
    };
  });
  const position = { startFen: 'x', moves: [], turn: 'w' as const };
  await engine.analyze(position, { nodes: 9, multiPv: 1 });
  expect(sent).not.toContain('ucinewgame');
  await engine.analyze(position, REVIEW_LIMITS);
  expect(sent.slice(-4)).toEqual(['ucinewgame', 'setoption', 'position', 'go']);
});
