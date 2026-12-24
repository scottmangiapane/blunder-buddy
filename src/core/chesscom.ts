/** Finds a shared Chess.com game through its public API, which lists games by player and month. */

const API = 'https://api.chess.com/pub/player';
const MAX_MONTHS = 12;
/** Known players are only guesses, so they get few requests before we ask instead: 8 at most. */
const MAX_GUESSES = 2;
const GUESS_MONTHS = 3;

type Remedy = 'retry' | 'player';

export class LookupError extends Error {
  /** What could make it work: trying again later, or naming one of the players. */
  readonly remedy?: Remedy;
  constructor(message: string, remedy?: Remedy) {
    super(message);
    this.remedy = remedy;
  }
}

export interface SharedGame {
  id: string;
  daily: boolean;
  /** Against a bot. The API leaves these out. */
  bot: boolean;
  /** Only a hint: the wording around the link is Chess.com's to change. */
  players: string[];
  /** The one named by the link itself. */
  linkPlayer?: string;
}

/**
 * Finds a Chess.com game link anywhere in some text. Some links name a player ("?username=a"), and
 * some messages name both ("a vs b").
 */
export function parseShared(text: string): SharedGame | null {
  const link = text.match(/chess\.com\/((?:[\w-]+\/)*(?:game|live|daily)\/(?:[\w-]+\/)*)(\d{5,})/i);
  if (!link) return null;
  const names = text.replace(/https?:\/\/\S+/g, ' ').match(/([\w-]+)(?:\s*\(\d+\))?\s+vs?\.?\s+([\w-]+)/i);
  const rest = text.slice(link.index! + link[0].length);
  const linkPlayer = rest.match(/^[^\s?#]*\?(?:[^\s#]*&)?username=([\w-]+)/i)?.[1];
  return {
    id: link[2],
    daily: /daily/i.test(link[1]),
    bot: /computer/i.test(link[1]),
    players: [...(linkPlayer ? [linkPlayer] : []), ...(names ? [names[1], names[2]] : [])],
    linkPlayer,
  };
}

interface ApiGame {
  url: string;
  pgn?: string;
  rules: string;
}

type Fetch = (url: string) => Promise<Pick<Response, 'ok' | 'status' | 'json'>>;

async function get<T>(url: string, fetcher: Fetch): Promise<T | null> {
  try {
    const response = await fetcher(url);
    if (response.status === 404 || response.status === 410) return null;
    if (response.ok) return (await response.json()) as T;
  } catch {
    // Offline, cut off partway, or something in between answered with a page of its own.
    throw new LookupError('Couldn’t reach Chess.com. Check your connection and try again.', 'retry');
  }
  throw new LookupError('Chess.com isn’t answering right now. Try again in a minute.', 'retry');
}

const idOf = (game: ApiGame) => game.url.split('/').pop() ?? '';

/** The game's PGN, null if this player's games don't include it, or undefined if there's no such player. */
async function findIn(
  player: string,
  shared: SharedGame,
  months: number,
  fetcher: Fetch,
): Promise<string | null | undefined> {
  const base = `${API}/${encodeURIComponent(player.toLowerCase())}/games`;
  const list = await get<{ archives: string[] }>(`${base}/archives`, fetcher);
  if (!list) return undefined;
  for (const month of list.archives.slice(-months).reverse()) {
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
  return null;
}

export interface Candidates {
  /** Typed in by the user for this game. */
  named?: string;
  /** Players from games opened before, likeliest first. */
  known?: string[];
}

export async function fetchSharedPgn(
  shared: SharedGame,
  { named, known = [] }: Candidates = {},
  fetcher: Fetch = (url) => fetch(url),
): Promise<string> {
  if (shared.bot) {
    throw new LookupError('Chess.com doesn’t share games against bots. Copy the game’s PGN and paste it here instead.');
  }
  const said = named ? [named] : shared.players;
  const tried = new Set<string>();
  let saidExists = false;
  for (const player of [...said, ...known.slice(0, MAX_GUESSES)]) {
    if (tried.has(player.toLowerCase())) continue;
    tried.add(player.toLowerCase());
    const isSaid = said.includes(player);
    const pgn = await findIn(player, shared, isSaid ? MAX_MONTHS : GUESS_MONTHS, fetcher);
    if (pgn) return pgn;
    if (pgn === null && isSaid) saidExists = true;
    // The user told us who played, so guessing at others won't help.
    if (named && saidExists) break;
  }
  if (named && !saidExists) throw new LookupError(`There’s no Chess.com player called ${named}.`, 'player');
  if (named) {
    throw new LookupError(
      `That game isn’t in ${named}’s recent games. If it just finished, try again in a minute.`,
      'player',
    );
  }
  if (saidExists) {
    throw new LookupError('Chess.com hasn’t listed that game yet. If it just finished, try again in a minute.', 'retry');
  }
  throw new LookupError('Enter the Chess.com username of either player to find this game.', 'player');
}
