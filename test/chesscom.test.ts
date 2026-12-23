import { describe, expect, it } from 'vitest';
import { fetchSharedPgn, parseShared } from '../src/core/chesscom';
import { hasPgn } from '../src/core/pgn';

const MESSAGE = 'Check out this #chess game:\nwhite_1 vs Black-2 - https://www.chess.com/live/game/190000000050';
const API = 'https://api.chess.com/pub/player';
const live = (id: number, extra = {}) => ({ url: `https://www.chess.com/game/live/${id}`, pgn: `pgn ${id}`, rules: 'chess', ...extra });

function server(routes: Record<string, unknown>) {
  const calls: string[] = [];
  const fetcher = async (url: string) => {
    calls.push(url.replace(API, ''));
    const body = routes[url.replace(API, '')];
    if (typeof body === 'number') return { ok: false, status: body, json: async () => ({}) };
    return { ok: !!body, status: body ? 200 : 404, json: async () => body };
  };
  return { calls, fetcher };
}
const archives = (player: string, ...months: string[]) => ({ archives: months.map((m) => `${API}/${player}/games/${m}`) });

describe('parseShared', () => {
  it('reads the app’s message', () => {
    expect(hasPgn(MESSAGE)).toBe(false);
    expect(parseShared(MESSAGE)).toEqual({ id: '190000000050', daily: false, players: ['white_1', 'Black-2'] });
  });
  it('reads other link styles', () => {
    expect(parseShared('https://www.chess.com/game/live/190000000050?username=a')).toMatchObject({ id: '190000000050', players: [] });
    expect(parseShared('a vs b - https://www.chess.com/daily/game/700000001')).toMatchObject({ daily: true });
    expect(parseShared('https://example.com/123456')).toBeNull();
  });
});

describe('fetchSharedPgn', () => {
  const shared = parseShared(MESSAGE)!;
  it('finds a game in an earlier month', async () => {
    const { calls, fetcher } = server({
      '/white_1/games/archives': archives('white_1', '2026/10', '2026/11', '2026/12'),
      '/white_1/games/2026/12': { games: [live(190000000090)] },
      '/white_1/games/2026/11': { games: [live(190000000010), live(190000000050)] },
    });
    expect(await fetchSharedPgn(shared, fetcher)).toBe('pgn 190000000050');
    expect(calls).toHaveLength(3);
  });
  it('stops early when a new game isn’t listed yet, and offers a retry', async () => {
    const { calls, fetcher } = server({
      '/white_1/games/archives': archives('white_1', '2026/11', '2026/12'),
      '/white_1/games/2026/12': { games: [live(190000000010)] },
    });
    await expect(fetchSharedPgn(shared, fetcher)).rejects.toMatchObject({ canRetry: true });
    expect(calls).toHaveLength(2);
  });
  it('falls back to the second player', async () => {
    const { fetcher } = server({
      '/black-2/games/archives': archives('black-2', '2026/12'),
      '/black-2/games/2026/12': { games: [live(190000000050)] },
    });
    expect(await fetchSharedPgn(shared, fetcher)).toBe('pgn 190000000050');
  });
  it('explains what went wrong', async () => {
    const variant = server({
      '/white_1/games/archives': archives('white_1', '2026/12'),
      '/white_1/games/2026/12': { games: [live(190000000050, { rules: 'chess960' })] },
    });
    await expect(fetchSharedPgn(shared, variant.fetcher)).rejects.toThrow(/variant/);
    await expect(fetchSharedPgn(shared, server({}).fetcher)).rejects.toThrow(/players/);
    await expect(fetchSharedPgn({ ...shared, players: [] }, server({}).fetcher)).rejects.toThrow(/who played/);
    await expect(fetchSharedPgn(shared, server({ '/white_1/games/archives': 429 }).fetcher)).rejects.toMatchObject({ canRetry: true });
    await expect(fetchSharedPgn(shared, () => Promise.reject(new TypeError()))).rejects.toThrow(/connection/);
  });
});
