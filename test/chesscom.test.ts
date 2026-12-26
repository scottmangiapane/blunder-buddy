import { describe, expect, it } from 'vitest';
import { fetchSharedPgn, listChesscomGames, parseShared } from '../src/core/chesscom';
import { hasPgn } from '../src/core/pgn';

const MESSAGE = 'Check out this #chess game:\nwhite_1 vs Black-2 - https://www.chess.com/live/game/190000000050';
const API = 'https://api.chess.com/pub/player';
const live = (id: number, extra = {}) => ({ url: `https://www.chess.com/game/live/${id}`, pgn: `pgn ${id}`, rules: 'chess', ...extra });

function server(routes: Record<string, unknown>) {
  const calls: string[] = [];
  const fetcher = async (url: string) => {
    calls.push(url.replace(API, ''));
    const body = routes[url.replace(API, '')];
    if (typeof body === 'number') return { ok: false, status: body, json: async () => ({}), text: async () => '' };
    return { ok: !!body, status: body ? 200 : 404, json: async () => body, text: async () => '' };
  };
  return { calls, fetcher };
}
const archives = (player: string, ...months: string[]) => ({ archives: months.map((m) => `${API}/${player}/games/${m}`) });

describe('parseShared', () => {
  it('reads the app’s message', () => {
    expect(hasPgn(MESSAGE)).toBe(false);
    expect(parseShared(MESSAGE)).toEqual({ id: '190000000050', daily: false, bot: false, players: ['white_1', 'Black-2'] });
  });
  it.each(['Round 1. bob vs amy', 'Game 1. great win', '1. best game ever!', '1. Bob won'])('doesn’t take “%s” for a PGN', (words) => {
    const text = `${words} https://www.chess.com/game/live/190000000050`;
    expect(hasPgn(text)).toBe(false);
    expect(parseShared(text)?.id).toBe('190000000050');
  });
  it('reads other link styles', () => {
    expect(parseShared('https://www.chess.com/game/live/190000000050')).toMatchObject({ id: '190000000050', players: [] });
    expect(parseShared('a vs b - https://www.chess.com/daily/game/700000001')).toMatchObject({ daily: true });
    expect(parseShared('https://example.com/123456')).toBeNull();
    expect(parseShared('https://www.chess.com/member/bob/12345678')).toBeNull();
    expect(parseShared('https://www.chess.com/analysis/game/live/190000000050/review')).toMatchObject({ id: '190000000050' });
  });
  it('takes the player from the link', () => {
    const link = 'https://www.chess.com/game/live/190368878550';
    expect(parseShared(`${link}?username=hulusi-tmgr`)?.players).toEqual(['hulusi-tmgr']);
    expect(parseShared(`${link}?move=12&username=hulusi-tmgr#x`)?.players).toEqual(['hulusi-tmgr']);
    expect(parseShared(`a vs b ${link}?username=b`)?.players).toEqual(['b', 'a', 'b']);
    expect(parseShared(`${link} https://example.com/?username=nope`)?.players).toEqual([]);
  });
  it('copes with any wording around the link', () => {
    const link = 'https://www.chess.com/game/live/190000000050';
    for (const text of [link, `Look at this! ${link}.`, `(${link})`, `See https://www.chess.com/app then ${link}\nbye`, `<${link}?move=3>`]) {
      expect(parseShared(text)).toEqual({ id: '190000000050', daily: false, bot: false, players: [] });
    }
    expect(parseShared(`ann (1200) vs. bob (900) ${link}`)?.players).toEqual(['ann', 'bob']);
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
    expect(await fetchSharedPgn(shared, {}, fetcher)).toBe('pgn 190000000050');
    expect(calls).toHaveLength(3);
  });
  it('stops early when a new game isn’t listed yet, and offers a retry', async () => {
    const { calls, fetcher } = server({
      '/white_1/games/archives': archives('white_1', '2026/11', '2026/12'),
      '/white_1/games/2026/12': { games: [live(190000000010)] },
    });
    await expect(fetchSharedPgn(shared, {}, fetcher)).rejects.toMatchObject({ remedy: 'retry' });
    expect(calls).toHaveLength(3); // archives, one month, then the second player
  });
  it('falls back to the second player', async () => {
    const { fetcher } = server({
      '/black-2/games/archives': archives('black-2', '2026/12'),
      '/black-2/games/2026/12': { games: [live(190000000050)] },
    });
    expect(await fetchSharedPgn(shared, {}, fetcher)).toBe('pgn 190000000050');
  });
  it('explains what went wrong', async () => {
    const variant = server({
      '/white_1/games/archives': archives('white_1', '2026/12'),
      '/white_1/games/2026/12': { games: [live(190000000050, { rules: 'chess960' })] },
    });
    await expect(fetchSharedPgn(shared, {}, variant.fetcher)).rejects.toThrow(/variant/);
    await expect(fetchSharedPgn(shared, {}, server({}).fetcher)).rejects.toMatchObject({ remedy: 'player' });
    await expect(fetchSharedPgn({ ...shared, players: [] }, {}, server({}).fetcher)).rejects.toMatchObject({ remedy: 'player' });
    await expect(fetchSharedPgn(shared, {}, server({ '/white_1/games/archives': 429 }).fetcher)).rejects.toMatchObject({ remedy: 'retry' });
    await expect(fetchSharedPgn(shared, {}, () => Promise.reject(new TypeError()))).rejects.toThrow(/connection/);
  });

  it('uses known players for a bare link, even when the wording misleads', async () => {
    const routes = {
      '/ann/games/archives': archives('ann', '2026/12'),
      '/ann/games/2026/12': { games: [live(190000000050)] },
    };
    for (const players of [[], ['me', 'you']]) {
      expect(await fetchSharedPgn({ ...shared, players }, { known: ['ann'] }, server(routes).fetcher)).toBe('pgn 190000000050');
    }
  });
  it('uses a typed name, and says if it’s wrong', async () => {
    const bare = { ...shared, players: [] };
    const { fetcher } = server({
      '/ann/games/archives': archives('ann', '2026/12'),
      '/ann/games/2026/12': { games: [live(190000000050)] },
      '/bob/games/archives': archives('bob'),
    });
    expect(await fetchSharedPgn(bare, { named: 'Ann' }, fetcher)).toBe('pgn 190000000050');
    await expect(fetchSharedPgn(bare, { named: 'bob' }, fetcher)).rejects.toThrow(/bob’s recent games/);
    await expect(fetchSharedPgn(bare, { named: 'nobody' }, fetcher)).rejects.toThrow(/no Chess.com player/);
  });
  it('limits requests spent guessing at known players', async () => {
    const months = Array.from({ length: 12 }, (_, i) => `2026/${String(i + 1).padStart(2, '0')}`);
    const known = ['p1', 'p2', 'p3', 'p4', 'p5'];
    // The worst case: every month has only newer games, so each one has to be checked.
    const routes = Object.fromEntries(known.flatMap((p) => [
      [`/${p}/games/archives`, archives(p, ...months)],
      ...months.map((m) => [`/${p}/games/${m}`, { games: [live(190000000099)] }]),
    ]));
    const { calls, fetcher } = server(routes);
    await expect(fetchSharedPgn({ ...shared, players: [] }, { known }, fetcher)).rejects.toMatchObject({ remedy: 'player' });
    expect(calls).toHaveLength(8);
  });
  it('explains that bot games aren’t shared, without asking for a name', async () => {
    const shared = parseShared('https://www.chess.com/game/computer/123456789')!;
    const refuse = () => Promise.reject(new Error('should not be called'));
    await expect(fetchSharedPgn(shared, {}, refuse)).rejects.toMatchObject({ message: expect.stringMatching(/bots/), remedy: undefined });
  });
  it('says to try again when the answer is cut off or isn’t Chess.com’s', async () => {
    const garbled = async () => ({ ok: true, status: 200, json: async () => JSON.parse('<html>'), text: async () => '<html>' });
    await expect(fetchSharedPgn(shared, {}, garbled)).rejects.toMatchObject({ message: expect.stringMatching(/reach Chess.com/), remedy: 'retry' });
  });
  it('stops as soon as Chess.com says to slow down', async () => {
    const { calls, fetcher } = server({ '/p1/games/archives': 429, '/p2/games/archives': archives('p2', '2026/12') });
    await expect(fetchSharedPgn({ ...shared, players: [] }, { known: ['p1', 'p2'] }, fetcher)).rejects.toMatchObject({ remedy: 'retry' });
    expect(calls).toHaveLength(1);
  });
});

describe('listChesscomGames', () => {
  const game = (id: number, extra = {}) =>
    live(id, { time_class: 'blitz', end_time: id, fen: `fen ${id}`, white: { username: 'Ann', rating: 1200, result: 'win' }, black: { username: 'bob', rating: 900, result: 'resigned' }, ...extra });

  it('shows the newest first, a page at a time, without asking twice', async () => {
    const { calls, fetcher } = server({
      '/ann/games/archives': archives('ann', '2026/11', '2026/12'),
      '/ann/games/2026/12': { games: [...Array.from({ length: 19 }, (_, i) => game(100 + i)), game(999, { rules: 'chess960' })] },
      '/ann/games/2026/11': { games: [game(50, { white: { username: 'Ann', result: 'agreed' }, black: { username: 'bob', result: 'agreed' } })] },
    });
    const first = await listChesscomGames('Ann', fetcher);
    expect(first.games).toHaveLength(10);
    expect(first.games[0]).toEqual({
      id: '118', white: { name: 'Ann', rating: '1200' }, black: { name: 'bob', rating: '900' }, result: '1-0', speed: 'blitz', time: 118000, fen: 'fen 118', pgn: 'pgn 118',
    });
    expect(calls).toHaveLength(2);
    const second = await first.next!();
    expect(second.games.map((g) => g.id)).toEqual([...Array.from({ length: 9 }, (_, i) => `${108 - i}`), '50']);
    expect(second.games[9].result).toBe('1/2-1/2');
    expect(second.next).toBeUndefined();
    expect(calls).toHaveLength(3);
  });
  it('says if there’s no such player', async () => {
    await expect(listChesscomGames('nobody', server({}).fetcher)).rejects.toMatchObject({ remedy: 'player' });
  });
});
