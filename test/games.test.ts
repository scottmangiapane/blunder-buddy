import { beforeEach, describe, expect, it, vi } from 'vitest';
import { gameId } from '../src/core/gameId';
import { parseGame } from '../src/core/pgn';
import type { Evaluation } from '../src/core/types';
import { currentGame, firstList, forgetGame, onRecentGames, openShared, recentGames, rememberList, reopenGame, saveGame } from '../src/state/games';

const { kept, room } = vi.hoisted(() => ({ kept: new Map<string, string>(), room: { left: Infinity } }));
vi.mock('../src/state/request', () => ({ request: () => Promise.reject(new Error('No connection in tests')) }));
vi.mock('../src/state/storage', () => {
  const read = (key: string) => JSON.parse(kept.get(key) ?? 'null');
  const write = (key: string, value: unknown) => {
    kept.set(key, JSON.stringify(value));
    return [...kept.keys()].filter((k) => k.startsWith('blunder-buddy:game:')).length <= room.left;
  };
  return { read, readForTab: read, write, writeForTab: write, onOtherTab: () => {}, remove: (key: string) => kept.delete(key) };
});
beforeEach(() => {
  kept.clear();
  room.left = Infinity;
  forgetGame(''); // so that it reads the list again
});

const pgn = (white: string, extra = '') => `[Site "Chess.com"]\n[White "${white}"]\n[Black "Rival"]\n[Date "2026.12.24"]\n[Result "1-0"]\n${extra}\n1. e4 e5 1-0`;
const even: Evaluation = { score: { type: 'cp', value: 0 }, win: 0.5, depth: 1, lines: [{ score: { type: 'cp', value: 0 }, win: 0.5, pv: ['a2a3'] }] };
const names = () => recentGames().map((g) => g.headers.White);
const stored = () => [...kept.keys()].filter((key) => key.startsWith('blunder-buddy:game:')).length;

it('knows a game however its PGN is written', () => {
  const id = (text: string) => gameId(parseGame(text));
  expect(id(pgn('Ann', '[WhiteElo "1200"]\n').replace('e4', 'e4 {[%clk 0:01:00]}'))).toBe(id(pgn('Ann')));
  expect(id(pgn('Ann').replace('e5', 'c5'))).not.toBe(id(pgn('Ann')));
  expect(id(pgn('Bob'))).not.toBe(id(pgn('Ann')));
});

describe('recent games', () => {
  it('keeps finished reviews, and opens them again', async () => {
    await openShared(pgn('Ann'));
    const { game } = currentGame()!;
    expect(recentGames()[0].accuracy).toBeUndefined();
    saveGame(game, [even, even, even]);
    await openShared(pgn('Bob'));
    expect(names()).toEqual(['Bob', 'Ann']);
    expect(recentGames()[1].accuracy).toEqual({ w: 100, b: 100 });
    reopenGame(recentGames()[1].id);
    expect(currentGame()).toMatchObject({ game: { headers: { White: 'Ann' } }, evals: [even, even, even] });
  });
  it('lists a game once, and doesn’t lose its review', async () => {
    await openShared(pgn('Ann'));
    saveGame(currentGame()!.game, [even, even, even]);
    await openShared(pgn('Bob'));
    await openShared(pgn('Ann'));
    expect(names()).toEqual(['Ann', 'Bob']);
    expect(currentGame()!.evals).toHaveLength(3);
  });
  it('tells the list when it changes, and only then', async () => {
    await openShared(pgn('Ann', '[Link "https://www.chess.com/game/live/123456"]\n'));
    expect(recentGames()[0].siteId).toBe('123456');
    expect(recentGames()).toBe(recentGames());
    let changes = 0;
    const stop = onRecentGames(() => changes++);
    await openShared(pgn('Bob'));
    stop();
    forgetGame(recentGames()[0].id);
    expect(changes).toBe(1);
  });
  it('forgets one', async () => {
    await openShared(pgn('Ann'));
    await openShared(pgn('Bob'));
    forgetGame(recentGames()[0].id);
    expect(names()).toEqual(['Ann']);
    expect(currentGame()).toBeNull();
    expect(stored()).toBe(1);
  });
  it('drops the oldest past a limit, or when there’s no room', async () => {
    for (let i = 0; i < 55; i++) await openShared(pgn(`p${i}`));
    expect([names().length, stored(), names()[0]]).toEqual([50, 50, 'p54']);
    room.left = 10;
    await openShared(pgn('new'));
    expect([names().length, stored(), names()[0]]).toEqual([10, 10, 'new']);
  });
});

it('starts with the list that’s most use', async () => {
  expect(firstList()).toBe('chesscom');
  await openShared(pgn('Ann'));
  expect(firstList()).toBe('reviewed');
  kept.set('blunder-buddy:accounts', '{"lichess":"ann"}');
  expect(firstList()).toBe('lichess');
  rememberList('reviewed');
  expect(firstList()).toBe('reviewed');
});
