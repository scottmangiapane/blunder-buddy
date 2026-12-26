import { describe, expect, it } from 'vitest';
import { fetchLichessPgn, listLichessGames, parseLichess } from '../src/core/lichess';
import { parseGame } from '../src/core/pgn';

const server = (status: number, body: string) => {
  const calls: { url: URL; headers?: Record<string, string> }[] = [];
  const fetcher = async (url: string, _: AbortSignal, headers?: Record<string, string>) => {
    calls.push({ url: new URL(url), headers });
    return { ok: status === 200, status, text: async () => body, json: async () => JSON.parse(body) };
  };
  return { calls, fetcher };
};

describe('parseLichess', () => {
  it.each([
    ['https://lichess.org/q7ZvsdUF', undefined],
    ['https://lichess.org/q7ZvsdUF/black', 'b'],
    ['https://lichess.org/q7ZvsdUF/white#32', 'w'],
    ['Look! lichess.org/q7ZvsdUFabcd.', undefined], // a player's own link
    ['https://lichess.org/game/q7ZvsdUF', undefined], // in PGNs
    ['https://lichess.org/game/export/q7ZvsdUF?clocks=true', undefined],
    ['https://lichess.org/embed/game/q7ZvsdUF?theme=auto', undefined],
  ])('finds the game in %s', (text, side) => {
    expect(parseLichess(text)).toEqual({ id: 'q7ZvsdUF', side });
  });
  it.each(['https://lichess.org/@/thibault', 'https://lichess.org/tournament/abcdefgh', 'https://lichess.org/study/abcdefgh', 'https://notlichess.org/q7ZvsdUF', 'https://lichess.org'])(
    'finds none in %s', (text) => expect(parseLichess(text)).toBeNull());
});

describe('fetchLichessPgn', () => {
  it('gets a game, or explains why not', async () => {
    const { calls, fetcher } = server(200, '1. e4 *');
    expect(await fetchLichessPgn('q7ZvsdUF', fetcher)).toBe('1. e4 *');
    expect(calls[0].url.pathname).toBe('/game/export/q7ZvsdUF');
    await expect(fetchLichessPgn('q7ZvsdUF', server(404, '').fetcher)).rejects.toThrow(/no Lichess game/);
    await expect(fetchLichessPgn('q7ZvsdUF', server(429, '').fetcher)).rejects.toMatchObject({ remedy: 'retry' });
  });
  it('writes games in a way that can be read', () => {
    const game = parseGame('[Site "https://lichess.org/game/q7ZvsdUF"]\n[Variant "Standard"]\n\n1. d4 { [%clk 0:02:30] } 1... d5 { [%clk 0:05:00] } 2. c4 { [%clk 0:02:29] } 1/2-1/2');
    expect(game.moves.map((m) => m.clock)).toEqual(['0:02:30', '0:05:00', '0:02:29']);
  });
  it.each(['Chess960', 'Atomic', 'Antichess', 'King of the Hill', 'Three-check', 'Crazyhouse', 'Horde', 'Racing Kings'])('refuses %s', (variant) => {
    expect(() => parseGame(`[Variant "${variant}"]\n\n1. e4 e5 *`)).toThrow(/variant/);
  });
});

describe('listLichessGames', () => {
  const line = (i: number, extra = {}) => JSON.stringify({
    id: `game${i}`, speed: 'blitz', createdAt: 1000 - i, winner: 'black', moves: 'e4 e5', lastFen: `fen ${i}`, pgn: `pgn ${i}`,
    players: { white: { user: { name: 'Ann' }, rating: 1500 }, black: { aiLevel: 3 } }, ...extra,
  });
  it('reads a page, and asks for older games after it', async () => {
    const { calls, fetcher } = server(200, Array.from({ length: 10 }, (_, i) => line(i, i === 1 ? { moves: '' } : i === 2 ? { winner: undefined } : {})).join('\n') + '\n');
    const { games, next } = await listLichessGames('Ann', fetcher);
    expect(games).toHaveLength(9); // one had no moves
    expect(games[0]).toEqual({
      id: 'game0', white: { name: 'Ann', rating: '1500' }, black: { name: 'Computer level 3', rating: undefined }, result: '0-1', speed: 'blitz', time: 1000, fen: 'fen 0', pgn: 'pgn 0',
    });
    expect(games[1].result).toBe('1/2-1/2');
    await next!();
    expect(calls[1].url.searchParams.get('until')).toBe('990');
  });
  it('knows when there are no more, or no such player', async () => {
    expect(await listLichessGames('Ann', server(200, '').fetcher)).toEqual({ games: [], next: undefined });
    await expect(listLichessGames('nobody', server(404, '').fetcher)).rejects.toMatchObject({ remedy: 'player' });
  });
});
