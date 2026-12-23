/** Finds a shared chess.com game through its public API, which lists games by player and month. */

const API = 'https://api.chess.com/pub/player';
const MAX_MONTHS = 12;

export class LookupError extends Error {
  /** Set when the same request could succeed later. */
  readonly canRetry: boolean;
  constructor(message: string, canRetry = false) {
    super(message);
    this.canRetry = canRetry;
  }
}

export interface SharedGame {
  id: string;
  daily: boolean;
  players: string[];
}

/** Reads the app's share text: "Check out this #chess game: a vs b - https://www.chess.com/live/game/1". */
export function parseShared(text: string): SharedGame | null {
  const link = text.match(/chess\.com\/([^\s?#]*?)(\d{5,})/i);
  if (!link) return null;
  const names = text.match(/([\w-]+)\s+vs\.?\s+([\w-]+)/i);
  return { id: link[2], daily: /daily/i.test(link[1]), players: names ? [names[1], names[2]] : [] };
}

interface ApiGame {
  url: string;
  pgn?: string;
  rules: string;
}

type Fetch = (url: string) => Promise<Pick<Response, 'ok' | 'status' | 'json'>>;

async function get<T>(url: string, fetcher: Fetch): Promise<T | null> {
  let response;
  try {
    response = await fetcher(url);
  } catch {
    throw new LookupError('Couldn’t reach chess.com. Check your connection and try again.', true);
  }
  if (response.status === 404 || response.status === 410) return null;
  if (!response.ok) throw new LookupError('chess.com isn’t answering right now. Try again in a minute.', true);
  return (await response.json()) as T;
}

const idOf = (game: ApiGame) => game.url.split('/').pop() ?? '';

export async function fetchSharedPgn(shared: SharedGame, fetcher: Fetch = (url) => fetch(url)): Promise<string> {
  if (!shared.players.length) {
    throw new LookupError('That link doesn’t say who played. Share the game from the chess.com app, or paste its PGN.');
  }
  // Both players have the game, so the second is only needed if the first can't be found.
  for (const player of shared.players) {
    const base = `${API}/${encodeURIComponent(player.toLowerCase())}/games`;
    const list = await get<{ archives: string[] }>(`${base}/archives`, fetcher);
    if (!list) continue;
    for (const month of list.archives.slice(-MAX_MONTHS).reverse()) {
      // Use only the date, so a response can't send us to another address.
      const date = month.match(/\/(\d{4}\/\d{2})$/)?.[1];
      const games = (date && (await get<{ games: ApiGame[] }>(`${base}/${date}`, fetcher))?.games) || [];
      const found = games.find((g) => idOf(g) === shared.id);
      if (found) {
        if (found.rules !== 'chess' || !found.pgn) {
          throw new LookupError('That game is a chess variant, which can’t be reviewed yet.');
        }
        return found.pgn;
      }
      // Live games are numbered in order, so an older one here means it isn't in earlier months.
      const isOlder = (g: ApiGame) => g.url.includes('/live/') && Number(idOf(g)) < Number(shared.id);
      if (!shared.daily && games.some(isOlder)) break;
    }
    throw new LookupError(
      'chess.com hasn’t listed that game yet. If it just finished, try again in a minute.',
      true,
    );
  }
  throw new LookupError('Couldn’t find those players on chess.com.');
}
