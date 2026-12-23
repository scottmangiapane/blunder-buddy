import { describe, expect, it } from 'vitest';
import { parseGame } from '../src/core/pgn';
import { START_FEN } from '../src/core/position';
import { betterMove, endOf, formatLine, jump, legalMoves, makeMove, play, START, step, walk, type Nav } from '../src/core/variation';

const game = parseGame('1. e4 e5 2. Nf3 Nc6');
const fenAt = (nav: Nav) => (nav.at ? nav.line[nav.at - 1].after : nav.ply ? game.moves[nav.ply - 1].after : game.startFen);
const tryMove = (nav: Nav, from: string, to: string) => play(nav, game, makeMove(fenAt(nav), 0, from, to)!, true);

describe('trying moves', () => {
  it('branches off the game and comes back', () => {
    let nav = jump(START, game, 2);
    nav = tryMove(nav, 'f1', 'c4');
    nav = tryMove(nav, 'g8', 'f6');
    expect(nav).toMatchObject({ ply: 2, at: 2 });
    expect(formatLine(nav.line)).toBe('2. Bc4 Nf6');
    expect(step(nav, game, 1)).toBe(nav);
    nav = step(nav, game, -1);
    expect(nav).toMatchObject({ at: 1, slide: { from: 'f6', to: 'g8' } });
    expect(step(nav, game, 1).at).toBe(2);
    expect(step(nav, game, -1)).toMatchObject({ ply: 2, at: 0, line: [] });
    expect(jump(nav, game, 2)).toMatchObject({ ply: 2, at: 0, line: [] });
  });
  it('follows the game when the move matches it', () => {
    expect(tryMove(START, 'e2', 'e4')).toMatchObject({ ply: 1, at: 0, line: [] });
  });
  it('replaces the rest of a line when a different move is played', () => {
    let nav = tryMove(tryMove(START, 'd2', 'd4'), 'd7', 'd5');
    nav = tryMove(step(nav, game, -1), 'g8', 'f6');
    expect(formatLine(nav.line)).toBe('1. d4 Nf6');
    nav = tryMove(step(nav, game, -1), 'g8', 'f6');
    expect(nav.at).toBe(2);
  });
  it('walks a line without losing the rest of it', () => {
    const nav = tryMove(tryMove(START, 'd2', 'd4'), 'd7', 'd5');
    const start = walk(nav, 0);
    expect(start).toMatchObject({ at: 0, slide: null });
    expect(start.line).toHaveLength(2);
    expect(walk(start, 1)).toMatchObject({ at: 1, slide: { from: 'd2', to: 'd4' } });
    expect(walk(nav, 1)).toMatchObject({ at: 1, slide: { from: 'd5', to: 'd7' } });
    expect(walk(nav, 9)).toBe(nav);
  });
  it('numbers a line that starts with Black', () => {
    expect(formatLine(tryMove(jump(START, game, 1), 'c7', 'c5').line)).toBe('1... c5');
  });
  it('knows the rules', () => {
    expect(legalMoves(game.startFen)).toHaveLength(20);
    expect(makeMove(game.startFen, 1, 'e2', 'e5')).toBeNull();
    const promotion = '7k/P7/8/8/8/8/8/K7 w - - 0 1';
    expect(legalMoves(promotion).filter((m) => m.from === 'a7')).toEqual([{ from: 'a7', to: 'a8', promotes: true }]);
    expect(makeMove(promotion, 1, 'a7', 'a8', 'n')?.san).toBe('a8=N');
    expect(endOf(parseGame('1. f3 e5 2. g4 Qh4#').moves[3].after)).toBe('checkmate');
    expect(endOf('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')).toBe('draw');
  });
});

it('names the better move, unless this was it', () => {
  const move = makeMove(START_FEN, 1, 'e2', 'e4')!;
  const best = (uci: string) => ({ score: { type: 'cp' as const, value: 0 }, win: 0.5, depth: 1, lines: [{ score: { type: 'cp' as const, value: 0 }, win: 0.5, pv: [uci] }] });
  expect(betterMove(move, best('d2d4'))?.pv).toEqual(['d2d4']);
  expect(betterMove(move, best('e2e4'))).toBeUndefined();
  expect(betterMove(move)).toBeUndefined();
});
