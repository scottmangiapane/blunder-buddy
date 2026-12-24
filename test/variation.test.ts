import { describe, expect, it } from 'vitest';
import { parseGame } from '../src/core/pgn';
import { START_FEN } from '../src/core/position';
import { betterMove, branch, endOf, formatLine, jump, legalMoves, lineMoves, makeMove, play, START, step, walk, type Nav } from '../src/core/variation';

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

describe('playing out an engine line', () => {
  const line = (...pv: string[]) => ({ score: { type: 'cp' as const, value: 0 }, win: 0.5, pv });
  const sans = (moves: { san: string }[]) => moves.map((m) => m.san).join(' ');
  it('turns it into moves, stopping at a few or at a bad one', () => {
    const moves = lineMoves(game.startFen, 1, line('d2d4', 'd7d5', 'c2c4'), 2);
    expect(sans(moves)).toBe('d4 d5');
    expect(moves.map((m) => m.ply)).toEqual([1, 2]);
    expect(sans(lineMoves(game.startFen, 1, line('d2d4', 'd2d4', 'c7c5')))).toBe('d4');
    expect(sans(lineMoves('7k/P7/8/8/8/8/8/K7 w - - 0 1', 1, line('a7a8q')))).toBe('a8=Q+');
  });
  it('replaces the last move, or carries on from it', () => {
    const at2 = jump(START, game, 2); // after 1... e5
    const instead = branch(at2, lineMoves(game.moves[1].before, 2, line('c7c5')), game.moves[1]);
    expect(instead).toMatchObject({ ply: 1, at: 0, slide: { from: 'e5', to: 'e7' } });
    expect(fenAt(instead)).toBe(game.moves[0].after);
    const after = branch(at2, lineMoves(game.moves[1].after, 3, line('d2d4')), null);
    expect(fenAt(after)).toBe(game.moves[1].after);
    expect(fenAt(walk(after, 1))).toBe(after.line[0].after);
  });
  it('does the same from moves being tried', () => {
    const tried = tryMove(tryMove(jump(START, game, 2), 'f1', 'c4'), 'a7', 'a6');
    const next = branch(tried, lineMoves(tried.line[1].before, 4, line('g8f6', 'd2d3')), tried.line[1]);
    expect(sans(next.line)).toBe('Bc4 Nf6 d3');
    expect(next).toMatchObject({ ply: 2, at: 1 });
  });
  it('leaves nothing behind when going back to the game', () => {
    const next = branch(jump(START, game, 2), lineMoves(game.moves[1].before, 2, line('c7c5')), game.moves[1]);
    expect(jump(next, game, 1).line).toEqual([]);
    expect(play(next, game, game.moves[1], false)).toMatchObject({ ply: 2, line: [], at: 0 });
  });
});
