/** Finds games through Lichess's public API: https://lichess.org/api */
import { get, LookupError, PAGE_SIZE, type Fetch, type GamePage } from './lookup';
import type { Color } from './types';

const SITE = 'Lichess';
const HOME = 'https://lichess.org';
/** Leaves out variants. */
const SPEEDS = 'ultraBullet,bullet,blitz,rapid,classical,correspondence';

interface LichessLink {
  id: string;
  /** Whose side the link shows the game from. */
  side?: Color;
}

/** Finds a Lichess game link anywhere in some text. The players' own links have 4 more characters in the ID. */
export function parseLichess(text: string): LichessLink | null {
  const link = text.match(/\blichess\.org\/(?:game\/export\/|game\/|embed\/game\/|embed\/)?([a-z\d]{8})(?:[a-z\d]{4})?(?![\w-])(?:\/(white|black)\b)?/i);
  if (!link) return null;
  const side = link[2]?.toLowerCase();
  return { id: link[1], side: side ? (side === 'black' ? 'b' : 'w') : undefined };
}

export async function fetchLichessPgn(id: string, fetcher: Fetch): Promise<string> {
  const url = `${HOME}/game/export/${id}?clocks=true&evals=false`;
  const pgn = await get(SITE, (signal) => fetcher(url, signal, { Accept: 'application/x-chess-pgn' }), (r) => r.text());
  if (!pgn) throw new LookupError('There’s no Lichess game at that link.');
  return pgn;
}

interface ApiPlayer {
  user?: { name: string };
  rating?: number;
  aiLevel?: number;
}

interface ApiGame {
  id: string;
  speed: string;
  createdAt: number;
  winner?: 'white' | 'black';
  players: { white: ApiPlayer; black: ApiPlayer };
  moves?: string;
  lastFen?: string;
  pgn?: string;
}

const describe = ({ user, rating, aiLevel }: ApiPlayer) => ({
  name: user?.name ?? (aiLevel ? `Computer level ${aiLevel}` : 'Anonymous'),
  rating: rating?.toString(),
});

/** The API's name for each result. There's no winner in a draw. */
const RESULTS = { white: '1-0', black: '0-1' };

/** Someone's games up to a time, or now. */
export async function listLichessGames(player: string, fetcher: Fetch, until?: number): Promise<GamePage> {
  const url = `${HOME}/api/games/user/${encodeURIComponent(player)}?max=${PAGE_SIZE}&pgnInJson=true&lastFen=true&clocks=true&evals=false&perfType=${SPEEDS}${until ? `&until=${until}` : ''}`;
  // One game on each line.
  const found = await get(SITE, (signal) => fetcher(url, signal, { Accept: 'application/x-ndjson' }), async (r) =>
    (await r.text()).split('\n').filter((line) => line.trim()).map((line) => JSON.parse(line) as ApiGame));
  if (!found) throw new LookupError(`There’s no Lichess player called ${player}.`, 'player');
  return {
    games: found.filter((g) => g.moves && g.pgn).map((g) => ({
      id: g.id,
      white: describe(g.players.white),
      black: describe(g.players.black),
      result: g.winner ? RESULTS[g.winner] : '1/2-1/2',
      speed: g.speed,
      time: g.createdAt,
      fen: g.lastFen,
      pgn: g.pgn!,
    })),
    next: found.length === PAGE_SIZE ? () => listLichessGames(player, fetcher, found[found.length - 1].createdAt - 1) : undefined,
  };
}
