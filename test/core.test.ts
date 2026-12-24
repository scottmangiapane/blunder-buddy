import { describe, expect, it } from 'vitest';
import { gameAccuracy, moveAccuracy } from '../src/core/accuracy';
import { classify, materialBalance, reviewGame, suspectPositions } from '../src/core/classify';
import { parseGame, sharedFromHash, pvToSan } from '../src/core/pgn';
import { SAMPLE_PGN } from '../src/core/samples';
import type { Evaluation, Line } from '../src/core/types';
import { formatScore, winChance } from '../src/core/winrate';
import { analyzeGame, DEEP_LIMITS } from '../src/engine/analyzeGame';
import { parseInfo, pickEvaluation } from '../src/engine/uci';

const CHESSCOM = `[Event "Live Chess"]
[Site "Chess.com"]
[White "dad"]
[Black "rival"]
[Result "0-1"]
[ECO "C50"]
[Link "https://www.chess.com/game/live/1"]

1. e4 {[%clk 0:09:58.1]} 1... e5 {[%clk 0:09:59]} 2. Qh5+?! $6 {[%clk 0:09:50]} 2... Nc6 {[%clk 0:09:40]} 0-1`;

const line = (cp: number, move: string): Line => {
  const score = { type: 'cp' as const, value: cp };
  return { score, win: winChance(score), pv: [move] };
};
const evaluation = (...lines: Line[]): Evaluation => ({ score: lines[0].score, win: lines[0].win, depth: 15, lines });

describe('pgn', () => {
  it('reads headers, moves and clocks', () => {
    const game = parseGame(CHESSCOM.replace('Qh5+?!', 'Qh5'));
    expect(game.headers.White).toBe('dad');
    expect(game.moves.map((m) => m.uci)).toEqual(['e2e4', 'e7e5', 'd1h5', 'b8c6']);
    expect(game.moves[0].clock).toBe('0:09:58.1');
    expect(game.end).toBeUndefined();
  });
  it('ignores text around the game, CRLF, and BOM', () => {
    const text = `\uFEFFCheck this game https://chess.com/game/1\r\n\r\n${SAMPLE_PGN.replace(/\n/g, '\r\n')}\r\n\r\nSent from my phone`;
    const game = parseGame(text);
    expect(game.moves).toHaveLength(33);
    expect(game.end).toBe('checkmate');
  });
  it('reads bare moves', () => {
    const game = parseGame('1. e4 e5 2. Nf3');
    expect(game.moves).toHaveLength(3);
    expect(game.headers.White).toBeUndefined();
  });
  it('starts from a FEN header', () => {
    const fen = '4k3/8/8/8/8/8/4P3/4K3 b - - 0 1';
    const game = parseGame(`[SetUp "1"]\n[FEN "${fen}"]\n\n1... Kd7 2. e4 *`);
    expect(game.startFen).toBe(fen);
    expect(game.moves[0].color).toBe('b');
  });
  it('explains bad input', () => {
    expect(() => parseGame('hello')).toThrow(/No chess game/);
    expect(() => parseGame('1. e4 e5 2. Ke7')).toThrow(/read that game/);
    expect(() => parseGame('[White "a"]\n\n*')).toThrow();
  });
  it('round-trips through the share URL', () => {
    expect(sharedFromHash(`#game=${encodeURIComponent(CHESSCOM)}`)).toBe(CHESSCOM);
    expect(sharedFromHash('#game=1. e4 {100%}')).toBe('1. e4 {100%}');
    expect(sharedFromHash('#game=Bb5+')).toBe('Bb5+');
    expect(sharedFromHash('game=1. e4')).toBe('1. e4'); // as the mobile app's router gives it
    expect(sharedFromHash(`#game=${encodeURIComponent('a\nhttps://x.com/?pgn=1#chess')}`)).toBe('a\nhttps://x.com/?pgn=1#chess');
    expect(sharedFromHash('')).toBeNull();
  });
  it('converts engine lines to SAN', () => {
    expect(pvToSan(parseGame('1. e4').startFen, ['e2e4', 'e7e5', 'g1f3'])).toEqual(['e4', 'e5', 'Nf3']);
  });
});

describe('uci', () => {
  it('reports scores from White’s side', () => {
    expect(parseInfo('info depth 10 multipv 1 score cp 50 nodes 1 pv e7e5', 'b')!.score.value).toBe(-50);
    expect(parseInfo('info depth 10 multipv 1 score mate -2 pv e7e5', 'b')!.win).toBe(1);
    expect(parseInfo('info depth 10 score cp 50 lowerbound pv e7e5', 'w')).toBeNull();
  });
  it('uses the deepest complete depth', () => {
    const infos = [
      'info depth 9 multipv 1 score cp 10 pv e2e4', 'info depth 9 multipv 2 score cp 5 pv d2d4',
      'info depth 10 multipv 1 score cp 90 pv d2d4',
    ].map((l) => parseInfo(l, 'w')!);
    expect(pickEvaluation(infos)).toMatchObject({ depth: 9, score: { value: 10 } });
    expect(pickEvaluation([])).toBeNull();
  });
});

describe('classify', () => {
  const game = parseGame('1. e4 e5 2. Qh5 Ke7 3. Qxe5#');
  const [e4, , qh5, ke7] = game.moves;
  it('bands moves by expected score lost', () => {
    const before = evaluation(line(0, 'd2d4'), line(0, 'g1f3'));
    const label = (cp: number) => classify({ move: e4, before, after: evaluation(line(cp, 'e7e5')) }).label;
    expect([-10, -40, -80, -150, -400].map(label)).toEqual(['excellent', 'good', 'inaccuracy', 'mistake', 'blunder']);
  });
  it('scores Black’s errors the right way round', () => {
    const before = evaluation(line(0, 'b8c6'), line(5, 'd7d6'));
    expect(classify({ move: ke7, before, after: evaluation(line(900, 'h5e5')) }).label).toBe('blunder');
    expect(classify({ move: ke7, before, after: evaluation(line(-900, 'h5e5')) }).loss).toBe(0);
  });
  it('calls a wasted gift a miss', () => {
    const result = classify({
      move: qh5, prev: game.moves[1],
      beforePrev: evaluation(line(0, 'c7c5')),
      before: evaluation(line(400, 'g1f3'), line(350, 'd2d4')),
      after: evaluation(line(0, 'b8c6')),
    });
    expect(result.label).toBe('miss');
  });
  it('finds sacrifices and ignores even trades', () => {
    const morphy = parseGame(SAMPLE_PGN).moves;
    expect(materialBalance(morphy[30])).toBeLessThanOrEqual(-8); // 16. Qb8+
    const trade = parseGame('1. e4 d5 2. exd5 Qxd5 3. Nc3').moves;
    expect(materialBalance(trade[2])).toBeGreaterThanOrEqual(0);
  });
  it('works out each move’s captures only once', () => {
    let reads = 0;
    const move = { ...e4, get after() { reads++; return e4.after; } };
    expect([materialBalance(move), materialBalance(move)]).toEqual([0, 0]);
    expect(reads).toBe(1);
  });
  it('labels theory as book, with an opening name', () => {
    const g = parseGame('1. e4 e5');
    const e = evaluation(line(20, 'a2a3'), line(10, 'b2b3'));
    const review = reviewGame(g, [e, e, e], { [g.moves[1].after.split(' ').slice(0, 2).join(' ')]: ['C20', 'King’s Pawn'] });
    expect(review.moves.map((m) => m?.label)).toEqual(['book', 'book']);
    expect(review.opening?.eco).toBe('C20');
    expect(review.accuracy?.w).toBeCloseTo(100);
  });
  it('never calls delivering mate “great”', () => {
    const mate = game.moves[4];
    const before: Evaluation = { ...evaluation(line(900, mate.uci), line(0, 'a2a3')) };
    const after: Evaluation = { score: { type: 'mate', value: 0 }, win: 1, depth: 0, lines: [] };
    expect(classify({ move: mate, before, after }).label).toBe('best');
  });
  it('re-searches only positions contradicted by the next one', async () => {
    const g = parseGame('1. e4 e5');
    const calls: [number, number][] = [];
    const engine = {
      dispose() {},
      stop() {},
      // The quick search thinks 1... e5 is fine; it is really losing.
      async analyze(p: { moves: string[] }, limits: { nodes: number }) {
        calls.push([p.moves.length, limits.nodes]);
        const deep = limits.nodes === DEEP_LIMITS.nodes;
        if (p.moves.length === 1) return evaluation(line(deep ? 30 : 0, deep ? 'c7c5' : 'e7e5'));
        return evaluation(line(p.moves.length === 2 ? 500 : 20, 'a2a3'));
      },
    };
    const results: Evaluation[] = [];
    await analyzeGame(g, [engine], [], (i, e) => (results[i] = e));
    expect(calls.filter(([, nodes]) => nodes === DEEP_LIMITS.nodes)).toEqual([[1, DEEP_LIMITS.nodes]]);
    expect(suspectPositions(g, results)).toEqual([]);
  });
  it('handles partial results', () => {
    const review = reviewGame(game, [undefined, evaluation(line(0, 'e7e5'))], null);
    expect(review.moves.every((m) => m === undefined)).toBe(true);
    expect(review.accuracy).toBeUndefined();
  });
});

it('formats scores', () => {
  expect(formatScore({ score: { type: 'cp', value: -3 }, win: 0.5 })).toBe('0.0');
  expect(formatScore({ score: { type: 'cp', value: 123 }, win: 0.6 })).toBe('+1.2');
  expect(formatScore({ score: { type: 'mate', value: -3 }, win: 0 })).toBe('-M3');
});
it('maps loss to accuracy', () => {
  expect(moveAccuracy(0)).toBe(100);
  expect(moveAccuracy(0.01)).toBeGreaterThan(95);
  expect(moveAccuracy(0.1)).toBeLessThan(10);
});
it('averages each side’s moves', () => {
  const game = parseGame('1. e4 e5 2. Nf3');
  const moves = [100, 40, 50].map((accuracy) => ({ label: 'good' as const, loss: 0, accuracy }));
  expect(gameAccuracy(game, moves)).toEqual({ w: 75, b: 40 });
});
